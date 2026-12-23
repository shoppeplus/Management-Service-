// @vitest-environment node
import assert from 'node:assert/strict'
import { test, fixture, errorCode } from '../inventory/test-fixture.mjs'

const createSku = async (f, sku, name, fulfillmentMode = 'stocked', components = []) =>
  (
    await f.command('sku.create', {
      sku,
      name,
      cost: 100,
      price: 200,
      fulfillmentMode,
      components: components.map((component) => ({
        componentSkuId: component.skuId,
        quantity: component.quantity,
      })),
    })
  ).result.id

const createOrder = async (f, lines) =>
  (
    await f.command('salesOrder.create', {
      warehouseId: f.warehouse,
      customerReference: 'Phase 5 test',
      lines,
    })
  ).result.id

const confirmAndFulfill = async (f, id) => {
  await f.command('salesOrder.confirm', { id })
  return f.command('salesOrder.fulfill', { id })
}

test('bundle orders reserve and issue physical component SKUs', async (t) => {
  const f = await fixture(t)
  const second = await createSku(f, 'COMP-2', 'Component 2')
  await f.command('sku.update', { id: f.sku, price: 200 })
  const bundle = await createSku(f, 'BUNDLE-1', 'Bundle 1', 'bundle', [
    { skuId: f.sku, quantity: 2 },
    { skuId: second, quantity: 1 },
  ])
  await f.receipt(4)
  await f.post(await f.document('receipt', [{ skuId: second, quantity: 2, unitCost: 100 }]))
  const orderId = await createOrder(f, [{ skuId: bundle, quantity: 2 }])

  await f.command('salesOrder.confirm', { id: orderId })
  const holds = f.db
    .prepare(
      `SELECT r.sku_id,r.quantity_remaining FROM sales_order_line_reservations l
       JOIN reservations r ON r.tenant_id=l.tenant_id AND r.id=l.reservation_id
       WHERE l.tenant_id=? AND l.sales_order_line_id IN
         (SELECT id FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?)`,
    )
    .all(f.actor.tenantId, f.actor.tenantId, orderId)
  assert.deepEqual(
    holds.map((row) => [row.sku_id, row.quantity_remaining]).sort(),
    [
      [f.sku, 4],
      [second, 2],
    ].sort(),
  )

  const fulfilled = await f.command('salesOrder.fulfill', { id: orderId })
  assert.equal(fulfilled.salesOrders[0].status, 'fulfilled')
  const balances = fulfilled.balances.filter((row) => [f.sku, second].includes(row.skuId))
  assert.deepEqual(
    balances.map((row) => [row.skuId, row.onHand]).sort(),
    [
      [f.sku, 0],
      [second, 0],
    ].sort(),
  )
  const issueLines = f.db
    .prepare('SELECT sku_id,quantity FROM stock_document_lines WHERE tenant_id=? AND document_id=?')
    .all(f.actor.tenantId, fulfilled.salesOrders[0].fulfillmentDocumentId)
  assert.deepEqual(
    issueLines.map((row) => [row.sku_id, row.quantity]).sort(),
    [
      [f.sku, 4],
      [second, 2],
    ].sort(),
  )
  for (const balance of balances)
    assert.equal(
      f.db
        .prepare(
          'SELECT COALESCE(SUM(quantity),0) AS quantity FROM ledger WHERE tenant_id=? AND sku_id=?',
        )
        .get(f.actor.tenantId, balance.skuId).quantity,
      balance.onHand,
    )
})

test('posted manual and sales returns count complete bundles once per source document', async (t) => {
  const f = await fixture(t)
  const second = await createSku(f, 'PART', 'Second part')
  const bundle = await createSku(f, 'KIT', 'Kit', 'bundle', [
    { skuId: f.sku, quantity: 2 },
    { skuId: second, quantity: 1 },
  ])
  await f.receipt(6)
  await f.post(await f.document('receipt', [{ skuId: second, quantity: 3, unitCost: 100 }]))
  const id = await createOrder(f, [{ skuId: bundle, quantity: 2 }])
  const order = (await confirmAndFulfill(f, id)).salesOrders[0]
  const other = await createOrder(f, [{ skuId: bundle, quantity: 1 }])
  await confirmAndFulfill(f, other)
  const manual = (skuId, quantity) =>
    f.document('receipt', [{ skuId, quantity, unitCost: 100 }], {
      returnToStock: true,
      sourceDocumentId: order.fulfillmentDocumentId,
      reference: order.number,
      reason: 'Partial kit return',
    })
  const read = async () =>
    (await f.inventory.snapshot(f.actor)).salesOrders.find((row) => row.id === id)
  await f.post(await manual(f.sku, 2))
  const pending = await manual(second, 1)
  assert.equal((await read()).lines[0].returnedQuantity, 0)
  await f.post(pending)
  assert.equal((await read()).lines[0].returnableQuantity, 1)
  const result = await f.command('salesOrder.return', {
    id,
    reason: 'Remaining kit',
    lines: [{ lineId: order.lines[0].id, quantity: 1 }],
  })
  assert.equal((await read()).status, 'returned')
  assert.equal((await read()).lines[0].returnedQuantity, 2)
  assert.equal(result.salesOrders.find((row) => row.id === other).lines[0].returnedQuantity, 0)
})

test('serial returns reject already returned units and preserve the remaining issue value', async (t) => {
  const f = await fixture(t)
  await f.command('sku.update', { id: f.sku, price: 200, serialTracked: true })
  const serialNumbers = ['UNIT-001', 'UNIT-002', 'UNIT-003']
  await f.receipt(3, 100, { serialNumbers })
  const id = await createOrder(f, [{ skuId: f.sku, quantity: 3 }])
  const lineId = (await f.command('salesOrder.confirm', { id })).salesOrders[0].lines[0].id
  await f.command('salesOrder.fulfill', { id, lines: [{ lineId, serialNumbers }] })
  const receive = (units) =>
    f.command('salesOrder.return', {
      id,
      reason: 'Return devices',
      lines: [{ lineId, quantity: units.length, serialNumbers: units }],
    })
  assert.equal((await receive(serialNumbers.slice(0, 2))).balances[0].inventoryValue, 200)
  await assert.rejects(() => receive([serialNumbers[0]]), errorCode('INVALID_SERIAL_RETURN'))
  const completed = await receive([serialNumbers[2]])
  assert.equal(completed.balances[0].inventoryValue, 300)
  assert.equal(completed.salesOrders[0].status, 'returned')
})

test('snapshot query count stays constant as fulfilled order lines grow', async (t) => {
  const f = await fixture(t)
  await f.command('sku.update', { id: f.sku, price: 200 })
  await f.receipt(10)
  const readCount = async () => {
    const prepare = f.db.prepare
    let count = 0
    f.db.prepare = function (sql) {
      count++
      return prepare.call(this, sql)
    }
    try {
      await f.inventory.snapshot(f.actor)
      return count
    } finally {
      f.db.prepare = prepare
    }
  }
  const issue = async () =>
    confirmAndFulfill(f, await createOrder(f, [{ skuId: f.sku, quantity: 2 }]))
  await issue()
  const initial = await readCount()
  await issue()
  await issue()
  assert.equal(await readCount(), initial)
})

test('preorder confirmation records an unstocked remainder for replenishment', async (t) => {
  const f = await fixture(t)
  await f.command('sku.update', { id: f.sku, fulfillmentMode: 'preorder', price: 200 })
  const orderId = await createOrder(f, [{ skuId: f.sku, quantity: 4 }])

  const confirmed = await f.command('salesOrder.confirm', { id: orderId })
  assert.equal(confirmed.salesOrders[0].lines[0].shortageQuantity, 4)
  const request = f.db
    .prepare('SELECT id,source_reference FROM stock_restock_requests WHERE tenant_id=?')
    .get(f.actor.tenantId)
  assert.equal(request.source_reference, confirmed.salesOrders[0].number)
  assert.equal(
    f.db
      .prepare(
        'SELECT requested_quantity FROM stock_restock_request_lines WHERE tenant_id=? AND request_id=? AND sku_id=?',
      )
      .get(f.actor.tenantId, request.id, f.sku).requested_quantity,
    4,
  )
})

test('stale reservation expiry restores available stock and writes audit', async (t) => {
  const f = await fixture(t)
  await f.receipt(5)
  const reservationId = (
    await f.command('reservation.create', {
      warehouseId: f.warehouse,
      skuId: f.sku,
      quantity: 3,
      reference: 'stale',
    })
  ).result.id
  f.db
    .prepare('UPDATE reservations SET expires_at=? WHERE tenant_id=? AND id=?')
    .run('2000-01-01T00:00:00.000Z', f.actor.tenantId, reservationId)

  const expired = await f.command('reservation.expireStale', {})
  assert.equal(expired.reservations.find((row) => row.id === reservationId).status, 'expired')
  assert.equal(expired.balances.find((row) => row.skuId === f.sku).available, 5)
  const audit = f.db
    .prepare(
      "SELECT details_json FROM audit_events WHERE tenant_id=? AND action='reservation.expireStale' AND entity_id=? ORDER BY sequence LIMIT 1",
    )
    .get(f.actor.tenantId, reservationId)
  assert.equal(JSON.parse(audit.details_json).releasedQuantity, 3)
})

test('mixed return QC keeps damaged quantity out of available stock', async (t) => {
  const f = await fixture(t)
  const second = await createSku(f, 'RETURN-2', 'Return 2')
  await f.command('sku.update', { id: f.sku, price: 200 })
  await f.receipt(1)
  await f.post(await f.document('receipt', [{ skuId: second, quantity: 1, unitCost: 100 }]))
  const orderId = await createOrder(f, [
    { skuId: f.sku, quantity: 1 },
    { skuId: second, quantity: 1 },
  ])
  await confirmAndFulfill(f, orderId)
  const order = (await f.inventory.snapshot(f.actor)).salesOrders.find((row) => row.id === orderId)

  await f.command('salesOrder.return', {
    id: orderId,
    reason: 'Giao thất bại, kiểm hàng hoàn',
    lines: [
      { lineId: order.lines.find((line) => line.skuId === f.sku).id, quantity: 1 },
      {
        lineId: order.lines.find((line) => line.skuId === second).id,
        quantity: 1,
        disposition: 'damaged',
      },
    ],
  })

  const balances = (await f.inventory.snapshot(f.actor)).balances
  assert.deepEqual(
    [f.sku, second].map((skuId) => {
      const row = balances.find((item) => item.skuId === skuId)
      return [row.available, row.damaged]
    }),
    [
      [1, 0],
      [0, 1],
    ],
  )
  await assert.rejects(
    () =>
      f.command('salesOrder.return', {
        id: orderId,
        reason: 'Duplicate return',
        lines: [{ lineId: order.lines[0].id, quantity: 1 }],
      }),
    errorCode('RETURN_QUANTITY_EXCEEDED'),
  )
})
