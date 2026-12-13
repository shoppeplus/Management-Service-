// @vitest-environment node
import assert from 'node:assert/strict'
import { test, fixture, errorCode } from '../inventory/test-fixture.mjs'

const createSku = (f, sku, name, fulfillmentMode = 'stocked', components = []) =>
  f.command('sku.create', {
    sku,
    name,
    cost: 100,
    price: 200,
    fulfillmentMode,
    components: components.map((component) => ({
      componentSkuId: component.skuId,
      quantity: component.quantity,
    })),
  }).result.id

const createOrder = (f, lines) =>
  f.command('salesOrder.create', {
    warehouseId: f.warehouse,
    customerReference: 'Phase 5 test',
    lines,
  }).result.id

const confirmAndFulfill = (f, id) => {
  f.command('salesOrder.confirm', { id })
  return f.command('salesOrder.fulfill', { id })
}

test('bundle orders reserve and issue physical component SKUs', (t) => {
  const f = fixture(t)
  const second = createSku(f, 'COMP-2', 'Component 2')
  f.command('sku.update', { id: f.sku, price: 200 })
  const bundle = createSku(f, 'BUNDLE-1', 'Bundle 1', 'bundle', [
    { skuId: f.sku, quantity: 2 },
    { skuId: second, quantity: 1 },
  ])
  f.receipt(4)
  f.post(f.document('receipt', [{ skuId: second, quantity: 2, unitCost: 100 }]))
  const orderId = createOrder(f, [{ skuId: bundle, quantity: 2 }])

  f.command('salesOrder.confirm', { id: orderId })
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

  const fulfilled = f.command('salesOrder.fulfill', { id: orderId })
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

test('preorder confirmation records an unstocked remainder for replenishment', (t) => {
  const f = fixture(t)
  f.command('sku.update', { id: f.sku, fulfillmentMode: 'preorder', price: 200 })
  const orderId = createOrder(f, [{ skuId: f.sku, quantity: 4 }])

  const confirmed = f.command('salesOrder.confirm', { id: orderId })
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

test('stale reservation expiry restores available stock and writes audit', (t) => {
  const f = fixture(t)
  f.receipt(5)
  const reservationId = f.command('reservation.create', {
    warehouseId: f.warehouse,
    skuId: f.sku,
    quantity: 3,
    reference: 'stale',
  }).result.id
  f.db
    .prepare('UPDATE reservations SET expires_at=? WHERE tenant_id=? AND id=?')
    .run('2000-01-01T00:00:00.000Z', f.actor.tenantId, reservationId)

  const expired = f.command('reservation.expireStale', {})
  assert.equal(expired.reservations.find((row) => row.id === reservationId).status, 'expired')
  assert.equal(expired.balances.find((row) => row.skuId === f.sku).available, 5)
  const audit = f.db
    .prepare(
      "SELECT details_json FROM audit_events WHERE tenant_id=? AND action='reservation.expireStale' AND entity_id=? ORDER BY sequence LIMIT 1",
    )
    .get(f.actor.tenantId, reservationId)
  assert.equal(JSON.parse(audit.details_json).releasedQuantity, 3)
})

test('mixed return QC keeps damaged quantity out of available stock', (t) => {
  const f = fixture(t)
  const second = createSku(f, 'RETURN-2', 'Return 2')
  f.command('sku.update', { id: f.sku, price: 200 })
  f.receipt(1)
  f.post(f.document('receipt', [{ skuId: second, quantity: 1, unitCost: 100 }]))
  const orderId = createOrder(f, [
    { skuId: f.sku, quantity: 1 },
    { skuId: second, quantity: 1 },
  ])
  confirmAndFulfill(f, orderId)
  const order = f.inventory.snapshot(f.actor).salesOrders.find((row) => row.id === orderId)

  f.command('salesOrder.return', {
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

  const balances = f.inventory.snapshot(f.actor).balances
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
  assert.throws(
    () =>
      f.command('salesOrder.return', {
        id: orderId,
        reason: 'Duplicate return',
        lines: [{ lineId: order.lines[0].id, quantity: 1 }],
      }),
    errorCode('RETURN_QUANTITY_EXCEEDED'),
  )
})
