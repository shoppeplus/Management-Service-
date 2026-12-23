import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import pg from 'pg'
import { postgresOptions } from './service.mjs'

// Only run against the disposable benchmark database, after the timed requests.
export async function verifyConcurrency({ client, bases, tenants, send, url }) {
  const [a, b] = tenants
  const config = postgresOptions(url)
  const blocker = new pg.Client({
    connectionString: config.connectionString,
    ssl: config.tls ? { rejectUnauthorized: true } : false,
  })
  await blocker.connect()
  const { pid } = (await blocker.query('SELECT pg_backend_pid() AS pid')).rows[0]
  async function beginLock(tenantId = null) {
    await blocker.query('BEGIN ISOLATION LEVEL READ COMMITTED')
    if (tenantId) {
      await blocker.query("SELECT pg_advisory_xact_lock_shared(hashtext('smartsales:writer'))")
      await blocker.query(
        "SELECT pg_advisory_xact_lock(hashtext('smartsales:tenant'), hashtext($1))",
        [tenantId],
      )
    } else {
      await blocker.query("SELECT pg_advisory_xact_lock(hashtext('smartsales:writer'))")
    }
  }
  async function waitForBlocked(count) {
    const deadline = Date.now() + 3000
    while (Date.now() < deadline) {
      const { rowCount } = await client.query(
        "SELECT pid FROM pg_locks WHERE locktype='advisory' AND NOT granted AND $1=ANY(pg_blocking_pids(pid))",
        [pid],
      )
      if (rowCount === count) return
      await sleep(10)
    }
    assert.fail('Expected ' + count + ' writers blocked by the test transaction')
  }
  async function post(index, tenant, action, input, key) {
    const response = await send(
      bases[index],
      'inventory/workspace?view=orders',
      tenant.cookie,
      { action, input },
      key,
    )
    const { result, error } = await response.json()
    return { status: response.status, id: result?.id, code: error?.code }
  }
  function success(reply) {
    assert.equal(reply.status, 200, JSON.stringify(reply))
    assert.ok(reply.id)
    return reply.id
  }
  async function race(action, ids, key) {
    // Release both HTTP workers only once both transactions are waiting in PostgreSQL.
    await beginLock()
    const replies = Promise.all(ids.map((id, i) => post(i, a, action, { id }, key)))
    try {
      await waitForBlocked(2)
    } finally {
      await blocker.query('ROLLBACK')
    }
    return replies
  }
  try {
    const sku = { sku: 'LAST-UNIT', name: 'Sản phẩm cuối cùng', cost: 100, price: 200 }
    const key = randomUUID()
    await beginLock(a.tenantId)
    const pending = post(0, a, 'sku.create', sku, key)
    try {
      await waitForBlocked(1)
      const gate = await client.query(
        "SELECT pg_try_advisory_xact_lock(hashtext('smartsales:writer')) AS acquired",
      )
      assert.equal(gate.rows[0].acquired, false)
      success(await post(1, b, 'sku.create', sku, key))
      await waitForBlocked(1)
    } finally {
      await blocker.query('ROLLBACK')
    }
    const skuId = success(await pending)
    console.log('Tenant B committed while A waited. Unscoped writer blocked.')
    const warehouseId = a.warehouseId
    const lines = [{ skuId, quantity: 1 }]
    const id = success(
      await post(0, a, 'document.create', {
        type: 'receipt',
        warehouseId,
        lines: [{ ...lines[0], unitCost: 100 }],
      }),
    )
    success(await post(0, a, 'document.approve', { id }))
    const receipt = await race('document.post', [id, id], randomUUID())
    assert.deepEqual(receipt.map(success), [id, id])
    const audit = await client.query(
      "SELECT id FROM audit_events WHERE tenant_id=$1 AND entity_id=$2 AND action='document.post'",
      [a.tenantId, id],
    )
    assert.equal(audit.rowCount, 1)
    async function checkStock(onHand, reserved, quantities) {
      const params = [a.tenantId, skuId]
      const balances = await client.query(
        'SELECT on_hand::int,reserved::int FROM balances WHERE tenant_id=$1 AND sku_id=$2',
        params,
      )
      assert.deepEqual(balances.rows, [{ on_hand: onHand, reserved }])
      const ledger = await client.query(
        'SELECT quantity::int,reserved_delta::int FROM ledger WHERE tenant_id=$1 AND sku_id=$2 ORDER BY sequence',
        params,
      )
      assert.deepEqual(
        ledger.rows.map((row) => [row.quantity, row.reserved_delta]),
        quantities,
      )
    }
    await checkStock(1, 0, [[1, 0]])
    const orders = []
    for (const customerReference of ['KH-A', 'KH-B']) {
      orders.push(
        success(await post(0, a, 'salesOrder.create', { warehouseId, customerReference, lines })),
      )
    }
    const confirmed = await race('salesOrder.confirm', orders)
    const winner = confirmed.findIndex((reply) => reply.status === 200)
    assert.ok(winner >= 0, JSON.stringify(confirmed))
    assert.equal(confirmed[1 - winner].status, 409)
    assert.equal(confirmed[1 - winner].code, 'INSUFFICIENT_STOCK')
    await checkStock(1, 1, [
      [1, 0],
      [0, 1],
    ])
    const fulfilled = await race('salesOrder.fulfill', [orders[winner], orders[winner]])
    assert.deepEqual(fulfilled.map((r) => r.status).sort(), [200, 409])
    assert.equal(fulfilled.find((r) => r.status === 409).code, 'INVALID_TRANSITION')
    await checkStock(0, 0, [
      [1, 0],
      [0, 1],
      [0, -1],
      [-1, 0],
    ])
    const states = await client.query(
      'SELECT id,status FROM sales_orders WHERE tenant_id=$1 AND id=ANY($2::text[])',
      [a.tenantId, orders],
    )
    assert.deepEqual(Object.fromEntries(states.rows.map((row) => [row.id, row.status])), {
      [orders[winner]]: 'fulfilled',
      [orders[1 - winner]]: 'draft',
    })
    const reservations = await client.query(
      'SELECT status,consumed_quantity::int FROM reservations WHERE tenant_id=$1 AND sku_id=$2',
      [a.tenantId, skuId],
    )
    assert.deepEqual(reservations.rows, [{ status: 'consumed', consumed_quantity: 1 }])
    console.log('One receipt, one reservation, one issue. Final on-hand and reserved both zero.')
  } finally {
    await blocker.end()
  }
}
