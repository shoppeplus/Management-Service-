import { z } from 'zod'

export async function recordExpiryAsync(asyncDb, tenantId, channel, accountId, value) {
  const parsed = z.union([z.string(), z.number()]).safeParse(value)
  const raw = parsed.success ? String(parsed.data) : ''
  const date = new Date(
    /^\d{10,13}$/.test(raw) ? Number(raw) * (raw.length === 10 ? 1000 : 1) : raw,
  )
  if (/^0+$/.test(raw.trim()) || !Number.isFinite(date.getTime()) || date.getTime() <= 0) {
    await asyncDb
      .prepare(
        'DELETE FROM notification_channel_expiries WHERE tenant_id=? AND channel=? AND account_id=?',
      )
      .run(tenantId, channel, accountId)
    return
  }
  await asyncDb
    .prepare(
      `INSERT INTO notification_channel_expiries(tenant_id,channel,account_id,expires_at) VALUES(?,?,?,?)
  ON CONFLICT(tenant_id,channel,account_id) DO UPDATE SET expires_at=excluded.expires_at`,
    )
    .run(tenantId, channel, accountId, date.toISOString())
}
