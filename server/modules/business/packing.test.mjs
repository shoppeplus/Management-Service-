import { expect } from 'vitest'
import { fixture, test } from '../inventory/test-fixture.mjs'
import { createBusiness } from './service.mjs'

async function setup(t) {
  const { db, actor, inventory, command, receipt, warehouse, sku } = await fixture(t)
  const business = createBusiness(db, { inventory })
  await receipt(4)
  db.prepare('UPDATE inventory_skus SET price_known=1,price=500 WHERE tenant_id=? AND id=?').run(
    actor.tenantId,
    sku,
  )
  const customer = await business.createCustomer(actor, {
    name: 'Khách QA',
    phone: '0900000019',
    email: '',
    company: '',
    membership: 'Standard',
    location: 'Hanoi',
  })
  const { id } = (
    await business.createOrder(actor, {
      customerId: customer.id,
      warehouseId: warehouse,
      items: [{ productId: sku, quantity: 2 }],
      discount: 0,
      shippingFee: 0,
      paymentMethod: 'cod',
      shippingAddress: 'Hà Nội',
      recipientName: customer.name,
      recipientPhone: customer.phone,
      note: '',
    })
  ).orders[0]
  const state = () =>
    db
      .prepare(
        'SELECT fulfillment_status AS status FROM sales_order_contexts WHERE tenant_id=? AND sales_order_id=?',
      )
      .get(actor.tenantId, id).status
  const stock = async () => (await inventory.snapshot(actor)).balances[0]
  const pack = () => business.changeOrderStatus(actor, id, { status: 'packing' })
  return { db, actor, command, business, id, state, stock, pack }
}

test('packs a warehouse-confirmed order and issues stock exactly once at pickup', async (t) => {
  const { db, actor, command, business, id, state, stock, pack } = await setup(t)
  const confirm = () => command('salesOrder.confirm', { id }, 'same-confirmation-key')
  await confirm()
  await confirm()
  expect(state()).toBe('confirmed')
  await pack()
  expect(state()).toBe('packing')
  expect(await stock()).toMatchObject({ onHand: 4, reserved: 2 })
  const shipment = (await business.createShipment(actor, { orderId: id, carrierId: 'manual' }))
    .shipments[0]
  await expect(command('salesOrder.cancel', { id, reason: 'cancel test' })).rejects.toThrow()
  await expect(command('salesOrder.fulfill', { id })).rejects.toThrow()
  const pickup = () => business.advanceShipment(actor, shipment.id, { status: 'in_transit' })
  await pickup()
  await expect(pickup()).rejects.toThrow()
  expect(await stock()).toMatchObject({ onHand: 2, reserved: 0 })
  expect(state()).toBe('shipped')
  const lineId = db
    .prepare('SELECT id FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?')
    .get(actor.tenantId, id).id
  const receive = () =>
    command('salesOrder.return', {
      id,
      reason: 'customer return',
      lines: [{ lineId, quantity: 2 }],
    })
  await expect(receive()).rejects.toThrow(/vận chuyển/)
  await business.advanceShipment(actor, shipment.id, { status: 'delivered' })
  expect(state()).toBe('delivered')
  await receive()
  expect(state()).toBe('returned')
  expect((await stock()).onHand).toBe(4)
})

test('packs existing mismatched orders without replaying reservations', async (t) => {
  const { db, actor, command, id, state, stock, pack } = await setup(t)
  await command('salesOrder.confirm', { id })
  db.prepare(
    "UPDATE sales_order_contexts SET fulfillment_status='draft' WHERE tenant_id=? AND sales_order_id=?",
  ).run(actor.tenantId, id)
  await pack()
  expect(await stock()).toMatchObject({ onHand: 4, reserved: 2 })
  await expect(pack()).rejects.toThrow()
  await command('salesOrder.cancel', { id, reason: 'customer cancelled' })
  expect(state()).toBe('cancelled')
  expect((await stock()).reserved).toBe(0)
})

test('keeps direct issue and partial and complete warehouse returns in sync', async (t) => {
  const { db, actor, command, id, state, pack } = await setup(t)
  await command('salesOrder.confirm', { id })
  await command('salesOrder.fulfill', { id })
  expect(state()).toBe('shipped')
  await expect(pack()).rejects.toThrow()
  const lineId = db
    .prepare('SELECT id FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?')
    .get(actor.tenantId, id).id
  for (const expected of ['shipped', 'returned']) {
    await command('salesOrder.return', {
      id,
      reason: 'returned item',
      lines: [{ lineId, quantity: 1 }],
    })
    expect(state()).toBe(expected)
  }
})

test('cancelling a shipment leaves the hold until order cancellation', async (t) => {
  const { actor, command, business, id, stock, pack, state } = await setup(t)
  await command('salesOrder.confirm', { id })
  await pack()
  const shipment = (await business.createShipment(actor, { orderId: id, carrierId: 'manual' }))
    .shipments[0]
  await business.advanceShipment(actor, shipment.id, { status: 'cancelled' })
  expect(state()).toBe('packing')
  expect((await stock()).reserved).toBe(2)
  await business.changeOrderStatus(actor, id, { status: 'cancelled' })
  expect(state()).toBe('cancelled')
  expect((await stock()).reserved).toBe(0)
})
