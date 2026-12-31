// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { assertOperationsData } from '../../../src/modules/operations/validation.ts'
import { assertInboxSnapshot } from '../../../src/services/inboxValidation.ts'
import { openDatabase } from '../../database.mjs'
import { createInventory } from '../inventory/service.mjs'
import { createBusiness } from './service.mjs'

describe('snapshots của F1/F2 khớp với hợp đồng dữ liệu phía client', () => {
  const now = '2026-12-20T03:00:00.000Z'
  const tenantId = 'tenant-1'
  const owner = { tenantId, userId: 'owner-1', role: 'owner' }
  const leader = { tenantId, userId: 'leader-1', role: 'manager' }
  const staff = { tenantId, userId: 'staff-1', role: 'staff' }
  let db
  let business
  let warehouseId
  let skuId
  let phoneSuffix

  // Nạp giống hệt client Live: hai snapshot độc lập rồi kiểm tra chéo bằng validator thật.
  const loadAsClient = async (actor) => {
    const [inbox, operations] = await Promise.all([
      business.inbox(actor),
      business.operations(actor),
    ])
    const wire = JSON.parse(JSON.stringify({ inbox, operations }))
    assertInboxSnapshot(wire.inbox, 'api')
    assertOperationsData(wire.operations, wire.inbox, 'api')
    return wire
  }
  const createCustomer = (actor, name) =>
    business.createCustomer(actor, {
      name,
      phone: `09012345${(phoneSuffix += 1)}`,
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })
  const createOrder = async (actor, customer, extra = {}) => {
    await business.createOrder(actor, {
      customerId: customer.id,
      warehouseId,
      items: [{ productId: skuId, quantity: 1 }],
      discount: 0,
      shippingFee: 0,
      paymentMethod: 'cod',
      shippingAddress: '12 Cầu Giấy, Hà Nội',
      recipientName: customer.name,
      recipientPhone: customer.phone,
      note: '',
      ...extra,
    })
    return db
      .prepare(
        'SELECT sales_order_id AS id FROM sales_order_contexts WHERE tenant_id=? AND customer_id=?',
      )
      .get(tenantId, customer.id).id
  }
  const createConversation = (customer, assigneeId) => {
    const id = randomUUID()
    db.prepare(
      `INSERT INTO conversations(
        id,tenant_id,customer_id,channel,status,priority,assignee_id,subject,last_message_at,due_at,
        created_at,updated_at
      ) VALUES(?,?,?,'zalo','open','normal',?,'Hỏi giao hàng',?,?,?,?)`,
    ).run(id, tenantId, customer.id, assigneeId, now, now, now, now)
    return id
  }
  const createTicket = (customer, extra) =>
    business.createTicket(owner, {
      customerId: customer.id,
      subject: 'Kiểm tra giao hàng',
      description: 'Khách cần cập nhật tiến độ.',
      category: 'delivery',
      priority: 'normal',
      assigneeId: staff.userId,
      ...extra,
    })

  beforeEach(async () => {
    phoneSuffix = 10
    db = openDatabase()
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
      tenantId,
      'Scoped snapshot',
      now,
    )
    for (const { userId, role } of [owner, leader, staff])
      db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
        userId,
        tenantId,
        `User ${userId}`,
        role,
      )
    db.prepare(
      'INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
    ).run('assignment-1', tenantId, staff.userId, leader.userId, owner.userId, now)
    for (const { userId } of [leader, staff])
      db.prepare(
        'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
      ).run(`scope-${userId}`, tenantId, userId, 'Phones', owner.userId, now)
    const inventory = createInventory(db)
    const command = async (action, input) =>
      (await inventory.command(owner, action, input, randomUUID())).result
    warehouseId = (await command('warehouse.create', { code: 'MAIN', name: 'Kho chính' })).id
    skuId = (
      await command('sku.create', { sku: 'PHONE-1', name: 'Phone', price: 100000, reorderPoint: 0 })
    ).id
    db.prepare("UPDATE inventory_skus SET category='Phones' WHERE tenant_id=? AND id=?").run(
      tenantId,
      skuId,
    )
    business = createBusiness(db, { inventory })
  })

  afterEach(() => db?.close())

  it.each([
    ['F2', staff],
    ['F1', leader],
  ])('%s tải được đơn của khách chưa có hội thoại', async (_tier, actor) => {
    const customer = await createCustomer(staff, 'Khách Lẻ')
    const orderId = await createOrder(staff, customer)

    const { inbox, operations } = await loadAsClient(actor)

    expect(operations.orders.map((order) => order.id)).toEqual([orderId])
    expect(inbox.customers.map((item) => item.name)).toEqual(['Khách Lẻ'])
  })

  it.each([
    ['F2', staff],
    ['F1', leader],
  ])('%s tải được khách mình phụ trách dù chưa có hội thoại hay đơn', async (_tier, actor) => {
    const customer = await createCustomer(owner, 'Khách Phụ Trách')
    await business.updateCustomerProfile(owner, customer.id, { ownerId: staff.userId })

    const { inbox, operations } = await loadAsClient(actor)

    expect(inbox.customers.map((item) => item.id)).toEqual([customer.id])
    expect(operations.customerProfiles.map((item) => item.customerId)).toEqual([customer.id])
  })

  it('không để lộ khách và đơn ngoài phạm vi cho F1/F2', async () => {
    const customer = await createCustomer(owner, 'Khách Ngoài Phạm Vi')
    await createOrder(owner, customer)

    for (const actor of [staff, leader]) {
      const { inbox, operations } = await loadAsClient(actor)
      expect(inbox.customers).toEqual([])
      expect(operations.customerProfiles).toEqual([])
      expect(operations.orders).toEqual([])
    }
  })

  it('bỏ liên kết hội thoại khỏi đơn khi hội thoại đã chuyển ra ngoài phạm vi', async () => {
    const customer = await createCustomer(staff, 'Khách Chuyển')
    const conversationId = createConversation(customer, staff.userId)
    const orderId = await createOrder(staff, customer, { conversationId })
    expect((await loadAsClient(staff)).operations.orders[0].conversationId).toBe(conversationId)

    db.prepare('UPDATE conversations SET assignee_id=? WHERE tenant_id=? AND id=?').run(
      owner.userId,
      tenantId,
      conversationId,
    )
    const { inbox, operations } = await loadAsClient(staff)

    expect(inbox.conversations).toEqual([])
    expect(operations.orders.map((order) => order.id)).toEqual([orderId])
    expect(operations.orders[0]).not.toHaveProperty('conversationId')
  })

  it('bỏ liên kết đơn và hội thoại ngoài phạm vi khỏi ticket được giao', async () => {
    const customer = await createCustomer(owner, 'Khách Của Chủ')
    const orderId = await createOrder(owner, customer)
    const conversationId = createConversation(customer, owner.userId)
    await createTicket(customer, { orderId, conversationId })

    const { operations } = await loadAsClient(staff)

    expect(operations.tickets).toHaveLength(1)
    expect(operations.tickets[0]).toMatchObject({ orderId: null, conversationId: null })
    expect((await loadAsClient(owner)).operations.tickets[0]).toMatchObject({
      orderId,
      conversationId,
    })
  })
})
