import assert from 'node:assert/strict'
import { fixture, test, errorCode } from './test-fixture.mjs'
import { createInventoryExportService } from '../inventory-export/service.mjs'

const reserve = async (f, quantity, reference = 'SO-01') =>
  (
    await f.command('reservation.create', {
      warehouseId: f.warehouse,
      skuId: f.sku,
      quantity,
      reference,
    })
  ).result.id

test('WMS-03 order confirmation, retry and cancellation preserve physical stock and value', async (t) => {
  const f = await fixture(t)
  await f.receipt(1)
  await f.command('sku.update', { id: f.sku, price: 200 })
  const id = (
    await f.command('salesOrder.create', {
      warehouseId: f.warehouse,
      customerReference: 'WMS-03',
      lines: [{ skuId: f.sku, quantity: 1 }],
    })
  ).result.id
  const confirm = () => f.command('salesOrder.confirm', { id }, 'confirm-once')
  const held = await confirm()
  await confirm()
  const rid = held.reservations[0].id
  const cancel = () =>
    f.command('salesOrder.cancel', { id, reason: 'Khách hủy đơn' }, 'cancel-once')
  await cancel()
  const { ledger, balances } = await cancel()
  assert.deepEqual(
    ledger.map((e) => e.kind),
    ['released', 'reserved', 'receipt'],
  )
  assert.equal(balances[0].available, 1)
  for (const [i, entry] of ledger.slice(0, 2).entries()) {
    assert.equal(entry.reservationId, rid)
    assert.equal(entry.reservedDelta, i === 0 ? -1 : 1)
    assert.equal(entry.reservedAfter, i)
    assert.equal(entry.actorId, f.actor.userId)
    assert.equal(entry.quantity, 0)
    assert.equal(entry.valueChange, 0)
    assert.equal(entry.onHandAfter, 1)
    assert.equal(entry.valueAfter, 100)
  }
  assert.deepEqual(
    (
      await f.inventory.snapshot({
        tenantId: 'tenant-b',
        role: 'owner',
        userId: 'tenant-b-owner',
      })
    ).ledger,
    [],
  )
  assert.throws(
    () =>
      f.db
        .prepare('UPDATE ledger SET reserved_delta=0 WHERE tenant_id=? AND reservation_id=?')
        .run(f.actor.tenantId, rid),
    /immutable/,
  )
  const result = await createInventoryExportService(f.db, f.inventory).query(f.actor, {
    datasets: ['ledger'],
  })
  assert.deepEqual(
    result.datasets.ledger.rows
      .slice(0, 2)
      .map((r) => [r.reservationId, r.reservedDelta, r.reservedAfter]),
    [
      [rid, -1, 0],
      [rid, 1, 1],
    ],
  )
})

test('WMS-03 reservation changes do not invalidate a physical stock count', async (t) => {
  const f = await fixture(t)
  await f.receipt(3)
  const id = (await f.command('count.create', { warehouseId: f.warehouse, name: 'Kiểm kê' })).result
    .id
  await reserve(f, 1)
  await f.command('count.record', { id, lines: [{ skuId: f.sku, countedQuantity: 3 }] })
  const result = await f.command('count.approve', { id })
  assert.equal(result.ledger[0].kind, 'reserved')
  assert.equal(result.balances[0].available, 2)
})

test('WMS-03 partial use and expiration release only the remaining units, including other holds', async (t) => {
  const f = await fixture(t)
  await f.receipt(10)
  const id = await reserve(f, 5)
  const other = await reserve(f, 1, 'SO-02')
  const issue = await f.document('issue', [
    { skuId: f.sku, quantity: 3, reservationAllocations: [{ reservationId: id, quantity: 3 }] },
  ])
  await f.post(issue)
  f.db
    .prepare('UPDATE reservations SET expires_at=? WHERE tenant_id=? AND id=?')
    .run('2020-01-01T00:00:00.000Z', f.actor.tenantId, id)
  await f.command('reservation.expireStale', {})
  await f.command('reservation.expireStale', {})
  const { ledger, balances } = await f.command('reservation.release', { id: other })
  const events = ledger.filter((e) => e.reservationId)
  assert.deepEqual(
    events.map((e) => [e.kind, e.reservationId, e.reservedDelta, e.reservedAfter]),
    [
      ['released', other, -1, 0],
      ['reservation_expired', id, -2, 1],
      ['reservation_consumed', id, -3, 3],
      ['reserved', other, 1, 6],
      ['reserved', id, 5, 5],
    ],
  )
  assert.equal(events[2].documentId, issue)
  assert.equal(
    ledger.reduce((n, e) => n + e.quantity, 0),
    7,
  )
  assert.equal(
    ledger.reduce((n, e) => n + e.valueChange, 0),
    700,
  )
  assert.equal(balances[0].available, 7)
  await assert.rejects(
    () => f.command('reservation.release', { id }),
    errorCode('INVALID_TRANSITION'),
  )
  assert.equal((await f.inventory.snapshot(f.actor)).ledger.length, 7)
})

test('WMS-03 a failed ledger insert rolls back reservation and balance together', async (t) => {
  const f = await fixture(t)
  await f.receipt(3)
  const id = await reserve(f, 2)
  f.db.exec(`CREATE TEMP TRIGGER block_release BEFORE INSERT ON ledger WHEN NEW.kind='released'
    BEGIN SELECT RAISE(ABORT,'blocked ledger'); END;`)
  await assert.rejects(() => f.command('reservation.release', { id }), /blocked ledger/)
  const snapshot = await f.inventory.snapshot(f.actor)
  assert.equal(snapshot.reservations[0].status, 'active')
  assert.equal(snapshot.balances[0].reserved, 2)
  assert.equal(snapshot.ledger.length, 2)
})
