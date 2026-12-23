import { soakTest } from './soak.mjs'
import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { seedLarge } from './large-seed.mjs'

async function verify(client, tenantId, confirmed) {
  const {
    rows: [counts],
  } = await client.query(
    `SELECT
    (SELECT count(*)::int FROM inventory_skus WHERE tenant_id=$1) AS skus,
    (SELECT count(*)::int FROM ledger WHERE tenant_id=$1) AS ledger,
    (SELECT count(*)::int FROM balances WHERE tenant_id=$1) AS balances,
    count(*)::int AS orders,
    count(*) FILTER (WHERE status='fulfilled')::int AS fulfilled,
    count(*) FILTER (WHERE status='draft')::int AS drafts,
    count(*) FILTER (WHERE status='confirmed')::int AS confirmed
    FROM sales_orders WHERE tenant_id=$1`,
    [tenantId],
  )
  console.log('Counts', counts)
  assert.deepEqual(counts, {
    skus: 10000,
    ledger: 100000,
    balances: 10000,
    orders: 50000,
    fulfilled: 45000,
    drafts: 5000 - confirmed,
    confirmed,
  })
  const mismatch = await client.query(
    `WITH totals AS (
      SELECT sku_id,sum(quantity) AS units,sum(value_change) AS amount FROM ledger
      WHERE tenant_id=$1 GROUP BY sku_id
    ), held AS (
      SELECT sku_id,sum(quantity) AS units FROM sales_order_lines l
      JOIN sales_orders o ON o.tenant_id=l.tenant_id AND o.id=l.sales_order_id
      WHERE l.tenant_id=$1 AND o.status='confirmed' GROUP BY sku_id
    )
    SELECT b.sku_id FROM balances b LEFT JOIN totals t USING(sku_id) LEFT JOIN held h USING(sku_id)
    WHERE b.tenant_id=$1 AND (b.on_hand IS DISTINCT FROM t.units OR
      b.inventory_value IS DISTINCT FROM t.amount OR b.reserved<>coalesce(h.units,0) OR b.on_hand<b.reserved)`,
    [tenantId],
  )
  assert.equal(mismatch.rowCount, 0, 'Unreconciled balances')
}

export async function largeBenchmark({ client, source, startApi, send, request, stats, waits }) {
  const actions = ['orders', 'history', 'stock', 'confirm', 'documents']
  const actionAt = (i) => actions[i % actions.length]
  const extended = process.argv.includes('--soak')
  const { tenantId, users, manager } = await seedLarge(client, source, actionAt, extended)
  await verify(client, tenantId, 0)
  const bases = [await startApi(), await startApi()]
  const sessions = []
  for (const [i, user] of users.entries()) {
    const base = bases[i % 2]
    const { cookie } = await request(base, 'auth/login', '', user)
    assert.ok(cookie)
    sessions.push({ base, cookie })
  }
  assert.equal(new Set(sessions.map((s) => s.cookie)).size, 50)
  const path = 'inventory/workspace?view='
  for (const { base, cookie } of sessions.slice(0, 2)) {
    const start = performance.now()
    const response = await send(base, path + 'orders', cookie)
    assert.equal(response.status, 200)
    const raw = await response.arrayBuffer()
    const ms = Math.round(performance.now() - start)
    const { salesOrders, skus, balances } = JSON.parse(new TextDecoder().decode(raw))
    const size = (items) => Buffer.byteLength(JSON.stringify(items))
    console.log('Warm orders', {
      ms,
      bytes: raw.byteLength,
      orders: salesOrders.length,
      orderBytes: size(salesOrders),
      skus: skus.length,
      skuBytes: size(skus),
      balances: balances.length,
      balanceBytes: size(balances),
    })
  }
  let nextDraft = 45001
  let confirmed = 0
  let failed = 0
  let overBudget = 0
  for (const users of [10, 25, 50]) {
    waits.length = 0
    const start = performance.now()
    const samples = await Promise.all(
      sessions.slice(0, users).map(async ({ base, cookie }, i) => {
        const action = actionAt(i)
        const write = action === 'confirm'
        const body = write
          ? { action: 'salesOrder.confirm', input: { id: 'O' + nextDraft++ } }
          : undefined
        const view = write ? 'orders' : action
        const page = view === 'documents' && i % 2 ? '&page=4000' : ''
        const now = performance.now()
        try {
          const response = await send(base, path + view + page, cookie, body)
          const raw = await response.arrayBuffer()
          const ms = performance.now() - now
          const data = JSON.parse(new TextDecoder().decode(raw))
          assert.equal(response.status, 200, data.error?.code)
          assert.equal(data.workspace.view, view)
          assert.equal(data.tenant.id, tenantId)
          if (write) assert.equal(data.result.id, body.input.id)
          if (view === 'orders') assert.equal(data.workspace.total, 50000)
          if (view === 'history') assert.equal(data.ledger.length, 200)
          if (view === 'documents') assert.equal(data.documents.length, 10)
          if (view === 'stock') {
            assert.equal(data.workspace.total, 10000)
            assert.equal(data.workspace.pages, 100)
            assert.equal(data.balances.length, 100)
          }
          return { action, ms, bytes: raw.byteLength }
        } catch (error) {
          return { action, ms: performance.now() - now, error: error.cause?.code ?? error.message }
        }
      }),
    )
    const elapsed = performance.now() - start
    const ok = samples.filter((s) => !s.error)
    failed += users - ok.length
    overBudget += ok.filter((s) => s.bytes >= 500000 || s.ms > 15000).length
    confirmed += ok.filter((s) => s.action === 'confirm').length
    const summarize = (rows) => (rows.length ? stats(rows.map((s) => s.ms)) : null)
    console.log(
      JSON.stringify({
        users,
        seconds: +(elapsed / 1000).toFixed(2),
        rps: +((ok.length * 1000) / elapsed).toFixed(2),
        errors: samples.filter((s) => s.error),
        over15s: samples.filter((s) => s.ms > 15000).length,
        over500KB: ok.filter((s) => s.bytes >= 500000).length,
        all: summarize(ok),
        reads: summarize(ok.filter((s) => s.action !== 'confirm')),
        begin: waits.length && stats(waits.map((w) => w.beginMs)),
        held: waits.length && stats(waits.map((w) => w.heldMs)),
        actions: Object.fromEntries(
          [...new Set(actions)].map((action) => {
            const rows = ok.filter((s) => s.action === action)
            return [
              action,
              { ms: summarize(rows), maxBytes: Math.max(0, ...rows.map((s) => s.bytes)) },
            ]
          }),
        ),
      }),
    )
    await verify(client, tenantId, confirmed)
  }
  assert.equal(failed, 0, 'Requests failed')
  // Outside the timed bursts, verify the entire paged stock against PostgreSQL.
  const { base, cookie } = sessions[0]
  const expected = new Map(
    (
      await client.query('SELECT sku_id,on_hand,reserved FROM balances WHERE tenant_id=$1', [
        tenantId,
      ])
    ).rows.map((row) => [row.sku_id, row]),
  )
  assert.equal(expected.size, 10000)
  for (let page = 1; page <= 100; page++) {
    const response = await send(base, path + 'stock&page=' + page, cookie)
    assert.equal(response.status, 200)
    const bytes = await response.arrayBuffer()
    assert.ok(bytes.byteLength < 500000)
    const data = JSON.parse(new TextDecoder().decode(bytes))
    assert.equal(data.workspace.page, page)
    const ids = new Set(data.skus.map((sku) => sku.id))
    for (const balance of data.balances) {
      assert.ok(ids.has(balance.skuId))
      const row = expected.get(balance.skuId)
      assert.equal(balance.onHand, Number(row.on_hand))
      assert.equal(balance.reserved, Number(row.reserved))
      assert.ok(expected.delete(balance.skuId))
    }
  }
  assert.equal(expected.size, 0)
  console.log('Verified 100 stock pages, 10000 distinct SKUs and balances')
  for (const view of [
    'overview',
    'catalog&availability=1',
    'settings',
    'returns',
    'reservations',
    'counts',
    'fulfillment',
    'serials',
    'channels',
    'purchasing',
    'orders&page=2400',
    'orders&status=fulfilled',
    'documents&page=4520',
  ]) {
    const response = await send(base, path + view, cookie)
    const raw = await response.arrayBuffer()
    console.log(view, response.status, raw.byteLength)
    assert.equal(response.status, 200, view)
    assert.ok(raw.byteLength < 500000, view)
  }
  if (extended) {
    const base = bases[1]
    const { cookie } = await request(base, 'auth/login', '', manager)
    assert.ok(cookie)
    const extra = await soakTest({
      sessions: [...sessions.slice(0, 49), { base, cookie }],
      send,
      stats,
      tenantId,
      nextDraft,
    })
    await verify(client, tenantId, confirmed + extra.confirmed)
    assert.equal(extra.failures, 0, 'Sustained load failed')
  }
  assert.equal(overBudget, 0, 'Payload or latency budget exceeded')
}
