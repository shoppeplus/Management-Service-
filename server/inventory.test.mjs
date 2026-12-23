// @vitest-environment node
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test, fixture, errorCode } from './modules/inventory/test-fixture.mjs'

test('receipts require explicit cost, use integer weighted valuation, immutable ledger and exact retry replay', async (t) => {
  const f = await fixture(t)
  await assert.rejects(
    () => f.document('receipt', [{ skuId: f.sku, quantity: 2 }]),
    errorCode('INVALID_INPUT'),
  )
  await f.receipt(3, 100)
  const second = await f.receipt(2, 200)
  assert.equal(second.balances[0].onHand, 5)
  assert.equal(second.balances[0].inventoryValue, 700)
  assert.equal(second.balances[0].averageCost, 140)
  const issue = await f.document('issue', [{ skuId: f.sku, quantity: 2 }])
  await f.command('document.approve', { id: issue })
  const key = randomUUID()
  const posted = await f.command('document.post', { id: issue }, key)
  assert.equal(posted.balances[0].inventoryValue, 420)
  const replayed = await f.command('document.post', { id: issue }, key)
  assert.deepEqual(replayed.result, posted.result)
  assert.deepEqual(replayed.balances, posted.balances)
  assert.deepEqual(replayed.ledger, posted.ledger)
  assert.equal((await f.inventory.snapshot(f.actor)).ledger.length, 3)
  await assert.rejects(
    () => f.command('document.cancel', { id: issue }, key),
    errorCode('IDEMPOTENCY_CONFLICT'),
  )
  await assert.rejects(
    () => f.command('document.post', { id: issue }),
    errorCode('INVALID_TRANSITION'),
  )
  assert.throws(() => f.db.prepare('UPDATE ledger SET quantity=99').run(), /immutable/)
  assert.throws(() => f.db.prepare('DELETE FROM ledger').run(), /immutable/)
  assert.throws(() => f.db.prepare('DELETE FROM audit_events').run(), /immutable/)
})

test('tenant isolation and server-side roles apply to every command and snapshot', async (t) => {
  const f = await fixture(t)
  const other = { tenantId: 'tenant-b', userId: 'tenant-b-owner', role: 'owner' }
  const viewer = { tenantId: 'tenant-a', userId: 'tenant-a-viewer', role: 'viewer' }
  assert.equal((await f.inventory.snapshot(other)).warehouses.length, 0)
  await assert.rejects(
    () => f.command('warehouse.update', { id: f.warehouse, name: 'Leaked' }, randomUUID(), other),
    errorCode('NOT_FOUND'),
  )
  await assert.rejects(
    () => f.command('warehouse.create', { code: 'X', name: 'X' }, randomUUID(), viewer),
    errorCode('FORBIDDEN'),
  )
  await assert.rejects(
    () => f.inventory.snapshot({ ...viewer, role: 'owner' }),
    errorCode('FORBIDDEN'),
  )
  const receiver = { tenantId: 'tenant-a', userId: 'tenant-a-receiver', role: 'receiver' }
  await assert.rejects(
    () =>
      f.command(
        'document.create',
        { type: 'issue', warehouseId: f.warehouse, lines: [{ skuId: f.sku, quantity: 1 }] },
        randomUUID(),
        receiver,
      ),
    errorCode('FORBIDDEN'),
  )
  assert.deepEqual((await f.inventory.snapshot(viewer)).permissions, [])
  const defaultLocationId = (await f.inventory.snapshot(f.actor)).locations[0].id
  assert.throws(
    () =>
      f.db
        .prepare(
          'INSERT INTO balances(tenant_id,warehouse_id,location_id,sku_id,on_hand,reserved,inventory_value,updated_at) VALUES (?,?,?,?,?,?,?,?)',
        )
        .run('tenant-b', f.warehouse, defaultLocationId, f.sku, 1, 0, 0, new Date().toISOString()),
    /FOREIGN KEY/,
  )
})

test('warehouse receivers cannot receive stock before an approved purchase order', async (t) => {
  const f = await fixture(t)
  const operator = {
    tenantId: 'tenant-a',
    userId: 'tenant-a-receiver',
    role: 'receiver',
  }
  const permissions = (await f.inventory.snapshot(operator)).permissions
  assert.ok(permissions.includes('sku.create'))
  assert.ok(!permissions.includes('document.create'))
  assert.ok(!permissions.includes('document.approve'))
  assert.ok(!permissions.includes('document.post'))
  assert.ok(!permissions.includes('document.cancel'))

  const skuId = (
    await f.command(
      'sku.create',
      { sku: 'STOCK-NEW', name: 'Sản phẩm mới' },
      randomUUID(),
      operator,
    )
  ).result.id
  const manager = { tenantId: 'tenant-a', userId: 'tenant-a-manager', role: 'manager' }
  await assert.rejects(
    () =>
      f.command(
        'document.create',
        {
          type: 'receipt',
          warehouseId: f.warehouse,
          lines: [{ skuId, quantity: 3, unitCost: 200 }],
        },
        randomUUID(),
        manager,
      ),
    errorCode('PURCHASE_ORDER_REQUIRED'),
  )
  const unlinkedReceipt = await f.document('receipt', [{ skuId, quantity: 3, unitCost: 200 }])
  const approver = { tenantId: 'tenant-a', userId: 'tenant-a-approver', role: 'approver' }
  await assert.rejects(
    () => f.command('document.approve', { id: unlinkedReceipt }, randomUUID(), approver),
    errorCode('PURCHASE_ORDER_REQUIRED'),
  )
  await assert.rejects(
    () =>
      f.command(
        'document.create',
        { type: 'issue', warehouseId: f.warehouse, lines: [{ skuId, quantity: 1 }] },
        randomUUID(),
        operator,
      ),
    errorCode('FORBIDDEN'),
  )
  await assert.rejects(
    () =>
      f.command(
        'document.create',
        {
          type: 'adjustment',
          warehouseId: f.warehouse,
          reason: 'Chỉnh số lượng',
          lines: [{ skuId, quantity: 1 }],
        },
        randomUUID(),
        operator,
      ),
    errorCode('FORBIDDEN'),
  )
})

test('multi-line posting rolls back all quantities, values, serials, audit and status on one failure', async (t) => {
  const f = await fixture(t)
  await f.receipt(5)
  const second = (await f.command('sku.create', { sku: 'SECOND', name: 'Thiết bị thứ hai' })).result
    .id
  const issue = await f.document('issue', [
    { skuId: f.sku, quantity: 2 },
    { skuId: second, quantity: 1 },
  ])
  await f.command('document.approve', { id: issue })
  const before = await f.inventory.snapshot(f.actor)
  await assert.rejects(
    () => f.command('document.post', { id: issue }),
    errorCode('INSUFFICIENT_STOCK'),
  )
  const after = await f.inventory.snapshot(f.actor)
  assert.deepEqual(after.balances, before.balances)
  assert.deepEqual(after.ledger, before.ledger)
  assert.deepEqual(after.auditEvents, before.auditEvents)
  assert.equal(after.documents.find((row) => row.id === issue).status, 'approved')
})

test('reservations protect available stock and release exactly once', async (t) => {
  const f = await fixture(t)
  await f.receipt(5)
  const reserved = await f.command('reservation.create', {
    warehouseId: f.warehouse,
    skuId: f.sku,
    quantity: 4,
    reference: 'Đơn bán 001',
  })
  assert.equal(reserved.balances[0].available, 1)
  assert.equal(reserved.balances[0].onHand, 5)
  const issue = await f.document('issue', [{ skuId: f.sku, quantity: 2 }])
  await f.command('document.approve', { id: issue })
  await assert.rejects(
    () => f.command('document.post', { id: issue }),
    errorCode('INSUFFICIENT_STOCK'),
  )
  const released = await f.command('reservation.release', { id: reserved.result.id })
  assert.equal(released.balances[0].reserved, 0)
  await assert.rejects(
    () => f.command('reservation.release', { id: reserved.result.id }),
    errorCode('INVALID_TRANSITION'),
  )
  assert.equal((await f.command('document.post', { id: issue })).balances[0].available, 3)
})

test('issue posting consumes a partial reservation atomically and release frees only the remainder', async (t) => {
  const f = await fixture(t)
  await f.receipt(10)
  const held = (
    await f.command('reservation.create', {
      warehouseId: f.warehouse,
      skuId: f.sku,
      quantity: 5,
      reference: 'SO-RESERVED',
    })
  ).result.id
  const line = {
    skuId: f.sku,
    quantity: 3,
    reservationAllocations: [{ reservationId: held, quantity: 3 }],
  }
  const cancelled = await f.document('issue', [line])
  assert.equal(
    (await f.command('document.cancel', { id: cancelled })).reservations[0].quantityRemaining,
    5,
  )
  const issue = await f.document('issue', [line])
  await f.command('document.approve', { id: issue })
  const posted = await f.command('document.post', { id: issue })
  expectReservation(posted.reservations[0], {
    status: 'partial',
    quantity: 5,
    quantityRemaining: 2,
    consumedQuantity: 3,
    releasedQuantity: 0,
  })
  assert.equal(posted.balances[0].onHand, 7)
  assert.equal(posted.balances[0].reserved, 2)
  assert.equal(posted.balances[0].available, 5)
  assert.equal(
    posted.documents.find((row) => row.id === issue).lines[0].reservationAllocations[0]
      .consumedAt !== null,
    true,
  )
  const released = await f.command('reservation.release', { id: held })
  expectReservation(released.reservations[0], {
    status: 'released',
    quantity: 5,
    quantityRemaining: 0,
    consumedQuantity: 3,
    releasedQuantity: 2,
  })
  assert.equal(released.balances[0].reserved, 0)
  await assert.rejects(
    () => f.command('reservation.release', { id: held }),
    errorCode('INVALID_TRANSITION'),
  )
})

const expectReservation = (reservation, expected) => {
  for (const [key, value] of Object.entries(expected)) assert.equal(reservation[key], value)
}
