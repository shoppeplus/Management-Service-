export const DEFAULT_NEW_CUSTOMER_WINDOW_DAYS = 14
export const MIN_NEW_CUSTOMER_WINDOW_DAYS = 1
export const MAX_NEW_CUSTOMER_WINDOW_DAYS = 365

export function classifyCustomerTenure(firstInboundAt, nowIso, windowDays) {
  if (
    !Number.isSafeInteger(windowDays) ||
    windowDays < MIN_NEW_CUSTOMER_WINDOW_DAYS ||
    windowDays > MAX_NEW_CUSTOMER_WINDOW_DAYS
  )
    throw new RangeError('New-customer window must be an integer between 1 and 365 days.')
  if (firstInboundAt === null) return { tenure: 'unknown', daysSinceFirstInbound: null }
  const firstInboundMs = Date.parse(firstInboundAt)
  const nowMs = Date.parse(nowIso)
  if (!Number.isFinite(firstInboundMs) || !Number.isFinite(nowMs))
    throw new TypeError('Customer classification requires valid timestamps.')
  const elapsedMs = Math.max(0, nowMs - firstInboundMs)
  return {
    tenure: elapsedMs < windowDays * 86400000 ? 'new' : 'existing',
    daysSinceFirstInbound: Math.floor(elapsedMs / 86400000),
  }
}

export function recordFirstInbound(db, tenantId, customerId, sentAt, updatedAt) {
  const result = db
    .prepare(
      `UPDATE customer_profiles
       SET first_inbound_at=CASE
             WHEN first_inbound_at IS NULL OR first_inbound_at>? THEN ?
             ELSE first_inbound_at
           END,
           updated_at=CASE
             WHEN first_inbound_at IS NULL OR first_inbound_at>? THEN ?
             ELSE updated_at
           END
       WHERE tenant_id=? AND customer_id=?`,
    )
    .run(sentAt, sentAt, sentAt, updatedAt, tenantId, customerId)
  if (result.changes !== 1)
    throw new Error('Cannot record first inbound message without a customer profile.')
}

export async function recordFirstInboundAsync(asyncDb, tenantId, customerId, sentAt, updatedAt) {
  const result = await asyncDb
    .prepare(
      `UPDATE customer_profiles
       SET first_inbound_at=CASE
             WHEN first_inbound_at IS NULL OR first_inbound_at>? THEN ?
             ELSE first_inbound_at
           END,
           updated_at=CASE
             WHEN first_inbound_at IS NULL OR first_inbound_at>? THEN ?
             ELSE updated_at
           END
       WHERE tenant_id=? AND customer_id=?`,
    )
    .run(sentAt, sentAt, sentAt, updatedAt, tenantId, customerId)
  if (result.changes !== 1)
    throw new Error('Cannot record first inbound message without a customer profile.')
}
