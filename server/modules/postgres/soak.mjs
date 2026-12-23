import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'

// Each of the 50 sessions starts its next request as soon as it has read the previous body.
export async function soakTest({ sessions, send, stats, tenantId, nextDraft }) {
  const rows = []
  const start = performance.now()
  const reads = ['orders', 'history', 'stock', 'documents', 'shipped']
  const actions = [...reads, 'confirm']
  const filters = {
    search: 'orders&search=cam+bien',
    restricted: 'orders',
    confirm: 'orders',
    shipped: 'orders&status=fulfilled',
  }
  await Promise.all(
    sessions.map(async ({ base, cookie }, index) => {
      let n = index
      do {
        const action =
          index === 49
            ? 'restricted'
            : index === 0
              ? 'search'
              : index % 5 === 3
                ? 'confirm'
                : reads[n++ % reads.length]
        const body =
          action === 'confirm'
            ? { action: 'salesOrder.confirm', input: { id: 'O' + nextDraft++ } }
            : undefined
        const now = performance.now()
        const sample = { action }
        try {
          const response = await send(
            base,
            'inventory/workspace?view=' + (filters[action] ?? action),
            cookie,
            body,
          )
          const raw = await response.arrayBuffer()
          sample.ms = performance.now() - now
          sample.bytes = raw.byteLength
          sample.id = response.headers.get('x-request-id')
          sample.status = response.status
          assert.equal(response.status, 200)
          const data = JSON.parse(new TextDecoder().decode(raw))
          assert.equal(data.tenant.id, tenantId)
          if (action === 'restricted') {
            assert.equal(data.workspace.total, 0)
            assert.equal(data.salesOrders.length, 0)
            assert.equal(data.balances.length, 0)
          }
          if (action === 'search') {
            assert.equal(data.salesOrders.length, 20)
            assert.ok(
              data.salesOrders.every((o) => o.lines.some((l) => l.name.startsWith('Cảm biến'))),
            )
          }
          if (action === 'shipped') assert.equal(data.workspace.total, 45000)
          if (body) assert.equal(data.result.id, body.input.id)
          sample.ok = true
        } catch (error) {
          sample.ms ??= performance.now() - now
          sample.error = error.code ?? error.name
        }
        rows.push(sample)
      } while (performance.now() - start < 60000)
    }),
  )
  const seconds = (performance.now() - start) / 1000
  const failures = rows.filter((r) => !r.ok || r.ms > 15000 || r.bytes >= 500000)
  const confirmed = rows.filter((r) => r.action === 'confirm' && r.ok).length
  console.log(
    JSON.stringify({
      sustained: true,
      users: sessions.length,
      seconds: +seconds.toFixed(2),
      rps: +(rows.length / seconds).toFixed(2),
      all: stats(rows.map((r) => r.ms)),
      confirmed,
      errors: rows.filter((r) => !r.ok).length,
      over15s: rows.filter((r) => r.ms > 15000).length,
      over500KB: rows.filter((r) => r.bytes >= 500000).length,
      examples: failures.slice(0, 3),
      actions: Object.fromEntries(
        [...actions, 'search', 'restricted'].map((action) => {
          const part = rows.filter((r) => r.action === action)
          return [
            action,
            {
              ms: stats(part.map((r) => r.ms)),
              maxBytes: Math.max(...part.map((r) => r.bytes ?? 0)),
            },
          ]
        }),
      ),
    }),
  )
  return { confirmed, failures: failures.length }
}
