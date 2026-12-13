// @vitest-environment node
import { createHash, randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { createBusiness } from './modules/business/service.mjs'
import { openDatabase } from './database.mjs'
import { createInventory } from './modules/inventory/service.mjs'

const fixtures = []
function fixture() {
  const db = openDatabase()
  fixtures.push(db)
  const tenantId = randomUUID()
  const userId = randomUUID()
  db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
    tenantId,
    'Business test',
    new Date().toISOString(),
  )
  db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
    userId,
    tenantId,
    'Test Owner',
    'owner',
  )
  const actor = { tenantId, userId, role: 'owner' }
  const inventory = createInventory(db)
  const command = (action, input) => inventory.command(actor, action, input, randomUUID()).result
  const warehouseId = command('warehouse.create', { code: 'MAIN', name: 'Main warehouse' }).id
  const skuId = command('sku.create', {
    sku: 'SKU-REAL',
    name: 'Real item',
    price: 918000,
    reorderPoint: 0,
  }).id
  const receipt = command('document.create', {
    type: 'receipt',
    warehouseId,
    lines: [{ skuId, quantity: 5, unitCost: 500000 }],
  })

  command('document.approve', { id: receipt.id })
  command('document.post', { id: receipt.id })
  const business = createBusiness(db, { inventory })
  return { db, actor, inventory, business, warehouseId, skuId }
}

afterEach(() => {
  while (fixtures.length) fixtures.pop().close()
})

describe('SQLite business data', () => {
  it('imports TikTok Shop Customer Service messages idempotently and scopes replies to assigned Shops', () => {
    const { db, actor, business } = fixture()
    const timestamp = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    db.prepare(
      `INSERT INTO tiktokshop_accounts(
        tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at
      ) VALUES(?,?,'cipher','nonce','tag',?,?,?)`,
    ).run(actor.tenantId, 'shop-1', 'Connected Shop', timestamp, timestamp)

    const imported = business.importTikTokShopMessages(actor, 'shop-1', [
      {
        conversationId: 'remote-conversation-1',
        buyerId: 'buyer-1',
        buyerName: 'Mai Anh',
        messages: [
          { id: 'remote-message-1', role: 'buyer', text: 'Xin chào shop', sentAt: timestamp },
          { id: 'remote-message-2', role: 'seller', text: 'Chào bạn', sentAt: timestamp },
        ],
      },
    ])
    const conversation = db
      .prepare('SELECT id,shop_id,unread,connection_id FROM conversations WHERE tenant_id=?')
      .get(actor.tenantId)

    expect(imported).toEqual({
      importedConversations: 1,
      importedMessages: 2,
      skippedConversations: 0,
    })
    expect(conversation).toMatchObject({ shop_id: 'shop-1', unread: 1 })
    expect(
      db
        .prepare(
          'SELECT external_id,type,origin FROM messages WHERE tenant_id=? AND conversation_id=? ORDER BY external_id',
        )
        .all(actor.tenantId, conversation.id),
    ).toEqual([
      { external_id: 'remote-message-1', type: 'incoming', origin: 'human' },
      { external_id: 'remote-message-2', type: 'outgoing', origin: 'human' },
    ])
    const customer = business.inbox(actor).customers.find((item) => item.name === 'Mai Anh')
    expect(customer).toMatchObject({
      firstInboundAt: timestamp,
      tenure: 'existing',
      potentialStatus: 'unrated',
    })
    expect(
      business.updateCustomerPotential(actor, customer.id, { potentialStatus: 'potential' }),
    ).toMatchObject({
      firstInboundAt: timestamp,
      potentialStatus: 'potential',
      potentialUpdatedBy: actor.userId,
    })
    expect(
      db
        .prepare(
          'SELECT action,entity_id,details_json FROM audit_events WHERE tenant_id=? AND action=?',
        )
        .get(actor.tenantId, 'customer.potential.updated'),
    ).toMatchObject({
      entity_id: customer.id,
      action: 'customer.potential.updated',
    })
    const adminId = randomUUID()
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      adminId,
      actor.tenantId,
      'Test Admin',
      'admin',
    )
    expect(
      business.importTikTokShopMessages(
        { tenantId: actor.tenantId, userId: adminId, role: 'admin' },
        'shop-1',
        [],
      ),
    ).toEqual({
      importedConversations: 0,
      importedMessages: 0,
      skippedConversations: 0,
    })
    expect(
      business.importTikTokShopMessages(actor, 'shop-1', [
        {
          conversationId: 'remote-conversation-1',
          buyerId: 'buyer-1',
          buyerName: 'Mai Anh',
          messages: [
            { id: 'remote-message-1', role: 'buyer', text: 'Xin chào shop', sentAt: timestamp },
            { id: 'remote-message-2', role: 'seller', text: 'Chào bạn', sentAt: timestamp },
          ],
        },
      ]),
    ).toEqual({
      importedConversations: 0,
      importedMessages: 0,
      skippedConversations: 0,
    })
    expect(
      db
        .prepare('SELECT unread FROM conversations WHERE tenant_id=? AND id=?')
        .get(actor.tenantId, conversation.id).unread,
    ).toBe(1)

    const memberId = randomUUID()
    const unassignedId = randomUUID()
    for (const [userId, name] of [
      [memberId, 'Assigned Member'],
      [unassignedId, 'Unassigned Member'],
    ]) {
      db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
        userId,
        actor.tenantId,
        name,
        'staff',
      )
    }
    db.prepare(
      `INSERT INTO tiktokshop_user_assignments(tenant_id,shop_id,user_id,assigned_by,created_at)
       VALUES(?,?,?,?,?)`,
    ).run(actor.tenantId, 'shop-1', memberId, actor.userId, timestamp)
    const leaderId = randomUUID()
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      leaderId,
      actor.tenantId,
      'Assigned Lead',
      'manager',
    )
    db.prepare(
      `INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at)
       VALUES(?,?,?,?,?,?)`,
    ).run(randomUUID(), actor.tenantId, memberId, leaderId, actor.userId, timestamp)
    db.prepare(
      `INSERT INTO channel_lead_allocations(
        tenant_id,connection_id,leader_id,assigned_by,created_at
      ) VALUES(?,?,?,?,?)`,
    ).run(actor.tenantId, conversation.connection_id, leaderId, actor.userId, timestamp)
    db.prepare(
      `INSERT INTO channel_sale_assignments(
        tenant_id,connection_id,leader_id,sale_id,round_robin_order,assigned_by,created_at
      ) VALUES(?,?,?,?,?,?,?)`,
    ).run(
      actor.tenantId,
      conversation.connection_id,
      leaderId,
      memberId,
      0,
      actor.userId,
      timestamp,
    )
    db.prepare('UPDATE conversations SET assignee_id=? WHERE tenant_id=? AND id=?').run(
      memberId,
      actor.tenantId,
      conversation.id,
    )
    const assignedMember = { tenantId: actor.tenantId, userId: memberId, role: 'staff' }
    const unassignedMember = { tenantId: actor.tenantId, userId: unassignedId, role: 'staff' }
    expect(business.getTikTokShopReplyTarget(assignedMember, conversation.id)).toEqual({
      shopId: 'shop-1',
      remoteConversationId: 'remote-conversation-1',
    })
    expect(() => business.getTikTokShopReplyTarget(unassignedMember, conversation.id)).toThrow(
      'Không tìm thấy hội thoại.',
    )
    business.claimTikTokShopConversation(assignedMember, conversation.id)
    expect(
      business.recordTikTokShopReply(assignedMember, conversation.id, {
        text: 'Mình hỗ trợ bạn nhé',
        messageId: 'remote-reply-1',
        sentAt: timestamp,
      }),
    ).toMatchObject({ id: conversation.id })
  })

  it('stores the tenant-specific customer classification window and audits the change', () => {
    const { db, actor, business } = fixture()

    expect(business.updateNewCustomerWindowDays(actor, { newCustomerWindowDays: 7 })).toEqual({
      newCustomerWindowDays: 7,
    })
    expect(business.inbox(actor).newCustomerWindowDays).toBe(7)
    expect(
      JSON.parse(
        db.prepare('SELECT config_json FROM tenants WHERE id=?').get(actor.tenantId).config_json,
      ),
    ).toMatchObject({ newCustomerWindowDays: 7 })
    expect(
      db.prepare('SELECT action,entity_id FROM audit_events WHERE tenant_id=?').all(actor.tenantId),
    ).toContainEqual({
      action: 'tenant.customer_classification_window.updated',
      entity_id: actor.tenantId,
    })
    expect(() =>
      business.updateNewCustomerWindowDays(actor, { newCustomerWindowDays: 366 }),
    ).toThrow('số nguyên')
    const adminId = randomUUID()
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      adminId,
      actor.tenantId,
      'Test Admin',
      'admin',
    )
    expect(
      business.updateNewCustomerWindowDays(
        { tenantId: actor.tenantId, userId: adminId, role: 'admin' },
        { newCustomerWindowDays: 8 },
      ),
    ).toEqual({ newCustomerWindowDays: 8 })
    const managerId = randomUUID()
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      managerId,
      actor.tenantId,
      'Test Manager',
      'manager',
    )
    expect(() =>
      business.updateNewCustomerWindowDays(
        { tenantId: actor.tenantId, userId: managerId, role: 'manager' },
        { newCustomerWindowDays: 9 },
      ),
    ).toThrow('Chỉ F0')
  })

  it('creates a canonical customer and stock-backed order atomically', () => {
    const { db, actor, inventory, business, warehouseId, skuId } = fixture()
    const customer = business.createCustomer(actor, {
      name: 'Customer One',
      phone: '+84 903 456 789',
      email: 'customer@example.com',
      company: '',
      membership: 'Standard',
      location: 'Hanoi',
    })
    const input = {
      customerId: customer.id,
      warehouseId,
      items: [{ productId: skuId, quantity: 2 }],
      discount: 0,
      shippingFee: 20000,
      paymentMethod: 'cod',
      shippingAddress: '12 Cầu Giấy, Hà Nội',
      recipientName: customer.name,
      recipientPhone: customer.phone,
      note: '',
    }

    const created = business.createOrder(actor, input)
    expect(created.orders).toHaveLength(1)
    expect(created.orders[0]).toMatchObject({
      customerId: customer.id,
      status: 'draft',
      subtotal: 1836000,
      total: 1856000,
      items: [{ productId: skuId, unitPrice: 918000, quantity: 2 }],
    })
    expect(created.products.find((product) => product.id === skuId)?.stock).toBe(5)

    const confirmed = business.changeOrderStatus(actor, created.orders[0].id, {
      status: 'confirmed',
    })
    expect(confirmed.orders[0].status).toBe('confirmed')
    expect(
      inventory.snapshot(actor).balances.find((balance) => balance.skuId === skuId)?.reserved,
    ).toBe(2)
    expect(
      db.prepare('SELECT COUNT(*) AS count FROM audit_events WHERE tenant_id=?').get(actor.tenantId)
        .count,
    ).toBeGreaterThan(0)
  })

  it('persists internal notes and ticket comments while rejecting unsent live replies', async () => {
    const { db, actor, business } = fixture()
    const customer = business.createCustomer(actor, {
      name: 'Customer Two',
      phone: '',
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })

    const now = new Date().toISOString()
    db.prepare(
      `INSERT INTO conversations(
        id,tenant_id,customer_id,channel,subject,last_message_at,due_at,created_at,updated_at
      ) VALUES(?,?,?,'livechat','Question',?,?,?,?)`,
    ).run('conversation-one', actor.tenantId, customer.id, now, now, now, now)

    business.updateConversation(actor, 'conversation-one', {
      status: 'pending',
      tags: ['Follow up'],
    })
    const noted = await business.sendMessage(actor, 'conversation-one', {
      type: 'note',
      text: 'Call customer tomorrow.',
    })
    expect(noted.status).toBe('pending')
    expect(noted.messages[0]).toMatchObject({ type: 'note', text: 'Call customer tomorrow.' })
    await expect(
      business.sendMessage(actor, 'conversation-one', {
        type: 'outgoing',
        text: 'We will help.',
      }),
    ).rejects.toThrow(/Chưa có adapter gửi tin thật/)

    const snapshot = business.createTicket(actor, {
      customerId: customer.id,
      orderId: null,
      conversationId: 'conversation-one',
      subject: 'Delivery question',
      description: 'Customer is asking about delivery timing.',
      category: 'delivery',
      priority: 'normal',
      assigneeId: actor.userId,
    })
    const ticketId = snapshot.tickets[0].id
    const commented = business.addTicketComment(actor, ticketId, {
      text: 'Checking carrier details.',
    })
    expect(commented.tickets[0].comments).toHaveLength(1)
  })

  it('keeps Facebook messages visible as pending and failed until provider delivery is confirmed', async () => {
    const { db, actor, business } = fixture()
    const customer = business.createCustomer(actor, {
      name: 'Messenger customer',
      phone: '',
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })
    const timestamp = new Date().toISOString()
    const pageId = '1234567890'
    const recipientId = '9876543210'
    const connectionId = `fbm-${createHash('sha256')
      .update(`${actor.tenantId}:${pageId}`)
      .digest('hex')
      .slice(0, 32)}`
    db.prepare(
      `INSERT INTO channel_connections(id,tenant_id,channel,account_name,status,created_at,updated_at)
       VALUES(?,?,'messenger','Test page','connected',?,?)`,
    ).run(connectionId, actor.tenantId, timestamp, timestamp)
    db.prepare(
      `INSERT INTO conversations(
        id,tenant_id,customer_id,channel,connection_id,external_id,subject,
        last_message_at,due_at,created_at,updated_at
      ) VALUES('messenger-conversation',?,?,'messenger',?,?,'Question',?,?,?,?)`,
    ).run(
      actor.tenantId,
      customer.id,
      connectionId,
      `${pageId}:${recipientId}`,
      timestamp,
      timestamp,
      timestamp,
      timestamp,
    )

    let confirmSend
    const sending = business.sendMessage(
      actor,
      'messenger-conversation',
      { type: 'outgoing', text: 'Hello' },
      'human',
      { sendMessage: () => new Promise((resolve) => (confirmSend = resolve)) },
    )
    expect(
      business
        .inbox(actor)
        .conversations.find((conversation) => conversation.id === 'messenger-conversation')
        .messages[0],
    ).toMatchObject({ text: 'Hello', deliveryStatus: 'pending' })

    confirmSend({ messageId: 'facebook-message-1', sentAt: timestamp })
    await sending
    let messages = business
      .inbox(actor)
      .conversations.find((conversation) => conversation.id === 'messenger-conversation').messages
    expect(messages[0]).toMatchObject({ text: 'Hello', deliveryStatus: 'sent' })

    await expect(
      business.sendMessage(
        actor,
        'messenger-conversation',
        { type: 'outgoing', text: 'Try again' },
        'human',
        { sendMessage: async () => Promise.reject(new Error('provider unavailable')) },
      ),
    ).rejects.toThrow('provider unavailable')
    messages = business
      .inbox(actor)
      .conversations.find((conversation) => conversation.id === 'messenger-conversation').messages
    expect(messages[1]).toMatchObject({ text: 'Try again', deliveryStatus: 'failed' })
  })

  it('requires explicit manual logistics and records shipment progress without marking payment paid', () => {
    const { actor, business, warehouseId, skuId } = fixture()
    const customer = business.createCustomer(actor, {
      name: 'Customer Three',
      phone: '0903456789',
      email: '',
      company: '',
      membership: 'Standard',
      location: 'Hanoi',
    })
    const orderId = business.createOrder(actor, {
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
    }).orders[0].id
    business.changeOrderStatus(actor, orderId, { status: 'confirmed' })
    business.changeOrderStatus(actor, orderId, { status: 'packing' })

    expect(() => business.createShipment(actor, { orderId, carrierId: 'demo-express' })).toThrow(
      /Chưa cấu hình hãng vận chuyển thật/,
    )
    const created = business.createShipment(actor, { orderId, carrierId: 'manual' })
    const shipment = created.shipments[0]
    expect(shipment).toMatchObject({ carrierId: 'manual', status: 'ready' })

    const moving = business.advanceShipment(actor, shipment.id, {
      status: 'in_transit',
      description: 'Handed to carrier by warehouse staff.',
    })
    expect(moving.orders[0].status).toBe('shipped')
    expect(moving.orders[0].paymentStatus).toBe('unpaid')
    expect(moving.shipments[0].events).toHaveLength(2)
  })

  it('snapshots customer warranty months on sale and starts coverage on a recorded delivery date', () => {
    const { db, actor, business, inventory, warehouseId, skuId } = fixture()
    const actualDeliveredAt = new Date(Date.now() - 86400000).toISOString()
    const supplierWarrantyEndsAt = new Date(Date.now() + 2 * 365 * 86400000).toISOString()
    db.prepare(
      'UPDATE stock_lots SET supplier_warranty_ends_at=? WHERE tenant_id=? AND sku_id=?',
    ).run(supplierWarrantyEndsAt, actor.tenantId, skuId)
    inventory.command(actor, 'sku.update', { id: skuId, warrantyMonths: 12 }, randomUUID())
    const customer = business.createCustomer(actor, {
      name: 'Warranty Customer',
      phone: '0903456788',
      email: '',
      company: '',
      membership: 'Standard',
      location: 'Hanoi',
    })
    const orderId = business.createOrder(actor, {
      customerId: customer.id,
      warehouseId,
      items: [{ productId: skuId, quantity: 1, customerWarrantyMonths: 18 }],
      discount: 0,
      shippingFee: 0,
      paymentMethod: 'cod',
      shippingAddress: '12 Cầu Giấy, Hà Nội',
      recipientName: customer.name,
      recipientPhone: customer.phone,
      note: '',
    }).orders[0].id
    inventory.command(actor, 'sku.update', { id: skuId, warrantyMonths: 6 }, randomUUID())
    const line = db
      .prepare(
        'SELECT id,customer_warranty_months FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?',
      )
      .get(actor.tenantId, orderId)
    expect(line.customer_warranty_months).toBe(18)

    business.changeOrderStatus(actor, orderId, { status: 'confirmed' })
    business.changeOrderStatus(actor, orderId, { status: 'packing' })
    const shipment = business.createShipment(actor, { orderId, carrierId: 'manual' }).shipments[0]
    business.advanceShipment(actor, shipment.id, { status: 'in_transit' })
    expect(() =>
      business.advanceShipment(actor, shipment.id, {
        status: 'delivered',
        actualDeliveredAt: '2999-01-15',
      }),
    ).toThrow(/không ở tương lai/)
    business.advanceShipment(actor, shipment.id, {
      status: 'delivered',
      actualDeliveredAt,
    })

    expect(
      db
        .prepare(
          'SELECT customer_warranty_started_at,customer_warranty_ends_at,customer_warranty_status FROM sales_order_lines WHERE tenant_id=? AND id=?',
        )
        .get(actor.tenantId, line.id),
    ).toEqual({
      customer_warranty_started_at: actualDeliveredAt,
      customer_warranty_ends_at: supplierWarrantyEndsAt,
      customer_warranty_status: 'active',
    })
    const warrantyId = inventory.command(
      actor,
      'warranty.create',
      {
        salesOrderLineId: line.id,
        quantity: 1,
        customerName: customer.name,
        issue: 'Thiết bị không hoạt động',
      },
      randomUUID(),
    ).result.id
    expect(
      db
        .prepare(
          'SELECT serial_id,sales_order_line_id,quantity,warranty_valid_at_intake,warranty_ends_at,reconciliation_status FROM warranties WHERE tenant_id=? AND id=?',
        )
        .get(actor.tenantId, warrantyId),
    ).toEqual({
      serial_id: null,
      sales_order_line_id: line.id,
      quantity: 1,
      warranty_valid_at_intake: 1,
      warranty_ends_at: supplierWarrantyEndsAt,
      reconciliation_status: 'verified',
    })

    const pendingOrderId = business.createOrder(actor, {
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
    }).orders[0].id
    business.changeOrderStatus(actor, pendingOrderId, { status: 'confirmed' })
    business.changeOrderStatus(actor, pendingOrderId, { status: 'packing' })
    const pendingShipment = business.createShipment(actor, {
      orderId: pendingOrderId,
      carrierId: 'manual',
    }).shipments[0]
    business.advanceShipment(actor, pendingShipment.id, { status: 'in_transit' })
    business.advanceShipment(actor, pendingShipment.id, { status: 'delivered' })
    const pendingLine = db
      .prepare(
        'SELECT id,customer_warranty_started_at,customer_warranty_ends_at,customer_warranty_status FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?',
      )
      .get(actor.tenantId, pendingOrderId)
    expect(pendingLine).toMatchObject({
      customer_warranty_started_at: null,
      customer_warranty_ends_at: null,
      customer_warranty_status: 'reconciliation_required',
    })
    const pendingWarrantyId = inventory.command(
      actor,
      'warranty.create',
      {
        salesOrderLineId: pendingLine.id,
        customerName: customer.name,
        issue: 'Công tắc chập chờn',
      },
      randomUUID(),
    ).result.id
    expect(
      db
        .prepare(
          'SELECT warranty_valid_at_intake,reconciliation_status FROM warranties WHERE tenant_id=? AND id=?',
        )
        .get(actor.tenantId, pendingWarrantyId),
    ).toEqual({
      warranty_valid_at_intake: null,
      reconciliation_status: 'pending_reconciliation',
    })
  })

  it('keeps customer data tenant-scoped and rejects duplicate normalized phone numbers', () => {
    const { actor, business } = fixture()
    business.createCustomer(actor, {
      name: 'First Customer',
      phone: '+84 903 456 789',
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })
    expect(() =>
      business.createCustomer(actor, {
        name: 'Duplicate Customer',
        phone: '0903456789',
        email: '',
        company: '',
        membership: 'Standard',
        location: '',
      }),
    ).toThrow(/số điện thoại này đã tồn tại/)
    expect(() => business.updateCustomer(actor, 'not-this-tenant', { name: 'Other' })).toThrow(
      /Không tìm thấy khách hàng/,
    )
  })

  it('limits non-admin inbox and operations snapshots to assigned product categories', async () => {
    const { db, actor, business, inventory, warehouseId, skuId } = fixture()
    const allowedSkuId = skuId
    const otherSkuId = inventory.command(
      actor,
      'sku.create',
      { sku: 'SKU-HOME', name: 'Home item', price: 250000, reorderPoint: 0 },
      randomUUID(),
    ).result.id
    db.prepare('UPDATE inventory_skus SET category=? WHERE tenant_id=? AND id=?').run(
      'Camera & An ninh',
      actor.tenantId,
      allowedSkuId,
    )
    db.prepare('UPDATE inventory_skus SET category=? WHERE tenant_id=? AND id=?').run(
      'Đồ gia dụng',
      actor.tenantId,
      otherSkuId,
    )

    const allowedCustomer = business.createCustomer(actor, {
      name: 'Electronics Customer',
      phone: '',
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })
    const otherCustomer = business.createCustomer(actor, {
      name: 'Home Customer',
      phone: '',
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })
    const now = new Date().toISOString()
    const insertConversation = (id, customerId, subject) =>
      db
        .prepare(
          `INSERT INTO conversations(
          id,tenant_id,customer_id,channel,subject,last_message_at,due_at,created_at,updated_at
        ) VALUES(?,?,?,'livechat',?,?,?,?,?)`,
        )
        .run(id, actor.tenantId, customerId, subject, now, now, now, now)
    insertConversation('conversation-electronics', allowedCustomer.id, 'Camera bảo hành')
    insertConversation('conversation-home', otherCustomer.id, 'Bình gốm')
    insertConversation('conversation-custom-category', allowedCustomer.id, 'Rau sạch')
    db.prepare('UPDATE conversations SET tags_json=? WHERE tenant_id=? AND id=?').run(
      JSON.stringify(['Thực phẩm']),
      actor.tenantId,
      'conversation-custom-category',
    )

    const makeOrder = (customerId, items) =>
      business
        .createOrder(actor, {
          customerId,
          items,
          discount: 0,
          shippingFee: 0,
          paymentMethod: 'cod',
          shippingAddress: '12 Cầu Giấy, Hà Nội',
          recipientName: 'Test Customer',
          recipientPhone: '0903456789',
          note: '',
          warehouseId,
        })
        .orders.at(-1)
    const allowedOrder = makeOrder(allowedCustomer.id, [{ productId: allowedSkuId, quantity: 1 }])
    makeOrder(otherCustomer.id, [{ productId: otherSkuId, quantity: 1 }])
    makeOrder(allowedCustomer.id, [
      { productId: allowedSkuId, quantity: 1 },
      { productId: otherSkuId, quantity: 1 },
    ])

    const scopedUserId = randomUUID()
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      scopedUserId,
      actor.tenantId,
      'Scoped Staff',
      'staff',
    )
    db.prepare(
      'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
    ).run(randomUUID(), actor.tenantId, scopedUserId, 'Điện tử', actor.userId, now)
    db.prepare(
      'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
    ).run(randomUUID(), actor.tenantId, scopedUserId, 'Thực phẩm', actor.userId, now)
    db.prepare('UPDATE customer_profiles SET owner_id=? WHERE tenant_id=? AND customer_id=?').run(
      scopedUserId,
      actor.tenantId,
      allowedCustomer.id,
    )
    const scopedActor = { tenantId: actor.tenantId, userId: scopedUserId, role: 'staff' }
    expect(() =>
      business.updateCustomerPotential(scopedActor, otherCustomer.id, {
        potentialStatus: 'potential',
      }),
    ).toThrow('ngoài phạm vi')
    expect(
      business.updateCustomerPotential(scopedActor, allowedCustomer.id, {
        potentialStatus: 'non_potential',
      }),
    ).toMatchObject({
      potentialStatus: 'non_potential',
      potentialUpdatedBy: scopedUserId,
    })

    expect(
      business.inbox(scopedActor).conversations.map((conversation) => conversation.id),
    ).toEqual(['conversation-custom-category', 'conversation-electronics'])
    const scopedSnapshot = business.operations(scopedActor)
    expect(scopedSnapshot.products.map((product) => product.id)).toEqual([allowedSkuId])
    expect(scopedSnapshot.orders.map((order) => order.id)).toEqual([allowedOrder.id])
    expect(scopedSnapshot.customerProfiles.map((profile) => profile.customerId)).toEqual([
      allowedCustomer.id,
    ])

    const managerId = randomUUID()
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      managerId,
      actor.tenantId,
      'Team Manager',
      'manager',
    )
    db.prepare(
      'INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
    ).run(randomUUID(), actor.tenantId, scopedUserId, managerId, actor.userId, now)
    const managerActor = { tenantId: actor.tenantId, userId: managerId, role: 'manager' }
    expect(
      business.inbox(managerActor).conversations.map((conversation) => conversation.id),
    ).toEqual(['conversation-custom-category', 'conversation-electronics'])
    expect(
      business.updateConversation(managerActor, 'conversation-electronics', {
        tags: ['Ngắt chuỗi'],
      }).tags,
    ).toEqual(['Ngắt chuỗi'])
    expect(() =>
      business.updateConversation(managerActor, 'conversation-electronics', { status: 'pending' }),
    ).toThrow('Bạn không có quyền')
    await expect(
      business.sendMessage(managerActor, 'conversation-electronics', {
        type: 'outgoing',
        text: 'I should not be able to send this.',
      }),
    ).rejects.toThrow('Chưa có adapter gửi tin thật')
    expect(business.operations(managerActor).products.map((product) => product.id)).toEqual([
      allowedSkuId,
    ])
    expect(business.operations(managerActor).orders.map((order) => order.id)).toEqual([
      allowedOrder.id,
    ])

    const scopedOrder = business
      .createOrder(scopedActor, {
        customerId: allowedCustomer.id,
        conversationId: 'conversation-electronics',
        warehouseId,
        items: [{ productId: allowedSkuId, quantity: 1 }],
        discount: 0,
        shippingFee: 0,
        paymentMethod: 'cod',
        shippingAddress: '12 Cầu Giấy, Hà Nội',
        recipientName: 'Electronics Customer',
        recipientPhone: '0903456789',
        note: '',
      })
      .orders.find((order) => order.id !== allowedOrder.id)
    expect(scopedOrder).toBeDefined()
    const updatedConversation = await business.sendMessage(
      scopedActor,
      'conversation-electronics',
      { type: 'note', text: 'Customer also asked about serum.' },
    )
    expect(updatedConversation.id).toBe('conversation-electronics')
    expect(() =>
      business.updateConversation(scopedActor, 'conversation-home', { status: 'pending' }),
    ).toThrow('Không tìm thấy hội thoại.')
    await expect(
      business.sendMessage(scopedActor, 'conversation-home', {
        type: 'note',
        text: 'This conversation is outside the assigned category.',
      }),
    ).rejects.toThrow('Không tìm thấy hội thoại.')
    expect(
      db
        .prepare('SELECT COUNT(*) AS count FROM messages WHERE tenant_id=? AND conversation_id=?')
        .get(actor.tenantId, 'conversation-home').count,
    ).toBe(0)

    expect(business.inbox(actor).conversations).toHaveLength(3)
    expect(business.operations(actor).products).toHaveLength(2)

    const unscopedUserId = randomUUID()
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      unscopedUserId,
      actor.tenantId,
      'Unscoped Staff',
      'staff',
    )
    const unscopedActor = { tenantId: actor.tenantId, userId: unscopedUserId, role: 'staff' }
    expect(business.inbox(unscopedActor).conversations).toEqual([])
    expect(business.operations(unscopedActor).products).toEqual([])
    expect(business.operations(unscopedActor).orders).toEqual([])

    const teamSnapshot = business.teamOperations(managerActor)
    expect(teamSnapshot.inbox.conversations.map((conversation) => conversation.id).sort()).toEqual([
      'conversation-custom-category',
    ])
    expect(teamSnapshot.inbox.customers.map((customer) => customer.id)).toEqual([
      allowedCustomer.id,
    ])
    expect(teamSnapshot.inbox.agents.map((agent) => agent.id)).not.toContain(unscopedUserId)
    expect(teamSnapshot.inbox.connections).toBeUndefined()
    expect(teamSnapshot.operations.products.map((product) => product.id)).toEqual([allowedSkuId])
    expect(teamSnapshot.operations.orders.map((order) => order.id).sort()).toEqual(
      [allowedOrder.id, scopedOrder.id].sort(),
    )
    expect(
      teamSnapshot.operations.orders.find((order) => order.id === scopedOrder.id),
    ).not.toHaveProperty('conversationId')
    expect(() => business.teamOperations(actor)).toThrow('Chỉ Leader')
  })

  it('scopes Inbox snapshots and mutations by assigned product names and SKUs', async () => {
    const { db, actor, business, skuId } = fixture()
    db.prepare('UPDATE inventory_skus SET sku=?,name=?,category=? WHERE tenant_id=? AND id=?').run(
      'RICE-001',
      'Gạo hữu cơ sạch',
      'Thực phẩm',
      actor.tenantId,
      skuId,
    )
    const customer = business.createCustomer(actor, {
      name: 'Food Customer',
      phone: '',
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })

    const now = new Date().toISOString()
    const insertConversation = (id, subject) =>
      db
        .prepare(
          `INSERT INTO conversations(
          id,tenant_id,customer_id,channel,subject,last_message_at,due_at,created_at,updated_at
        ) VALUES(?,?,?,'livechat',?,?,?,?,?)`,
        )
        .run(id, actor.tenantId, customer.id, subject, now, now, now, now)
    insertConversation('conversation-by-sku', 'Please help with RICE-001')
    insertConversation('conversation-by-name', 'Need help with Gạo hữu cơ sạch')
    insertConversation('conversation-out-of-scope', 'General account support')

    const scopedUserId = randomUUID()
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      scopedUserId,
      actor.tenantId,
      'Food Staff',
      'staff',
    )
    db.prepare(
      'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
    ).run(randomUUID(), actor.tenantId, scopedUserId, 'Thực phẩm', actor.userId, now)
    const scopedActor = { tenantId: actor.tenantId, userId: scopedUserId, role: 'staff' }

    expect(
      business.inbox(scopedActor).conversations.map((conversation) => conversation.id),
    ).toEqual(['conversation-by-name', 'conversation-by-sku'])
    expect(
      business.updateConversation(scopedActor, 'conversation-by-sku', { priority: 'high' }),
    ).toMatchObject({ id: 'conversation-by-sku', priority: 'high' })
    await expect(
      business.sendMessage(scopedActor, 'conversation-by-name', {
        type: 'note',
        text: 'Product-related internal note.',
      }),
    ).resolves.toMatchObject({ id: 'conversation-by-name' })
    expect(() =>
      business.updateConversation(scopedActor, 'conversation-out-of-scope', {
        priority: 'high',
      }),
    ).toThrow('Không tìm thấy hội thoại.')
  })

  it('limits TikTok conversations to explicitly assigned Shop accounts', () => {
    const { db, actor, business } = fixture()
    const timestamp = new Date().toISOString()
    const customer = business.createCustomer(actor, {
      name: 'TikTok Customer',
      phone: '+84 901 234 567',
      email: '',
      company: '',
      membership: 'Standard',
      location: 'Hanoi',
    })
    const memberId = randomUUID()
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      memberId,
      actor.tenantId,
      'TikTok Member',
      'staff',
    )
    for (const shopId of ['shop-assigned', 'shop-unassigned'])
      db.prepare(
        `INSERT INTO tiktokshop_accounts(
          tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at
        ) VALUES(?,?,?,?,?,?,?,?)`,
      ).run(actor.tenantId, shopId, 'cipher', 'nonce', 'tag', shopId, timestamp, timestamp)
    db.prepare(
      `INSERT INTO tiktokshop_user_assignments(
        tenant_id,shop_id,user_id,assigned_by,created_at
      ) VALUES(?,?,?,?,?)`,
    ).run(actor.tenantId, 'shop-assigned', memberId, actor.userId, timestamp)
    const insertConversation = (id, shopId) =>
      db
        .prepare(
          `INSERT INTO conversations(
            id,tenant_id,customer_id,channel,shop_id,assignee_id,subject,
            last_message_at,due_at,created_at,updated_at
          ) VALUES(?,?,?,'tiktok',?,?,?,?,?,?,?)`,
        )
        .run(
          id,
          actor.tenantId,
          customer.id,
          shopId,
          memberId,
          id,
          timestamp,
          timestamp,
          timestamp,
          timestamp,
        )
    insertConversation('conversation-assigned-shop', 'shop-assigned')
    insertConversation('conversation-other-shop', 'shop-unassigned')
    const member = { tenantId: actor.tenantId, userId: memberId, role: 'staff' }

    expect(business.inbox(member).conversations.map((conversation) => conversation.shopId)).toEqual(
      ['shop-assigned'],
    )
    expect(() =>
      business.updateConversation(member, 'conversation-other-shop', { status: 'pending' }),
    ).toThrow('Không tìm thấy hội thoại.')
  })

  it('scopes Shop products and orders to assigned Shops and their tagged categories', () => {
    const { db, actor, business, skuId, warehouseId } = fixture()
    const timestamp = new Date().toISOString()
    const memberId = randomUUID()
    const otherSkuId = randomUUID()
    const member = { tenantId: actor.tenantId, userId: memberId, role: 'staff' }
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      memberId,
      actor.tenantId,
      'Shop Member',
      'staff',
    )
    db.prepare('UPDATE inventory_skus SET category=? WHERE tenant_id=? AND id=?').run(
      'Mỹ phẩm',
      actor.tenantId,
      skuId,
    )
    db.prepare(
      `INSERT INTO inventory_skus(
        id,tenant_id,sku,name,category,price,price_known,created_at
      ) VALUES(?,?,?,?,?,?,1,?)`,
    ).run(
      otherSkuId,
      actor.tenantId,
      'SHOP-2-SKU',
      'Other Shop Serum',
      'Mỹ phẩm',
      120000,
      timestamp,
    )

    for (const shopId of ['shop-one', 'shop-two']) {
      db.prepare(
        `INSERT INTO tiktokshop_accounts(
          tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at
        ) VALUES(?,?,?,?,?,?,?,?)`,
      ).run(actor.tenantId, shopId, 'cipher', 'nonce', 'tag', shopId, timestamp, timestamp)
      db.prepare(
        `INSERT INTO tiktokshop_shop_registry(
          tenant_id,shop_id,shop_name,first_connected_at,last_connected_at
        ) VALUES(?,?,?,?,?)`,
      ).run(actor.tenantId, shopId, shopId, timestamp, timestamp)
      db.prepare(
        `INSERT INTO tiktokshop_account_categories(
          tenant_id,shop_id,category,assigned_by,created_at
        ) VALUES(?,?,?,?,?)`,
      ).run(actor.tenantId, shopId, 'Mỹ phẩm', actor.userId, timestamp)
    }
    db.prepare(
      `INSERT INTO tiktokshop_user_assignments(
        tenant_id,shop_id,user_id,assigned_by,created_at
      ) VALUES(?,?,?,?,?)`,
    ).run(actor.tenantId, 'shop-one', memberId, actor.userId, timestamp)
    for (const [shopId, productId] of [
      ['shop-one', skuId],
      ['shop-two', otherSkuId],
    ])
      db.prepare(
        `INSERT INTO tiktokshop_product_assignments(
          tenant_id,shop_id,sku_id,assigned_by,created_at
        ) VALUES(?,?,?,?,?)`,
      ).run(actor.tenantId, shopId, productId, actor.userId, timestamp)

    const customer = business.createCustomer(actor, {
      name: 'TikTok Shop Customer',
      phone: '+84 901 234 567',
      email: '',
      company: '',
      membership: 'Standard',
      location: 'Hanoi',
    })
    db.prepare(
      `INSERT INTO conversations(
        id,tenant_id,customer_id,channel,shop_id,assignee_id,subject,
        last_message_at,due_at,created_at,updated_at
      ) VALUES(?,?,?,'tiktok',?,?,?, ?,?,?,?)`,
    ).run(
      'shop-one-conversation',
      actor.tenantId,
      customer.id,
      'shop-one',
      memberId,
      'Shop product question',
      timestamp,
      timestamp,
      timestamp,
      timestamp,
    )
    expect(business.operations(member).products.map((product) => product.id)).toEqual([skuId])
    const createShopOrder = (orderActor, sourceShopId, productId, conversationId = undefined) =>
      business.createOrder(orderActor, {
        customerId: customer.id,
        warehouseId,
        sourceShopId,
        conversationId,
        items: [{ productId, quantity: 1 }],
        discount: 0,
        shippingFee: 0,
        paymentMethod: 'cod',
        shippingAddress: '1 Hanoi Street',
        recipientName: customer.name,
        recipientPhone: customer.phone,
        note: '',
      })
    const memberOrder = createShopOrder(member, undefined, skuId, 'shop-one-conversation').orders[0]
    const otherOrder = createShopOrder(actor, 'shop-two', otherSkuId).orders[0]

    expect(memberOrder).toMatchObject({ sourceShopId: 'shop-one' })
    expect(business.operations(member).orders.map((order) => order.id)).toEqual([memberOrder.id])
    expect(() =>
      business.changeOrderStatus(member, otherOrder.id, { status: 'confirmed' }),
    ).toThrow('Không tìm thấy đơn hàng.')
    expect(() => createShopOrder(member, 'shop-two', otherSkuId)).toThrow(
      'Đơn hàng không thuộc Shop được giao.',
    )
  })

  it('uses the same assignment scope for inventory orders, operations orders, and payment updates', () => {
    const { db, actor, business, inventory, skuId, warehouseId } = fixture()
    const timestamp = new Date().toISOString()
    const staffAId = randomUUID()
    const staffBId = randomUUID()
    const staffA = { tenantId: actor.tenantId, userId: staffAId, role: 'staff' }
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      staffAId,
      actor.tenantId,
      'Staff A',
      'staff',
    )
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      staffBId,
      actor.tenantId,
      'Staff B',
      'staff',
    )
    const otherSkuId = inventory.command(
      actor,
      'sku.create',
      { sku: 'SKU-HOME', name: 'Home item', price: 250000, reorderPoint: 0 },
      randomUUID(),
    ).result.id
    db.prepare('UPDATE inventory_skus SET category=? WHERE tenant_id=? AND id=?').run(
      'Điện tử',
      actor.tenantId,
      skuId,
    )
    db.prepare('UPDATE inventory_skus SET category=? WHERE tenant_id=? AND id=?').run(
      'Đồ gia dụng',
      actor.tenantId,
      otherSkuId,
    )
    db.prepare(
      'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
    ).run(randomUUID(), actor.tenantId, staffAId, 'Điện tử', actor.userId, timestamp)

    const createCustomer = (name, ownerId) => {
      const customer = business.createCustomer(actor, {
        name,
        phone: '',
        email: '',
        company: '',
        membership: 'Standard',
        location: '',
      })
      db.prepare('UPDATE customer_profiles SET owner_id=? WHERE tenant_id=? AND customer_id=?').run(
        ownerId,
        actor.tenantId,
        customer.id,
      )
      return customer
    }
    const assignedCustomer = createCustomer('Customer A', staffAId)
    const otherCustomer = createCustomer('Customer B', staffBId)
    const createOrder = (customerId, productId) =>
      business.createOrder(actor, {
        customerId,
        warehouseId,
        items: [{ productId, quantity: 1 }],
        discount: 0,
        shippingFee: 0,
        paymentMethod: 'cod',
        shippingAddress: '1 Hanoi Street',
        recipientName: 'Customer',
        recipientPhone: '0903456789',
        note: '',
      }).orders[0]
    const assignedOrder = createOrder(assignedCustomer.id, skuId)
    const otherOrder = createOrder(otherCustomer.id, otherSkuId)
    db.prepare(
      'UPDATE sales_order_contexts SET fulfillment_status=? WHERE tenant_id=? AND sales_order_id=?',
    ).run('confirmed', actor.tenantId, assignedOrder.id)
    db.prepare(
      'UPDATE sales_order_contexts SET fulfillment_status=? WHERE tenant_id=? AND sales_order_id=?',
    ).run('confirmed', actor.tenantId, otherOrder.id)

    expect(business.operations(staffA).orders.map((order) => order.id)).toEqual([assignedOrder.id])
    expect(inventory.snapshot(staffA).salesOrders.map((order) => order.id)).toEqual([
      assignedOrder.id,
    ])
    business.changePaymentStatus(staffA, assignedOrder.id, { status: 'paid' })
    expect(() => business.changePaymentStatus(staffA, otherOrder.id, { status: 'paid' })).toThrow(
      'Không tìm thấy đơn hàng.',
    )
    expect(
      db
        .prepare(
          'SELECT payment_status FROM sales_order_contexts WHERE tenant_id=? AND sales_order_id=?',
        )
        .get(actor.tenantId, otherOrder.id).payment_status,
    ).toBe('unpaid')
  })

  it('restricts CRM profile edits and owner assignment to the current data scope', () => {
    const { db, actor, business } = fixture()
    const managerId = randomUUID()
    const staffAId = randomUUID()
    const staffBId = randomUUID()
    for (const [userId, name, role] of [
      [managerId, 'Team Manager', 'manager'],
      [staffAId, 'Staff A', 'staff'],
      [staffBId, 'Staff B', 'staff'],
    ]) {
      db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
        userId,
        actor.tenantId,
        name,
        role,
      )
    }
    const timestamp = new Date().toISOString()
    for (const userId of [staffAId, staffBId])
      db.prepare(
        'INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
      ).run(randomUUID(), actor.tenantId, userId, managerId, actor.userId, timestamp)
    const customer = business.createCustomer(actor, {
      name: 'Assigned Customer',
      phone: '',
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })
    db.prepare('UPDATE customer_profiles SET owner_id=? WHERE tenant_id=? AND customer_id=?').run(
      staffAId,
      actor.tenantId,
      customer.id,
    )
    const staffA = { tenantId: actor.tenantId, userId: staffAId, role: 'staff' }
    const manager = { tenantId: actor.tenantId, userId: managerId, role: 'manager' }

    expect(() =>
      business.updateCustomerProfile(staffA, customer.id, { ownerId: staffBId }),
    ).toThrow('ngoài phạm vi')
    expect(
      db
        .prepare('SELECT owner_id FROM customer_profiles WHERE tenant_id=? AND customer_id=?')
        .get(actor.tenantId, customer.id).owner_id,
    ).toBe(staffAId)

    business.updateCustomerProfile(manager, customer.id, { ownerId: staffBId })
    expect(
      db
        .prepare('SELECT owner_id FROM customer_profiles WHERE tenant_id=? AND customer_id=?')
        .get(actor.tenantId, customer.id).owner_id,
    ).toBe(staffBId)
    expect(() => business.updateCustomerProfile(staffA, customer.id, { status: 'active' })).toThrow(
      'ngoài phạm vi',
    )
  })

  it('rejects edits to tickets outside the assigned scope without changing their status', () => {
    const { db, actor, business } = fixture()
    const staffAId = randomUUID()
    const staffBId = randomUUID()
    for (const [userId, name] of [
      [staffAId, 'Staff A'],
      [staffBId, 'Staff B'],
    ])
      db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
        userId,
        actor.tenantId,
        name,
        'staff',
      )
    const customer = business.createCustomer(actor, {
      name: 'No Conversation Customer',
      phone: '',
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })
    const ticketId = business.createTicket(actor, {
      customerId: customer.id,
      orderId: null,
      conversationId: null,
      subject: 'Delivery question',
      description: 'The customer needs a delivery update.',
      category: 'delivery',
      priority: 'normal',
      assigneeId: staffBId,
    }).tickets[0].id
    const staffA = { tenantId: actor.tenantId, userId: staffAId, role: 'staff' }
    const staffB = { tenantId: actor.tenantId, userId: staffBId, role: 'staff' }

    expect(() => business.updateTicket(staffA, ticketId, { status: 'in_progress' })).toThrow(
      'Không tìm thấy yêu cầu chăm sóc.',
    )
    expect(
      db
        .prepare('SELECT status FROM tickets WHERE tenant_id=? AND id=?')
        .get(actor.tenantId, ticketId).status,
    ).toBe('open')
    expect(
      business.updateTicket(staffB, ticketId, { status: 'in_progress' }).tickets[0].status,
    ).toBe('in_progress')
  })

  it('includes a minimal customer summary for an assigned ticket without a conversation', () => {
    const { db, actor, business } = fixture()
    const staffId = randomUUID()
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      staffId,
      actor.tenantId,
      'Assigned Staff',
      'staff',
    )
    const customer = business.createCustomer(actor, {
      name: 'Ticket Customer',
      phone: '0903456789',
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })
    business.createTicket(actor, {
      customerId: customer.id,
      orderId: null,
      conversationId: null,
      subject: 'Delivery question',
      description: 'The customer needs a delivery update.',
      category: 'delivery',
      priority: 'normal',
      assigneeId: staffId,
    })

    const snapshot = business.operations({
      tenantId: actor.tenantId,
      userId: staffId,
      role: 'staff',
    })
    expect(snapshot.tickets[0]).toMatchObject({
      customerId: customer.id,
      customer: { id: customer.id, name: 'Ticket Customer', phone: '0903456789' },
    })
    expect(snapshot.customerProfiles).toEqual([])
  })
})
