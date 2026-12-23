// @vitest-environment node
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test, fixture, errorCode } from './test-fixture.mjs'

test('nonserial return entitlement is shared across all destination locations and rolls back an excessive return', async (t) => {
  const f = await fixture(t)
  await f.receipt(5, 100)
  const source = await f.document('issue', [{ skuId: f.sku, quantity: 5 }])
  await f.post(source)
  const position = (
    await f.command('location.create', {
      warehouseId: f.warehouse,
      code: 'SECOND',
      name: 'Kệ thứ hai',
    })
  ).result.id
  const returning = await f.document(
    'receipt',
    [
      { skuId: f.sku, quantity: 5, unitCost: 100 },
      { skuId: f.sku, locationId: position, quantity: 5, unitCost: 100 },
    ],
    {
      returnToStock: true,
      sourceDocumentId: source,
      reference: 'RETURN-TO-TWO-BINS',
      reason: 'Thử nhập trả vượt lượng đã xuất gốc',
    },
  )
  await f.command('document.approve', { id: returning })
  const before = await f.inventory.snapshot(f.actor)
  await assert.rejects(
    () => f.command('document.post', { id: returning }),
    errorCode('RETURN_QUANTITY_EXCEEDED'),
  )
  const after = await f.inventory.snapshot(f.actor)
  assert.deepEqual(after.balances, before.balances)
  assert.deepEqual(after.ledger, before.ledger)
  assert.equal(after.metrics.onHand, 0)
})

test('replaying an earlier command never rewinds the current snapshot', async (t) => {
  const f = await fixture(t)
  const key = randomUUID()
  const input = { id: f.warehouse, name: 'Earlier' }
  const earlier = await f.command('warehouse.update', input, key)
  await f.command('warehouse.update', { id: f.warehouse, name: 'Latest' })
  const replay = await f.command('warehouse.update', input, key)
  assert.deepEqual(replay.result, earlier.result)
  assert.equal(replay.warehouses[0].name, 'Latest')
  assert.equal(replay.auditEvents.filter((row) => row.action === 'warehouse.update').length, 2)
})

test('stale-days configuration uses receipt/issue dates and quality changes do not disguise old stock', async (t) => {
  const f = await fixture(t)
  const position = (await f.inventory.snapshot(f.actor)).locations[0].id
  const old = new Date(Date.now() - 100 * 86400000).toISOString()
  f.db
    .prepare(
      'INSERT INTO balances(tenant_id,warehouse_id,location_id,sku_id,on_hand,reserved,inventory_value,updated_at) VALUES (?,?,?,?,?,?,?,?)',
    )
    .run(f.actor.tenantId, f.warehouse, position, f.sku, 5, 0, 500, old)
  f.db
    .prepare(
      'INSERT INTO ledger(id,tenant_id,warehouse_id,location_id,sku_id,kind,quantity,value_change,on_hand_after,value_after,actor_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    )
    .run(
      randomUUID(),
      f.actor.tenantId,
      f.warehouse,
      position,
      f.sku,
      'receipt',
      5,
      500,
      5,
      500,
      f.actor.userId,
      old,
    )
  const changed = await f.command('quality.reclassify', {
    warehouseId: f.warehouse,
    skuId: f.sku,
    quantity: 1,
    from: 'available',
    to: 'damaged',
    reason: 'Kiểm tra định kỳ phát hiện thiết bị hỏng',
  })
  assert.equal(changed.metrics.staleBalanceCount, 1)
  assert.equal(changed.balances[0].stale, true)
  assert.ok(changed.balances[0].daysSinceReceiptOrIssue >= 100)
  await f.command('config.update', { config: { staleDays: 120 } })
  assert.equal((await f.inventory.snapshot(f.actor)).metrics.staleBalanceCount, 0)
})

test('positive counts never invent unknown cost and configuration changes enforce behavior', async (t) => {
  const f = await fixture(t)
  const count = (
    await f.command('count.create', {
      warehouseId: f.warehouse,
      name: 'Hàng phát hiện chưa có số dư',
    })
  ).result.id
  await f.command('count.record', { id: count, lines: [{ skuId: f.sku, countedQuantity: 2 }] })
  await assert.rejects(
    () => f.command('count.approve', { id: count }),
    errorCode('COUNT_COST_REQUIRED'),
  )
  await f.command('count.record', {
    id: count,
    lines: [{ skuId: f.sku, countedQuantity: 2, unitCost: 0 }],
  })
  assert.equal((await f.command('count.approve', { id: count })).balances[0].inventoryValue, 0)
  await assert.rejects(
    () => f.command('config.update', { config: { allowNegativeStock: true } }),
    errorCode('INVALID_INPUT'),
  )
  await f.command('config.update', { config: { multiWarehouseEnabled: false } })
  await assert.rejects(
    () => f.command('warehouse.create', { code: 'HN', name: 'Kho Hà Nội' }),
    errorCode('MULTI_WAREHOUSE_DISABLED'),
  )
  await f.command('config.update', { config: { inventoryEnabled: false } })
  await assert.rejects(
    () => f.command('sku.create', { sku: 'NEW', name: 'New' }),
    errorCode('MODULE_DISABLED'),
  )
  await assert.rejects(
    () => f.inventory.snapshot({ tenantId: 'tenant-a', userId: 'tenant-a-viewer', role: 'viewer' }),
    errorCode('MODULE_DISABLED'),
  )
  assert.equal((await f.inventory.snapshot(f.actor)).tenant.config.inventoryEnabled, false)
  await f.command('config.update', { config: { inventoryEnabled: true } })
  assert.equal((await f.inventory.snapshot(f.actor)).tenant.config.inventoryEnabled, true)
})

test('movement analytics aggregate the complete journal beyond ledger pagination and isolate tenants', async (t) => {
  const f = await fixture(t)
  await f.receipt(500, 100)
  const position = (await f.inventory.snapshot(f.actor)).locations[0].id
  const stamp = new Date().toISOString()
  const insert = f.db.prepare(
    'INSERT INTO ledger(id,tenant_id,warehouse_id,location_id,sku_id,kind,quantity,value_change,on_hand_after,value_after,actor_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
  )
  f.db.exec('BEGIN IMMEDIATE')
  for (let index = 0; index < 250; index++)
    insert.run(
      randomUUID(),
      f.actor.tenantId,
      f.warehouse,
      position,
      f.sku,
      'issue',
      -1,
      -100,
      499 - index,
      (499 - index) * 100,
      f.actor.userId,
      stamp,
    )
  f.db
    .prepare('UPDATE balances SET on_hand=250,inventory_value=25000 WHERE tenant_id=?')
    .run(f.actor.tenantId)
  f.db.exec('COMMIT')
  const result = await f.inventory.snapshot(f.actor, { ledgerLimit: 5 })
  assert.equal(result.ledger.length, 5)
  assert.equal(result.metrics.period30.issueQuantity, 250)
  assert.equal(result.metrics.period30.issueValue, 25000)
  assert.equal(result.metrics.period30.receiptQuantity, 500)
  assert.equal(
    result.metrics.dailyMovements.reduce((sum, day) => sum + day.issueQuantity, 0),
    250,
  )
  assert.equal(result.metrics.dailyMovements.length, 30)
  assert.equal(result.metrics.skuActivity[0].avgDailyIssue, 250 / 30)
  const other = await f.inventory.snapshot({
    tenantId: 'tenant-b',
    userId: 'tenant-b-owner',
    role: 'owner',
  })
  assert.equal(other.metrics.period30.issueQuantity, 0)
  assert.equal(other.metrics.period30.receiptValue, 0)
  assert.equal(other.metrics.pendingIncoming.length, 0)
})

test('pending receipts and transfer suggestions use explicit lead-time consumption rules without adding unreceived stock', async (t) => {
  const f = await fixture(t)
  await f.command('sku.update', { id: f.sku, reorderPoint: 5, maxStock: 20, leadTimeDays: 7 })
  await f.receipt(20, 100)
  const target = (await f.command('warehouse.create', { code: 'HN', name: 'Kho Hà Nội' })).result.id
  const pending = (
    await f.command('document.create', {
      type: 'receipt',
      warehouseId: target,
      lines: [{ skuId: f.sku, quantity: 2, unitCost: 150 }],
    })
  ).result.id
  const snapshot = await f.command('document.approve', { id: pending })
  assert.equal(snapshot.metrics.onHand, 20)
  assert.equal(
    snapshot.metrics.pendingIncoming.find((row) => row.warehouseId === target).quantity,
    2,
  )
  const need = snapshot.metrics.replenishmentSuggestions.find((row) => row.warehouseId === target)
  assert.equal(need.quantity, 3)
  assert.equal(need.targetStock, 5)
  assert.match(need.rule, /Rule-based, not AI/)
  const transfer = snapshot.metrics.transferSuggestions[0]
  assert.equal(transfer.fromWarehouseId, f.warehouse)
  assert.equal(transfer.toWarehouseId, target)
  assert.equal(transfer.quantity, 3)
  await f.command('document.cancel', { id: pending })
  assert.equal((await f.inventory.snapshot(f.actor)).metrics.pendingIncoming.length, 0)
})
