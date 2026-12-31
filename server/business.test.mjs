// @vitest-environment node
import { createHash, randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { createBusiness } from './modules/business/service.mjs'
import { openDatabase } from './database.mjs'
import { createInventory } from './modules/inventory/service.mjs'

const fixtures = []
async function fixture() {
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
  const command = async (action, input) =>
    (await inventory.command(actor, action, input, randomUUID())).result
  const warehouseId = (await command('warehouse.create', { code: 'MAIN', name: 'Main warehouse' }))
    .id
  const skuId = (
    await command('sku.create', {
      sku: 'SKU-REAL',
      name: 'Real item',
      price: 918000,
      reorderPoint: 0,
    })
  ).id
  const receipt = await command('document.create', {
    type: 'receipt',
    warehouseId,
    lines: [{ skuId, quantity: 5, unitCost: 500000 }],
  })

  await command('document.approve', { id: receipt.id })
  await command('document.post', { id: receipt.id })
  const business = createBusiness(db, { inventory })
  return { db, actor, inventory, business, warehouseId, skuId }
}

afterEach(() => {
  while (fixtures.length) fixtures.pop().close()
})

describe('SQLite business data', () => {
  it('imports TikTok Shop Customer Service messages idempotently and scopes replies to assigned Shops', async () => {
    const { db, actor, business } = await fixture()
    const timestamp = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    db.prepare(
      `INSERT INTO tiktokshop_accounts(
        tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at
      ) VALUES(?,?,'cipher','nonce','tag',?,?,?)`,
    ).run(actor.tenantId, 'shop-1', 'Connected Shop', timestamp, timestamp)

    const imported = await business.importTikTokShopMessages(actor, 'shop-1', [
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
    const customer = (await business.inbox(actor)).customers.find((item) => item.name === 'Mai Anh')
    expect(customer).toMatchObject({
      firstInboundAt: timestamp,
      tenure: 'existing',
      potentialStatus: 'unrated',
    })
    expect(
      await business.updateCustomerPotential(actor, customer.id, { potentialStatus: 'potential' }),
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
      await business.importTikTokShopMessages(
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
      await business.importTikTokShopMessages(actor, 'shop-1', [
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
    expect(await business.getTikTokShopReplyTarget(assignedMember, conversation.id)).toEqual({
      shopId: 'shop-1',
      remoteConversationId: 'remote-conversation-1',
    })
    await expect(
      business.getTikTokShopReplyTarget(unassignedMember, conversation.id),
    ).rejects.toThrow('Không tìm thấy hội thoại.')
    await business.claimTikTokShopConversation(assignedMember, conversation.id)
    expect(
      await business.recordTikTokShopReply(assignedMember, conversation.id, {
        text: 'Mình hỗ trợ bạn nhé',
        messageId: 'remote-reply-1',
        sentAt: timestamp,
      }),
    ).toMatchObject({ id: conversation.id })
  })

  it('stores the tenant-specific customer classification window and audits the change', async () => {
    const { db, actor, business } = await fixture()

    expect(await business.updateNewCustomerWindowDays(actor, { newCustomerWindowDays: 7 })).toEqual(
      { newCustomerWindowDays: 7 },
    )
    expect((await business.inbox(actor)).newCustomerWindowDays).toBe(7)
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
    await expect(
      business.updateNewCustomerWindowDays(actor, { newCustomerWindowDays: 366 }),
    ).rejects.toThrow('số nguyên')
    const adminId = randomUUID()
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      adminId,
      actor.tenantId,
      'Test Admin',
      'admin',
    )
    expect(
      await business.updateNewCustomerWindowDays(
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
    await expect(
      business.updateNewCustomerWindowDays(
        { tenantId: actor.tenantId, userId: managerId, role: 'manager' },
        { newCustomerWindowDays: 9 },
      ),
    ).rejects.toThrow('Chỉ F0')
  })

  it('creates a canonical customer and stock-backed order atomically', async () => {
    const { db, actor, inventory, business, warehouseId, skuId } = await fixture()
    const customer = await business.createCustomer(actor, {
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

    const created = await business.createOrder(actor, input)
    expect(created.orders).toHaveLength(1)
    expect(created.orders[0]).toMatchObject({
      customerId: customer.id,
      status: 'draft',
      subtotal: 1836000,
      total: 1856000,
      items: [{ productId: skuId, unitPrice: 918000, quantity: 2 }],
    })
    expect(created.products.find((product) => product.id === skuId)?.stock).toBe(5)

    const confirmed = await business.changeOrderStatus(actor, created.orders[0].id, {
      status: 'confirmed',
    })
    expect(confirmed.orders[0].status).toBe('confirmed')
    expect(
      (await inventory.snapshot(actor)).balances.find((balance) => balance.skuId === skuId)
        ?.reserved,
    ).toBe(2)
    expect(
      db.prepare('SELECT COUNT(*) AS count FROM audit_events WHERE tenant_id=?').get(actor.tenantId)
        .count,
    ).toBeGreaterThan(0)
  })

  it('persists internal notes and ticket comments while rejecting unsent live replies', async () => {
    const { db, actor, business } = await fixture()
    const customer = await business.createCustomer(actor, {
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

    await business.updateConversation(actor, 'conversation-one', {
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

    const snapshot = await business.createTicket(actor, {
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
    const commented = await business.addTicketComment(actor, ticketId, {
      text: 'Checking carrier details.',
    })
    expect(commented.tickets[0].comments).toHaveLength(1)
  })

  it('keeps unconfirmed Messenger sends pending and marks explicit rejections failed', async () => {
    const { db, actor, business } = await fixture()
    const customer = await business.createCustomer(actor, {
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
    let sendStarted
    const started = new Promise((resolve) => (sendStarted = resolve))
    const sending = business.sendMessage(
      actor,
      'messenger-conversation',
      { type: 'outgoing', text: 'Hello' },
      'human',
      {
        sendMessage: () => {
          sendStarted()
          return new Promise((resolve) => (confirmSend = resolve))
        },
      },
    )
    await started
    expect(
      (await business.inbox(actor)).conversations.find(
        (conversation) => conversation.id === 'messenger-conversation',
      ).messages[0],
    ).toMatchObject({ text: 'Hello', deliveryStatus: 'pending' })

    confirmSend({ messageId: 'facebook-message-1', sentAt: timestamp })
    await sending
    let messages = (await business.inbox(actor)).conversations.find(
      (conversation) => conversation.id === 'messenger-conversation',
    ).messages
    expect(messages[0]).toMatchObject({ text: 'Hello', deliveryStatus: 'sent' })

    await expect(
      business.sendMessage(
        actor,
        'messenger-conversation',
        { type: 'outgoing', text: 'Try again' },
        'human',
        { sendMessage: async () => Promise.reject(new Error('provider unavailable')) },
      ),
    ).rejects.toMatchObject({ status: 409, code: 'MESSAGE_DELIVERY_UNCERTAIN' })
    await expect(
      business.sendMessage(
        actor,
        'messenger-conversation',
        { type: 'outgoing', text: 'Denied' },
        'human',
        {
          sendMessage: async () => {
            throw Object.assign(new Error('provider rejected'), { code: 'FACEBOOK_API_FAILED' })
          },
        },
      ),
    ).rejects.toThrow('provider rejected')
    messages = (await business.inbox(actor)).conversations.find(
      (conversation) => conversation.id === 'messenger-conversation',
    ).messages
    expect(messages).toHaveLength(3)
    expect(messages).toContainEqual(
      expect.objectContaining({ text: 'Try again', deliveryStatus: 'pending' }),
    )
    expect(messages).toContainEqual(
      expect.objectContaining({ text: 'Denied', deliveryStatus: 'failed' }),
    )
  })

  it('requires explicit manual logistics and records shipment progress without marking payment paid', async () => {
    const { actor, business, warehouseId, skuId } = await fixture()
    const customer = await business.createCustomer(actor, {
      name: 'Customer Three',
      phone: '0903456789',
      email: '',
      company: '',
      membership: 'Standard',
      location: 'Hanoi',
    })
    const orderId = (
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
      })
    ).orders[0].id
    await business.changeOrderStatus(actor, orderId, { status: 'confirmed' })
    await business.changeOrderStatus(actor, orderId, { status: 'packing' })

    await expect(
      business.createShipment(actor, { orderId, carrierId: 'demo-express' }),
    ).rejects.toThrow(/Chưa cấu hình hãng vận chuyển thật/)
    const created = await business.createShipment(actor, { orderId, carrierId: 'manual' })
    const shipment = created.shipments[0]
    expect(shipment).toMatchObject({ carrierId: 'manual', status: 'ready' })

    const moving = await business.advanceShipment(actor, shipment.id, {
      status: 'in_transit',
      description: 'Handed to carrier by warehouse staff.',
    })
    expect(moving.orders[0].status).toBe('shipped')
    expect(moving.orders[0].paymentStatus).toBe('unpaid')
    expect(moving.shipments[0].events).toHaveLength(2)
  })

  it('snapshots customer warranty months on sale and starts coverage on a recorded delivery date', async () => {
    const { db, actor, business, inventory, warehouseId, skuId } = await fixture()
    const actualDeliveredAt = new Date(Date.now() - 86400000).toISOString()
    const supplierWarrantyEndsAt = new Date(Date.now() + 2 * 365 * 86400000).toISOString()
    db.prepare(
      'UPDATE stock_lots SET supplier_warranty_ends_at=? WHERE tenant_id=? AND sku_id=?',
    ).run(supplierWarrantyEndsAt, actor.tenantId, skuId)
    await inventory.command(actor, 'sku.update', { id: skuId, warrantyMonths: 12 }, randomUUID())
    const customer = await business.createCustomer(actor, {
      name: 'Warranty Customer',
      phone: '0903456788',
      email: '',
      company: '',
      membership: 'Standard',
      location: 'Hanoi',
    })
    const orderId = (
      await business.createOrder(actor, {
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
      })
    ).orders[0].id
    await inventory.command(actor, 'sku.update', { id: skuId, warrantyMonths: 6 }, randomUUID())
    const line = db
      .prepare(
        'SELECT id,customer_warranty_months FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?',
      )
      .get(actor.tenantId, orderId)
    expect(line.customer_warranty_months).toBe(18)

    await business.changeOrderStatus(actor, orderId, { status: 'confirmed' })
    await business.changeOrderStatus(actor, orderId, { status: 'packing' })
    const shipment = (await business.createShipment(actor, { orderId, carrierId: 'manual' }))
      .shipments[0]
    await business.advanceShipment(actor, shipment.id, { status: 'in_transit' })
    await expect(
      business.advanceShipment(actor, shipment.id, {
        status: 'delivered',
        actualDeliveredAt: '2999-01-15',
      }),
    ).rejects.toThrow(/không ở tương lai/)
    await business.advanceShipment(actor, shipment.id, {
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
    const warrantyId = (
      await inventory.command(
        actor,
        'warranty.create',
        {
          salesOrderLineId: line.id,
          quantity: 1,
          customerName: customer.name,
          issue: 'Thiết bị không hoạt động',
        },
        randomUUID(),
      )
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

    const pendingOrderId = (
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
      })
    ).orders[0].id
    await business.changeOrderStatus(actor, pendingOrderId, { status: 'confirmed' })
    await business.changeOrderStatus(actor, pendingOrderId, { status: 'packing' })
    const pendingShipment = (
      await business.createShipment(actor, {
        orderId: pendingOrderId,
        carrierId: 'manual',
      })
    ).shipments[0]
    await business.advanceShipment(actor, pendingShipment.id, { status: 'in_transit' })
    await business.advanceShipment(actor, pendingShipment.id, { status: 'delivered' })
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
    const pendingWarrantyId = (
      await inventory.command(
        actor,
        'warranty.create',
        {
          salesOrderLineId: pendingLine.id,
          customerName: customer.name,
          issue: 'Công tắc chập chờn',
        },
        randomUUID(),
      )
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

  it('keeps customer data tenant-scoped and rejects duplicate normalized phone numbers', async () => {
    const { actor, business } = await fixture()
    await business.createCustomer(actor, {
      name: 'First Customer',
      phone: '+84 903 456 789',
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })
    await expect(
      business.createCustomer(actor, {
        name: 'Duplicate Customer',
        phone: '0903456789',
        email: '',
        company: '',
        membership: 'Standard',
        location: '',
      }),
    ).rejects.toThrow(/số điện thoại này đã tồn tại/)
    await expect(
      business.updateCustomer(actor, 'not-this-tenant', { name: 'Other' }),
    ).rejects.toThrow(/Không tìm thấy khách hàng/)
  })

  it('limits non-admin inbox and operations snapshots to assigned product categories', async () => {
    const { db, actor, business, inventory, warehouseId, skuId } = await fixture()
    const allowedSkuId = skuId
    const otherSkuId = (
      await inventory.command(
        actor,
        'sku.create',
        { sku: 'SKU-HOME', name: 'Home item', price: 250000, reorderPoint: 0 },
        randomUUID(),
      )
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

    const allowedCustomer = await business.createCustomer(actor, {
      name: 'Electronics Customer',
      phone: '',
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })
    const otherCustomer = await business.createCustomer(actor, {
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

    const makeOrder = async (customerId, items) =>
      (
        await business.createOrder(actor, {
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
      ).orders.at(-1)
    const allowedOrder = await makeOrder(allowedCustomer.id, [
      { productId: allowedSkuId, quantity: 1 },
    ])
    await makeOrder(otherCustomer.id, [{ productId: otherSkuId, quantity: 1 }])
    await makeOrder(allowedCustomer.id, [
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
    await expect(
      business.updateCustomerPotential(scopedActor, otherCustomer.id, {
        potentialStatus: 'potential',
      }),
    ).rejects.toThrow('ngoài phạm vi')
    expect(
      await business.updateCustomerPotential(scopedActor, allowedCustomer.id, {
        potentialStatus: 'non_potential',
      }),
    ).toMatchObject({
      potentialStatus: 'non_potential',
      potentialUpdatedBy: scopedUserId,
    })

    expect(
      (await business.inbox(scopedActor)).conversations.map((conversation) => conversation.id),
    ).toEqual(['conversation-custom-category', 'conversation-electronics'])
    const scopedSnapshot = await business.operations(scopedActor)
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
      (await business.inbox(managerActor)).conversations.map((conversation) => conversation.id),
    ).toEqual(['conversation-custom-category', 'conversation-electronics'])
    expect(
      (
        await business.updateConversation(managerActor, 'conversation-electronics', {
          tags: ['Ngắt chuỗi'],
        })
      ).tags,
    ).toEqual(['Ngắt chuỗi'])
    await expect(
      business.updateConversation(managerActor, 'conversation-electronics', { status: 'pending' }),
    ).rejects.toThrow('Bạn không có quyền')
    await expect(
      business.sendMessage(managerActor, 'conversation-electronics', {
        type: 'outgoing',
        text: 'I should not be able to send this.',
      }),
    ).rejects.toThrow('Chưa có adapter gửi tin thật')
    expect((await business.operations(managerActor)).products.map((product) => product.id)).toEqual(
      [allowedSkuId],
    )
    expect((await business.operations(managerActor)).orders.map((order) => order.id)).toEqual([
      allowedOrder.id,
    ])

    const scopedOrder = (
      await business.createOrder(scopedActor, {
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
    ).orders.find((order) => order.id !== allowedOrder.id)
    expect(scopedOrder).toBeDefined()
    const updatedConversation = await business.sendMessage(
      scopedActor,
      'conversation-electronics',
      { type: 'note', text: 'Customer also asked about serum.' },
    )
    expect(updatedConversation.id).toBe('conversation-electronics')
    await expect(
      business.updateConversation(scopedActor, 'conversation-home', { status: 'pending' }),
    ).rejects.toThrow('Không tìm thấy hội thoại.')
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

    expect((await business.inbox(actor)).conversations).toHaveLength(3)
    expect((await business.operations(actor)).products).toHaveLength(2)

    const unscopedUserId = randomUUID()
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      unscopedUserId,
      actor.tenantId,
      'Unscoped Staff',
      'staff',
    )
    const unscopedActor = { tenantId: actor.tenantId, userId: unscopedUserId, role: 'staff' }
    expect((await business.inbox(unscopedActor)).conversations).toEqual([])
    expect((await business.operations(unscopedActor)).products).toEqual([])
    expect((await business.operations(unscopedActor)).orders).toEqual([])

    const teamSnapshot = await business.teamOperations(managerActor)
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
    await expect(business.teamOperations(actor)).rejects.toThrow('Chỉ Leader')
  })

  it('scopes Inbox snapshots and mutations by assigned product names and SKUs', async () => {
    const { db, actor, business, skuId } = await fixture()
    db.prepare('UPDATE inventory_skus SET sku=?,name=?,category=? WHERE tenant_id=? AND id=?').run(
      'RICE-001',
      'Gạo hữu cơ sạch',
      'Thực phẩm',
      actor.tenantId,
      skuId,
    )
    const customer = await business.createCustomer(actor, {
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
      (await business.inbox(scopedActor)).conversations.map((conversation) => conversation.id),
    ).toEqual(['conversation-by-name', 'conversation-by-sku'])
    expect(
      await business.updateConversation(scopedActor, 'conversation-by-sku', { priority: 'high' }),
    ).toMatchObject({ id: 'conversation-by-sku', priority: 'high' })
    await expect(
      business.sendMessage(scopedActor, 'conversation-by-name', {
        type: 'note',
        text: 'Product-related internal note.',
      }),
    ).resolves.toMatchObject({ id: 'conversation-by-name' })
    await expect(
      business.updateConversation(scopedActor, 'conversation-out-of-scope', {
        priority: 'high',
      }),
    ).rejects.toThrow('Không tìm thấy hội thoại.')
  })

  it('limits TikTok conversations to explicitly assigned Shop accounts', async () => {
    const { db, actor, business } = await fixture()
    const timestamp = new Date().toISOString()
    const customer = await business.createCustomer(actor, {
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

    expect(
      (await business.inbox(member)).conversations.map((conversation) => conversation.shopId),
    ).toEqual(['shop-assigned'])
    await expect(
      business.updateConversation(member, 'conversation-other-shop', { status: 'pending' }),
    ).rejects.toThrow('Không tìm thấy hội thoại.')
  })

  it('scopes Shop products and orders to assigned Shops and their tagged categories', async () => {
    const { db, actor, business, skuId, warehouseId } = await fixture()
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

    const customer = await business.createCustomer(actor, {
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
    expect((await business.operations(member)).products.map((product) => product.id)).toEqual([
      skuId,
    ])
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
    const memberOrder = (await createShopOrder(member, undefined, skuId, 'shop-one-conversation'))
      .orders[0]
    const otherOrder = (await createShopOrder(actor, 'shop-two', otherSkuId)).orders[0]

    expect(memberOrder).toMatchObject({ sourceShopId: 'shop-one' })
    expect((await business.operations(member)).orders.map((order) => order.id)).toEqual([
      memberOrder.id,
    ])
    await expect(
      business.changeOrderStatus(member, otherOrder.id, { status: 'confirmed' }),
    ).rejects.toThrow('Không tìm thấy đơn hàng.')
    await expect(createShopOrder(member, 'shop-two', otherSkuId)).rejects.toThrow(
      'Đơn hàng không thuộc Shop được giao.',
    )
  })

  it('uses the same assignment scope for inventory orders, operations orders, and payment updates', async () => {
    const { db, actor, business, inventory, skuId, warehouseId } = await fixture()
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
    const otherSkuId = (
      await inventory.command(
        actor,
        'sku.create',
        { sku: 'SKU-HOME', name: 'Home item', price: 250000, reorderPoint: 0 },
        randomUUID(),
      )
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

    const createCustomer = async (name, ownerId) => {
      const customer = await business.createCustomer(actor, {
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
    const assignedCustomer = await createCustomer('Customer A', staffAId)
    const otherCustomer = await createCustomer('Customer B', staffBId)
    const createOrder = async (customerId, productId) =>
      (
        await business.createOrder(actor, {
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
        })
      ).orders[0]
    const assignedOrder = await createOrder(assignedCustomer.id, skuId)
    const otherOrder = await createOrder(otherCustomer.id, otherSkuId)
    db.prepare(
      'UPDATE sales_order_contexts SET fulfillment_status=? WHERE tenant_id=? AND sales_order_id=?',
    ).run('confirmed', actor.tenantId, assignedOrder.id)
    db.prepare(
      'UPDATE sales_order_contexts SET fulfillment_status=? WHERE tenant_id=? AND sales_order_id=?',
    ).run('confirmed', actor.tenantId, otherOrder.id)

    expect((await business.operations(staffA)).orders.map((order) => order.id)).toEqual([
      assignedOrder.id,
    ])
    expect((await inventory.snapshot(staffA)).salesOrders.map((order) => order.id)).toEqual([
      assignedOrder.id,
    ])
    await business.changePaymentStatus(staffA, assignedOrder.id, { status: 'paid' })
    await expect(
      business.changePaymentStatus(staffA, otherOrder.id, { status: 'paid' }),
    ).rejects.toThrow('Không tìm thấy đơn hàng.')
    expect(
      db
        .prepare(
          'SELECT payment_status FROM sales_order_contexts WHERE tenant_id=? AND sales_order_id=?',
        )
        .get(actor.tenantId, otherOrder.id).payment_status,
    ).toBe('unpaid')
  })

  it('restricts CRM profile edits and owner assignment to the current data scope', async () => {
    const { db, actor, business } = await fixture()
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
    const customer = await business.createCustomer(actor, {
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

    await expect(
      business.updateCustomerProfile(staffA, customer.id, { ownerId: staffBId }),
    ).rejects.toThrow('ngoài phạm vi')
    expect(
      db
        .prepare('SELECT owner_id FROM customer_profiles WHERE tenant_id=? AND customer_id=?')
        .get(actor.tenantId, customer.id).owner_id,
    ).toBe(staffAId)

    await business.updateCustomerProfile(manager, customer.id, { ownerId: staffBId })
    expect(
      db
        .prepare('SELECT owner_id FROM customer_profiles WHERE tenant_id=? AND customer_id=?')
        .get(actor.tenantId, customer.id).owner_id,
    ).toBe(staffBId)
    await expect(
      business.updateCustomerProfile(staffA, customer.id, { status: 'active' }),
    ).rejects.toThrow('ngoài phạm vi')
  })

  it('rejects edits to tickets outside the assigned scope without changing their status', async () => {
    const { db, actor, business } = await fixture()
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
    const customer = await business.createCustomer(actor, {
      name: 'No Conversation Customer',
      phone: '',
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })
    const ticketId = (
      await business.createTicket(actor, {
        customerId: customer.id,
        orderId: null,
        conversationId: null,
        subject: 'Delivery question',
        description: 'The customer needs a delivery update.',
        category: 'delivery',
        priority: 'normal',
        assigneeId: staffBId,
      })
    ).tickets[0].id
    const staffA = { tenantId: actor.tenantId, userId: staffAId, role: 'staff' }
    const staffB = { tenantId: actor.tenantId, userId: staffBId, role: 'staff' }

    await expect(
      business.updateTicket(staffA, ticketId, { status: 'in_progress' }),
    ).rejects.toThrow('Không tìm thấy yêu cầu chăm sóc.')
    expect(
      db
        .prepare('SELECT status FROM tickets WHERE tenant_id=? AND id=?')
        .get(actor.tenantId, ticketId).status,
    ).toBe('open')
    expect(
      (await business.updateTicket(staffB, ticketId, { status: 'in_progress' })).tickets[0].status,
    ).toBe('in_progress')
  })

  it('includes a minimal customer summary for an assigned ticket without a conversation', async () => {
    const { db, actor, business } = await fixture()
    const staffId = randomUUID()
    db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
      staffId,
      actor.tenantId,
      'Assigned Staff',
      'staff',
    )
    const customer = await business.createCustomer(actor, {
      name: 'Ticket Customer',
      phone: '0903456789',
      email: '',
      company: '',
      membership: 'Standard',
      location: '',
    })
    await business.createTicket(actor, {
      customerId: customer.id,
      orderId: null,
      conversationId: null,
      subject: 'Delivery question',
      description: 'The customer needs a delivery update.',
      category: 'delivery',
      priority: 'normal',
      assigneeId: staffId,
    })

    const snapshot = await business.operations({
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

  it('allows creating and delivering multiple orders for the same customer, SKU, and conversation', async () => {
    const { db, actor, inventory, business, warehouseId, skuId } = await fixture()
    const customer = await business.createCustomer(actor, {
      name: 'Repeat Buyer',
      phone: '+84 903 111 222',
      email: 'repeat@example.com',
      company: '',
      membership: 'Standard',
      location: '12 Cầu Giấy, Hà Nội',
    })
    const conversationId = randomUUID()
    const now = new Date().toISOString()
    db.prepare(
      `INSERT INTO conversations(
        id,tenant_id,customer_id,channel,status,priority,subject,last_message_at,due_at,
        created_at,updated_at
      ) VALUES(?,?,?,'zalo','open','normal','Mua lại sản phẩm',?,?,?,?)`,
    ).run(conversationId, actor.tenantId, customer.id, now, now, now, now)

    const payload = {
      customerId: customer.id,
      conversationId,
      warehouseId,
      items: [{ productId: skuId, quantity: 1 }],
      discount: 0,
      shippingFee: 0,
      paymentMethod: 'cod',
      shippingAddress: '12 Cầu Giấy, Hà Nội',
      recipientName: customer.name,
      recipientPhone: customer.phone,
      note: '',
    }

    const first = await business.createOrder(actor, payload)
    const firstOrderId = first.orders[0].id
    await business.changeOrderStatus(actor, firstOrderId, { status: 'confirmed' })
    await business.changeOrderStatus(actor, firstOrderId, { status: 'packing' })
    const firstShipment = (
      await business.createShipment(actor, { orderId: firstOrderId, carrierId: 'manual' })
    ).shipments.find((item) => item.orderId === firstOrderId)
    await business.advanceShipment(actor, firstShipment.id, { status: 'in_transit' })
    await business.advanceShipment(actor, firstShipment.id, {
      status: 'delivered',
      actualDeliveredAt: now,
    })

    const second = await business.createOrder(actor, {
      ...payload,
      items: [{ productId: skuId, quantity: 2 }],
    })
    const secondOrderId = second.orders.find((order) => order.id !== firstOrderId).id
    await business.changeOrderStatus(actor, secondOrderId, { status: 'confirmed' })
    await business.changeOrderStatus(actor, secondOrderId, { status: 'packing' })
    const secondShipment = (
      await business.createShipment(actor, { orderId: secondOrderId, carrierId: 'manual' })
    ).shipments.find((item) => item.orderId === secondOrderId)
    await business.advanceShipment(actor, secondShipment.id, { status: 'in_transit' })
    const finalOps = await business.advanceShipment(actor, secondShipment.id, {
      status: 'delivered',
      actualDeliveredAt: now,
    })

    const third = await inventory.command(
      actor,
      'salesOrder.create',
      {
        warehouseId,
        customerReference: `${customer.name} (${customer.id})`,
        reference: `conversation:${conversationId}`,
        lines: [{ skuId, quantity: 1 }],
      },
      randomUUID(),
    )
    expect(finalOps.orders).toHaveLength(2)
    expect(
      finalOps.orders.every(
        (order) => order.conversationId === conversationId && order.status === 'delivered',
      ),
    ).toBe(true)
    expect(
      third.salesOrders.filter((order) => order.reference === `conversation:${conversationId}`),
    ).toHaveLength(3)
  })
})
