// @vitest-environment node
import assert from 'node:assert/strict'
import { test, fixture, errorCode } from './test-fixture.mjs'

test('transfer dispatch tracks in-transit quantity/value and receive does not duplicate stock', (t) => {
  const f = fixture(t)
  f.receipt(5, 111)
  const target = f.command('warehouse.create', { code: 'HN', name: 'Kho Hà Nội' }).result.id
  const transfer = f.document('transfer', [{ skuId: f.sku, quantity: 3 }], {
    targetWarehouseId: target,
  })
  const dispatched = f.post(transfer)
  assert.equal(dispatched.metrics.onHand, 2)
  assert.equal(dispatched.metrics.inTransitQuantity, 3)
  assert.equal(dispatched.metrics.inTransitValue, 333)
  assert.equal(dispatched.metrics.totalInventoryValue, 555)
  const received = f.command('document.transfer_receive', { id: transfer })
  assert.equal(received.metrics.onHand, 5)
  assert.equal(received.metrics.totalInventoryValue, 555)
  assert.equal(received.metrics.inTransitQuantity, 0)
  assert.equal(received.balances.find((row) => row.warehouseId === target).onHand, 3)
  assert.throws(
    () => f.command('document.transfer_receive', { id: transfer }),
    errorCode('INVALID_TRANSITION'),
  )
})

test('serial tracking rejects duplicates, tracks warehouse transfer and warranty workflow', (t) => {
  const f = fixture(t)
  f.command('sku.update', { id: f.sku, serialTracked: true })
  const received = f.receipt(2, 100, { serialNumbers: ['LUMI-0001', 'LUMI-0002'] })
  assert.equal(received.serials.length, 2)
  const duplicate = f.document('receipt', [
    { skuId: f.sku, quantity: 1, unitCost: 100, serialNumbers: ['LUMI-0001'] },
  ])
  f.command('document.approve', { id: duplicate })
  assert.throws(() => f.command('document.post', { id: duplicate }), errorCode('DUPLICATE_SERIAL'))
  assert.equal(f.inventory.snapshot(f.actor).balances[0].onHand, 2)
  assert.throws(
    () => f.command('sku.update', { id: f.sku, serialTracked: false }),
    errorCode('SKU_IN_USE'),
  )
  const target = f.command('warehouse.create', { code: 'HN', name: 'Kho Hà Nội' }).result.id
  const transfer = f.document(
    'transfer',
    [{ skuId: f.sku, quantity: 1, serialNumbers: ['LUMI-0001'] }],
    { targetWarehouseId: target },
  )
  const dispatched = f.post(transfer)
  assert.equal(
    dispatched.serials.find((serial) => serial.serialNumber === 'LUMI-0001').status,
    'in_transit',
  )
  const delivered = f.command('document.transfer_receive', { id: transfer })
  f.command('sku.update', { id: f.sku, warrantyMonths: 24 })
  const issue = f.command('document.create', {
    type: 'issue',
    warehouseId: target,
    lines: [
      {
        skuId: f.sku,
        quantity: 1,
        locationId: delivered.locations.find((item) => item.warehouseId === target).id,
        serialNumbers: ['LUMI-0001'],
      },
    ],
  }).result.id
  f.command('document.approve', { id: issue })
  const issued = f.command('document.post', { id: issue })
  const serial = issued.serials.find((row) => row.serialNumber === 'LUMI-0001')
  assert.equal(serial.warehouseId, target)
  assert.equal(serial.status, 'issued')
  assert.equal(serial.warrantyMonths, 24)
  assert.equal(serial.warrantyEndAt, null)
  f.command('sku.update', { id: f.sku, warrantyMonths: 0 })
  assert.throws(
    () =>
      f.command('warranty.create', {
        serialId: serial.id,
        quantity: 2,
        customerName: 'Nguyễn Văn A',
        issue: 'Thiết bị không kết nối mạng',
      }),
    errorCode('INVALID_SERIAL_QUANTITY'),
  )
  const warranty = f.command('warranty.create', {
    serialId: serial.id,
    customerName: 'Nguyễn Văn A',
    issue: 'Thiết bị không kết nối mạng',
  }).result.id
  const warrantyRecord = f.inventory.snapshot(f.actor).warranties.find((row) => row.id === warranty)
  assert.equal(warrantyRecord.warrantyValidAtIntake, null)
  assert.equal(warrantyRecord.warrantyEndsAt, null)
  assert.equal(warrantyRecord.reconciliationStatus, 'pending_reconciliation')
  assert.equal(warrantyRecord.sourceIssueDocumentId, issue)
  assert.throws(
    () => f.command('warranty.transition', { id: warranty, status: 'completed', note: 'Đã sửa' }),
    errorCode('INVALID_TRANSITION'),
  )
  f.command('warranty.transition', {
    id: warranty,
    status: 'repairing',
    note: 'Đã tiếp nhận kiểm tra',
  })
  f.command('warranty.transition', { id: warranty, status: 'completed', note: 'Đã thay mô-đun' })
  assert.equal(
    f.command('warranty.transition', { id: warranty, status: 'returned', note: 'Đã trả khách' })
      .warranties[0].history.length,
    4,
  )
})

test('count approval posts discrepancies atomically and rejects stale observations', (t) => {
  const f = fixture(t)
  f.receipt(5, 100)
  const count = f.command('count.create', { warehouseId: f.warehouse, name: 'Kiểm kê cuối tháng' })
    .result.id
  assert.throws(() => f.command('count.approve', { id: count }), errorCode('COUNT_INCOMPLETE'))
  f.command('count.record', { id: count, lines: [{ skuId: f.sku, countedQuantity: 3 }] })
  const result = f.command('count.approve', { id: count })
  assert.equal(result.balances[0].onHand, 3)
  assert.equal(result.balances[0].inventoryValue, 300)
  assert.equal(result.ledger[0].kind, 'count_adjustment')
  const stale = f.command('count.create', { warehouseId: f.warehouse, name: 'Kiểm kê khác' }).result
    .id
  f.command('count.record', { id: stale, lines: [{ skuId: f.sku, countedQuantity: 3 }] })
  f.receipt(1)
  assert.throws(() => f.command('count.approve', { id: stale }), errorCode('COUNT_STALE'))
})

test('unsafe integers, value overflow and unknown fields fail before mutation', (t) => {
  const f = fixture(t)
  const before = f.inventory.snapshot(f.actor)
  assert.throws(
    () => f.document('receipt', [{ skuId: f.sku, quantity: 2, unitCost: Number.MAX_SAFE_INTEGER }]),
    errorCode('AMOUNT_OVERFLOW'),
  )
  assert.throws(
    () => f.document('receipt', [{ skuId: f.sku, quantity: 1.5, unitCost: 1 }]),
    errorCode('INVALID_INPUT'),
  )
  assert.throws(
    () => f.command('sku.update', { id: f.sku, stock: 999 }),
    errorCode('INVALID_INPUT'),
  )
  assert.deepEqual(f.inventory.snapshot(f.actor).documents, before.documents)
  assert.equal(f.inventory.snapshot(f.actor).ledger.length, 0)
})

test('quality quarantine excludes damaged/warranty from saleable stock and appends audit without changing physical totals', (t) => {
  const f = fixture(t)
  f.receipt(8)
  const reclassified = f.command('quality.reclassify', {
    warehouseId: f.warehouse,
    skuId: f.sku,
    quantity: 3,
    from: 'available',
    to: 'damaged',
    reason: 'Thiết bị vỡ vỏ trong kiểm tra',
  })
  assert.equal(reclassified.balances[0].onHand, 8)
  assert.equal(reclassified.balances[0].available, 5)
  assert.equal(reclassified.balances[0].damaged, 3)
  assert.equal(reclassified.balances[0].inventoryValue, 800)
  assert.equal(reclassified.ledger[0].quantity, 0)
  assert.equal(reclassified.ledger[0].qualityQuantity, 3)
  assert.equal(reclassified.auditEvents[0].action, 'quality.reclassify')
  assert.throws(
    () =>
      f.command('reservation.create', {
        warehouseId: f.warehouse,
        skuId: f.sku,
        quantity: 6,
        reference: 'SO-001',
      }),
    errorCode('INSUFFICIENT_STOCK'),
  )
  const issue = f.document('issue', [{ skuId: f.sku, quantity: 6 }])
  f.command('document.approve', { id: issue })
  assert.throws(() => f.command('document.post', { id: issue }), errorCode('INSUFFICIENT_STOCK'))
  const restored = f.command('quality.reclassify', {
    warehouseId: f.warehouse,
    skuId: f.sku,
    quantity: 2,
    from: 'damaged',
    to: 'available',
    reason: 'Đã sửa và kiểm định đạt chất lượng',
  })
  assert.equal(restored.balances[0].available, 7)
})

test('serial returns require explicit return receipt and existing issued serial', (t) => {
  const f = fixture(t)
  f.command('sku.update', { id: f.sku, serialTracked: true })
  f.receipt(1, 123, { serialNumbers: ['SERIAL-RETURN'] })
  const serial = f.inventory.snapshot(f.actor).serials[0]
  assert.throws(
    () =>
      f.command('warranty.create', {
        serialId: serial.id,
        customerName: 'Khách A',
        issue: 'Thiết bị lỗi cần sửa chữa',
      }),
    errorCode('WARRANTY_QUARANTINE_REQUIRED'),
  )
  const source = f.document('issue', [
    { skuId: f.sku, quantity: 1, serialNumbers: ['SERIAL-RETURN'] },
  ])
  f.post(source)
  const returning = f.document(
    'receipt',
    [{ skuId: f.sku, quantity: 1, unitCost: 123, serialNumbers: ['SERIAL-RETURN'] }],
    {
      returnToStock: true,
      sourceDocumentId: source,
      reference: 'SO-RETURN-001',
      reason: 'Khách trả lại thiết bị sau kiểm tra',
    },
  )
  const result = f.post(returning)
  assert.equal(result.serials.length, 1)
  assert.equal(result.serials[0].status, 'in_stock')
  assert.equal(result.balances[0].onHand, 1)
  assert.equal(result.balances[0].inventoryValue, 123)
})

test('return provenance prevents scrapped serial revival and arbitrary valuation changes', (t) => {
  const f = fixture(t)
  f.command('sku.update', { id: f.sku, serialTracked: true })
  f.receipt(2, 100, { serialNumbers: ['SALE-SERIAL', 'SCRAP-SERIAL'] })
  const source = f.document('issue', [
    { skuId: f.sku, quantity: 1, serialNumbers: ['SALE-SERIAL'] },
  ])
  f.post(source)
  const scrap = f.document(
    'adjustment',
    [{ skuId: f.sku, quantity: -1, serialNumbers: ['SCRAP-SERIAL'] }],
    { reason: 'Thanh lý thiết bị hỏng không sửa được' },
  )
  f.post(scrap)
  assert.throws(
    () =>
      f.document(
        'receipt',
        [{ skuId: f.sku, quantity: 1, unitCost: 100, serialNumbers: ['SCRAP-SERIAL'] }],
        {
          returnToStock: true,
          sourceDocumentId: scrap,
          reference: 'FAKE-SALE',
          reason: 'Thử hoàn một thiết bị đã thanh lý',
        },
      ),
    errorCode('INVALID_RETURN_SOURCE'),
  )
  const wrongSource = f.document(
    'receipt',
    [{ skuId: f.sku, quantity: 1, unitCost: 100, serialNumbers: ['SCRAP-SERIAL'] }],
    {
      returnToStock: true,
      sourceDocumentId: source,
      reference: 'WRONG-SERIAL',
      reason: 'Thử hoàn thiết bị không thuộc phiếu xuất',
    },
  )
  f.command('document.approve', { id: wrongSource })
  assert.throws(
    () => f.command('document.post', { id: wrongSource }),
    errorCode('INVALID_RETURN_SOURCE'),
  )
  const inflated = f.document(
    'receipt',
    [{ skuId: f.sku, quantity: 1, unitCost: 999999, serialNumbers: ['SALE-SERIAL'] }],
    {
      returnToStock: true,
      sourceDocumentId: source,
      reference: 'PRICE-INFLATION',
      reason: 'Thử nâng sai giá trị hàng được nhập trả',
    },
  )
  f.command('document.approve', { id: inflated })
  assert.throws(
    () => f.command('document.post', { id: inflated }),
    errorCode('RETURN_COST_MISMATCH'),
  )
  assert.equal(f.inventory.snapshot(f.actor).metrics.onHand, 0)
})

test('warranty intake keeps a serial issue estimate pending reconciliation without a sold line', (t) => {
  const f = fixture(t)
  f.command('sku.update', { id: f.sku, serialTracked: true, warrantyMonths: 12 })
  f.receipt(1, 500, { serialNumbers: ['EXPIRED-WARRANTY'] })
  const source = f.document('issue', [
    { skuId: f.sku, quantity: 1, serialNumbers: ['EXPIRED-WARRANTY'] },
  ])
  f.post(source)
  const serial = f.inventory.snapshot(f.actor).serials[0]
  const oldEnd = new Date(Date.now() - 86400000).toISOString()
  f.db
    .prepare('UPDATE serial_issues SET warranty_ends_at=? WHERE tenant_id=? AND serial_id=?')
    .run(oldEnd, f.actor.tenantId, serial.id)
  f.command('sku.update', { id: f.sku, warrantyMonths: 60 })
  const warranty = f.command('warranty.create', {
    serialId: serial.id,
    customerName: 'Khách hàng A',
    issue: 'Thiết bị không hoạt động',
  })
  const row = warranty.warranties[0]
  assert.equal(row.warrantyValidAtIntake, null)
  assert.equal(row.warrantyEndsAt, null)
  assert.equal(row.reconciliationStatus, 'pending_reconciliation')
  assert.equal(row.sourceIssueDocumentId, source)
  const completed = f.command('warranty.transition', {
    id: row.id,
    status: 'repairing',
    note: 'Đã tiếp nhận sửa chữa',
  })
  const resolved = f.command('warranty.transition', {
    id: row.id,
    status: 'completed',
    note: 'Đã thay bộ cấp nguồn',
  })
  assert.equal(
    resolved.warranties.find((item) => item.id === row.id).resolution,
    'Đã thay bộ cấp nguồn',
  )
  assert.equal(completed.warranties.find((item) => item.id === row.id).resolution, '')
})
