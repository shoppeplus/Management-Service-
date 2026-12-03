// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { openDatabase } from './database.mjs'
import { createBusiness } from './modules/business/service.mjs'
import { createInboxAssistant } from './modules/inbox-assistant/service.mjs'
import { createInventory } from './modules/inventory/service.mjs'

const fixtures = []
const now = '2026-03-01T10:00:00.000Z'

function fixture() {
  const db = openDatabase()
  fixtures.push(db)
  const tenantId = randomUUID()
  const ownerId = randomUUID()
  db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
    tenantId,
    'Inbox assistant test',
    now,
  )
  db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(
    ownerId,
    tenantId,
    'Test Owner',
    'owner',
  )
  const owner = { tenantId, userId: ownerId, role: 'owner' }
  const inventory = createInventory(db)
  const command = (actor, action, input) =>
    inventory.command(actor, action, input, randomUUID()).result
  const warehouseId = command(owner, 'warehouse.create', {
    code: 'MAIN',
    name: 'Main warehouse',
  }).id
  const createProduct = (sku, name, category, price) => {
    const skuId = command(owner, 'sku.create', { sku, name, category, price }).id
    const receipt = command(owner, 'document.create', {
      type: 'receipt',
      warehouseId,
      lines: [{ skuId, quantity: 5, unitCost: 100 }],
    })
    command(owner, 'document.approve', { id: receipt.id })
    command(owner, 'document.post', { id: receipt.id })
    return skuId
  }
  const customerId = randomUUID()
  db.prepare(
    `INSERT INTO customers(
      id,tenant_id,name,phone,phone_normalized,email,company,membership,location,created_at,updated_at
    ) VALUES(?,?,?,'','','','',?,'',?,?)`,
  ).run(customerId, tenantId, 'Test Customer', 'Standard', now, now)
  const createConversation = (id, subject, assigneeId = null, channel = 'livechat') =>
    db
      .prepare(
        `INSERT INTO conversations(
        id,tenant_id,customer_id,channel,assignee_id,subject,last_message_at,due_at,created_at,updated_at
      ) VALUES(?,?,?,?,?,?,?, ?,?,?)`,
      )
      .run(id, tenantId, customerId, channel, assigneeId, subject, now, now, now, now)
  const business = createBusiness(db, { inventory })
  const integrations = {
    credentialsFor: vi.fn(() => ({ apiKey: 'saved-test-key', model: 'gemini-test' })),
  }
  const assistant = createInboxAssistant(db, {
    business,
    integrations,
    now: () => new Date(now),
    fetchImpl: vi.fn(),
  })
  db.prepare(
    `INSERT INTO integration_credentials(
      tenant_id,provider,ciphertext,nonce,auth_tag,account_name,created_at,updated_at
    ) VALUES(?,'gemini','encrypted','nonce','tag','Gemini',?,?)`,
  ).run(tenantId, now, now)
  return {
    db,
    tenantId,
    owner,
    inventory,
    command,
    createProduct,
    createConversation,
    business,
    integrations,
    assistant,
  }
}

afterEach(() => {
  while (fixtures.length) fixtures.pop().close()
})

const geminiResponse = (output) => ({
  ok: true,
  json: async () => ({
    candidates: [{ content: { parts: [{ text: JSON.stringify(output) }] } }],
  }),
})

describe('Inbox assistant backend', () => {
  it('uses only tenant-scoped, category-authorized catalog facts for Copilot', async () => {
    const f = fixture()
    const allowedProductId = f.createProduct('SERUM-01', 'Serum dưỡng da', 'Mỹ phẩm', 120000)
    f.createProduct('CUP-01', 'Cốc gốm', 'Đồ gia dụng', 90000)
    f.createConversation('conversation-copilot', 'Khách hỏi giá serum')
    f.db
      .prepare(
        `INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
       VALUES(?,?,?,'incoming','Serum này giá bao nhiêu?',?,?)`,
      )
      .run(randomUUID(), f.tenantId, 'conversation-copilot', now, now)
    await f.assistant.updateSettings(f.owner, {
      mode: 'copilot',
      knowledgeBase: 'Chỉ tư vấn thông tin đã được xác minh.',
    })
    f.assistant.setConversationEnabled(f.owner, 'conversation-copilot', { enabled: true })
    const output = {
      reply: 'Dạ, Serum dưỡng da đang có giá 120.000đ.',
      handoff: false,
      handoffReason: '',
      extraction: {
        phone: null,
        address: null,
        items: [{ productId: allowedProductId, quantity: 1 }],
      },
    }
    const fetchImpl = vi.fn(async () => geminiResponse(output))
    const assistant = createInboxAssistant(f.db, {
      business: f.business,
      integrations: f.integrations,
      fetchImpl,
      now: () => new Date(now),
    })

    const suggestion = await assistant.generateSuggestion(f.owner, 'conversation-copilot')
    const request = JSON.parse(fetchImpl.mock.calls[0][1].body)
    const prompt = JSON.parse(request.contents[0].parts[0].text)
    expect(suggestion).toMatchObject({
      reply: output.reply,
      extraction: output.extraction,
      products: [{ id: allowedProductId, price: 120000, available: 5 }],
    })
    expect(prompt.products.map((product) => product.id)).toEqual([allowedProductId])
    expect(JSON.stringify(suggestion)).not.toContain('saved-test-key')
  })

  it('rejects generated product identifiers outside the authorized catalog', async () => {
    const f = fixture()
    f.createProduct('SERUM-01', 'Serum dưỡng da', 'Mỹ phẩm', 120000)
    f.createConversation('conversation-forged-product', 'Khách hỏi serum')
    f.db
      .prepare(
        `INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
       VALUES(?,?,?,'incoming','Có serum không?',?,?)`,
      )
      .run(randomUUID(), f.tenantId, 'conversation-forged-product', now, now)
    await f.assistant.updateSettings(f.owner, { mode: 'copilot', knowledgeBase: '' })
    f.assistant.setConversationEnabled(f.owner, 'conversation-forged-product', { enabled: true })
    const fetchImpl = vi.fn(async () =>
      geminiResponse({
        reply: 'Dạ em sẽ kiểm tra giúp mình.',
        handoff: false,
        handoffReason: '',
        extraction: {
          phone: null,
          address: null,
          items: [{ productId: randomUUID(), quantity: 1 }],
        },
      }),
    )
    const assistant = createInboxAssistant(f.db, {
      business: f.business,
      integrations: f.integrations,
      fetchImpl,
    })

    await expect(
      assistant.generateSuggestion(f.owner, 'conversation-forged-product'),
    ).rejects.toMatchObject({ code: 'GEMINI_UNGROUNDED_PRODUCT', status: 502 })
  })

  it('rejects availability claims without a matching catalog item', async () => {
    const f = fixture()
    f.createProduct('SERUM-01', 'Serum dưỡng da', 'Mỹ phẩm', 120000)
    f.createConversation('conversation-unknown-stock', 'Khách hỏi serum')
    f.db
      .prepare(
        `INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
       VALUES(?,?,?,'incoming','Còn hàng không?',?,?)`,
      )
      .run(randomUUID(), f.tenantId, 'conversation-unknown-stock', now, now)
    await f.assistant.updateSettings(f.owner, { mode: 'copilot', knowledgeBase: '' })
    f.assistant.setConversationEnabled(f.owner, 'conversation-unknown-stock', { enabled: true })
    const fetchImpl = vi.fn(async () =>
      geminiResponse({
        reply: 'Dạ sản phẩm còn hàng ạ.',
        handoff: false,
        handoffReason: '',
        extraction: { phone: null, address: null, items: [] },
      }),
    )
    const assistant = createInboxAssistant(f.db, {
      business: f.business,
      integrations: f.integrations,
      fetchImpl,
    })

    await expect(
      assistant.generateSuggestion(f.owner, 'conversation-unknown-stock'),
    ).rejects.toMatchObject({ code: 'GEMINI_UNGROUNDED_CLAIM', status: 502 })
  })

  it('uses the Leader team catalog scope without exposing another category', async () => {
    const f = fixture()
    const allowedProductId = f.createProduct('SERUM-01', 'Serum dưỡng da', 'Mỹ phẩm', 120000)
    f.createProduct('CUP-01', 'Cốc gốm', 'Đồ gia dụng', 90000)
    const managerId = randomUUID()
    const memberId = randomUUID()
    f.db
      .prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)')
      .run(managerId, f.tenantId, 'Team Leader', 'manager')
    f.db
      .prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)')
      .run(memberId, f.tenantId, 'Team Member', 'staff')
    f.db
      .prepare(
        `INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at)
       VALUES(?,?,?,?,?,?)`,
      )
      .run(randomUUID(), f.tenantId, memberId, managerId, f.owner.userId, now)
    f.db
      .prepare(
        `INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at)
       VALUES(?,?,?,?,?,?)`,
      )
      .run(randomUUID(), f.tenantId, memberId, 'Mỹ phẩm', f.owner.userId, now)
    f.createConversation('conversation-team-scope', 'Khách hỏi serum', memberId)
    f.db
      .prepare(
        `INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
       VALUES(?,?,?,'incoming','Serum này dùng thế nào?',?,?)`,
      )
      .run(randomUUID(), f.tenantId, 'conversation-team-scope', now, now)
    await f.assistant.updateSettings(f.owner, { mode: 'copilot', knowledgeBase: '' })
    const manager = { tenantId: f.tenantId, userId: managerId, role: 'manager' }
    f.assistant.setConversationEnabled(manager, 'conversation-team-scope', { enabled: true })
    const fetchImpl = vi.fn(async () =>
      geminiResponse({
        reply: 'Dạ, em có thể tư vấn thêm về sản phẩm ạ.',
        handoff: false,
        handoffReason: '',
        extraction: { phone: null, address: null, items: [] },
      }),
    )
    const assistant = createInboxAssistant(f.db, {
      business: f.business,
      integrations: f.integrations,
      fetchImpl,
    })

    const suggestion = await assistant.generateSuggestion(manager, 'conversation-team-scope')
    const request = JSON.parse(fetchImpl.mock.calls[0][1].body)
    const prompt = JSON.parse(request.contents[0].parts[0].text)
    expect(suggestion.products.map((product) => product.id)).toEqual([allowedProductId])
    expect(prompt.products.map((product) => product.id)).toEqual([allowedProductId])
  })

  it('debounces incoming messages and suppresses automatic replies on handover', () => {
    const f = fixture()
    f.createConversation('conversation-debounce', 'Khách hỏi sản phẩm')
    f.db
      .prepare(
        `INSERT INTO ai_inbox_settings(tenant_id,enabled,sla_seconds,updated_at,mode)
       VALUES(?,1,0,?,'auto_reply')`,
      )
      .run(f.tenantId, now)
    f.db
      .prepare(
        `INSERT INTO ai_inbox_conversation_settings(
        tenant_id,conversation_id,enabled,updated_by,updated_at
      ) VALUES(?,?,1,?,?)`,
      )
      .run(f.tenantId, 'conversation-debounce', f.owner.userId, now)
    const insertIncoming = (id, sentAt) =>
      f.db
        .prepare(
          `INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
         VALUES(?,?,?,'incoming','Tôi muốn hỏi thêm',?,?)`,
        )
        .run(id, f.tenantId, 'conversation-debounce', sentAt, sentAt)
    insertIncoming('incoming-one', now)
    insertIncoming('incoming-two', '2026-03-01T10:00:01.000Z')

    expect(
      f.db
        .prepare(
          'SELECT source_message_id,status FROM ai_inbox_jobs WHERE tenant_id=? AND conversation_id=?',
        )
        .all(f.tenantId, 'conversation-debounce'),
    ).toEqual([{ source_message_id: 'incoming-two', status: 'pending' }])

    f.db
      .prepare('UPDATE conversations SET tags_json=? WHERE tenant_id=? AND id=?')
      .run(JSON.stringify(['Ngắt chuỗi']), f.tenantId, 'conversation-debounce')
    expect(
      f.db
        .prepare('SELECT status FROM ai_inbox_jobs WHERE tenant_id=? AND conversation_id=?')
        .get(f.tenantId, 'conversation-debounce'),
    ).toEqual({ status: 'suppressed' })
    expect(
      f.db
        .prepare('SELECT reason FROM ai_inbox_claims WHERE tenant_id=? AND conversation_id=?')
        .get(f.tenantId, 'conversation-debounce'),
    ).toEqual({ reason: 'tag' })
  })

  it('pauses queued replies before sending a manual Telegram message', async () => {
    const f = fixture()
    const connectionId = randomUUID()
    f.db
      .prepare(
        `INSERT INTO channel_connections(id,tenant_id,channel,account_name,status,created_at,updated_at)
     VALUES(?,?, 'telegram','Test bot','connected',?,?)`,
      )
      .run(connectionId, f.tenantId, now, now)
    f.db
      .prepare(
        `INSERT INTO conversations(
      id,tenant_id,customer_id,channel,connection_id,external_id,assignee_id,subject,
      last_message_at,due_at,created_at,updated_at
    ) VALUES(?,?,?,'telegram',?,?,?,'Telegram customer',?,?,?,?)`,
      )
      .run(
        'conversation-human-send',
        f.tenantId,
        f.db.prepare('SELECT id FROM customers WHERE tenant_id=?').get(f.tenantId).id,
        connectionId,
        `${connectionId}:12345`,
        f.owner.userId,
        now,
        now,
        now,
        now,
      )
    f.db
      .prepare(
        `INSERT INTO ai_inbox_settings(tenant_id,enabled,sla_seconds,updated_at,mode)
     VALUES(?,1,0,?,'auto_reply')`,
      )
      .run(f.tenantId, now)
    f.db
      .prepare(
        `INSERT INTO ai_inbox_conversation_settings(
      tenant_id,conversation_id,enabled,updated_by,updated_at
    ) VALUES(?,?,1,?,?)`,
      )
      .run(f.tenantId, 'conversation-human-send', f.owner.userId, now)
    f.db
      .prepare(
        `INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
     VALUES(?,?,?,'incoming','Hello',?,?)`,
      )
      .run('incoming-human-send', f.tenantId, 'conversation-human-send', now, now)
    const telegramFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        ok: true,
        result: { message_id: 91, date: Math.floor(Date.parse(now) / 1000) },
      }),
    }))
    const business = createBusiness(f.db, {
      inventory: f.inventory,
      telegramTokenForActor: () => 'unit-test-token',
      telegramFetch,
    })

    await business.sendMessage(f.owner, 'conversation-human-send', {
      type: 'outgoing',
      text: 'Nhân viên đã tiếp quản.',
    })

    expect(
      f.db
        .prepare('SELECT status FROM ai_inbox_jobs WHERE tenant_id=? AND conversation_id=?')
        .get(f.tenantId, 'conversation-human-send'),
    ).toEqual({ status: 'suppressed' })
    expect(
      f.db
        .prepare(
          'SELECT origin FROM messages WHERE tenant_id=? AND conversation_id=? ORDER BY sent_at DESC,id DESC LIMIT 1',
        )
        .get(f.tenantId, 'conversation-human-send'),
    ).toEqual({ origin: 'human' })
    expect(
      f.db
        .prepare('SELECT reason FROM ai_inbox_claims WHERE tenant_id=? AND conversation_id=?')
        .get(f.tenantId, 'conversation-human-send'),
    ).toEqual({ reason: 'human' })
  })

  it('sends an automatic reply with AI origin only on a connected supported channel', async () => {
    const f = fixture()
    const connectionId = randomUUID()
    const customerId = f.db.prepare('SELECT id FROM customers WHERE tenant_id=?').get(f.tenantId).id
    f.db
      .prepare(
        `INSERT INTO channel_connections(id,tenant_id,channel,account_name,status,created_at,updated_at)
     VALUES(?,?, 'telegram','Test bot','connected',?,?)`,
      )
      .run(connectionId, f.tenantId, now, now)
    f.db
      .prepare(
        `INSERT INTO conversations(
      id,tenant_id,customer_id,channel,connection_id,external_id,subject,
      last_message_at,due_at,created_at,updated_at
    ) VALUES(?,?,?,'telegram',?,?,'Customer question',?,?,?,?)`,
      )
      .run(
        'conversation-auto-reply',
        f.tenantId,
        customerId,
        connectionId,
        `${connectionId}:12345`,
        now,
        now,
        now,
        now,
      )
    await f.assistant.updateSettings(f.owner, { mode: 'auto_reply', knowledgeBase: '' })
    f.assistant.setConversationEnabled(f.owner, 'conversation-auto-reply', { enabled: true })
    f.db
      .prepare(
        `INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
     VALUES(?,?,?,'incoming','Xin chào shop',?,?)`,
      )
      .run('incoming-auto-reply', f.tenantId, 'conversation-auto-reply', now, now)
    const fetchImpl = vi.fn(async () =>
      geminiResponse({
        reply: 'Dạ, shop đã nhận được tin nhắn của mình ạ.',
        handoff: false,
        handoffReason: '',
        extraction: { phone: null, address: null, items: [] },
      }),
    )
    const telegramFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        ok: true,
        result: { message_id: 92, date: Math.floor(Date.parse(now) / 1000) },
      }),
    }))
    const business = createBusiness(f.db, {
      inventory: f.inventory,
      telegramTokenForActor: () => 'unit-test-token',
      telegramFetch,
    })
    const assistant = createInboxAssistant(f.db, {
      business,
      integrations: f.integrations,
      fetchImpl,
      now: () => new Date('2026-03-01T10:00:10.000Z'),
    })

    const result = await assistant.processDueJobs(f.owner)

    expect(result).toMatchObject({ processedCount: 1, sentCount: 1, escalatedCount: 0 })
    expect(
      f.db
        .prepare(
          "SELECT origin,author_name,text FROM messages WHERE tenant_id=? AND conversation_id=? AND origin='ai'",
        )
        .get(f.tenantId, 'conversation-auto-reply'),
    ).toMatchObject({
      origin: 'ai',
      author_name: 'Trợ lý AI',
      text: 'Dạ, shop đã nhận được tin nhắn của mình ạ.',
    })
    expect(telegramFetch).toHaveBeenCalledTimes(1)
  })

  it('escalates difficult conversations to the assigned Member and their Leader only', async () => {
    const f = fixture()
    const memberId = randomUUID()
    const leaderId = randomUUID()
    f.db
      .prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)')
      .run(leaderId, f.tenantId, 'Team Leader', 'manager')
    f.db
      .prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)')
      .run(memberId, f.tenantId, 'Team Member', 'staff')
    f.db
      .prepare(
        `INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at)
       VALUES(?,?,?,?,?,?)`,
      )
      .run(randomUUID(), f.tenantId, memberId, leaderId, f.owner.userId, now)
    f.db
      .prepare(
        `INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at)
       VALUES(?,?,?,?,?,?)`,
      )
      .run(randomUUID(), f.tenantId, memberId, 'Mỹ phẩm', f.owner.userId, now)
    f.createConversation('conversation-escalation', 'Khiếu nại sản phẩm', memberId)
    f.db
      .prepare('UPDATE conversations SET tags_json=? WHERE tenant_id=? AND id=?')
      .run(JSON.stringify(['Mỹ phẩm']), f.tenantId, 'conversation-escalation')
    await f.assistant.updateSettings(f.owner, { mode: 'auto_reply', knowledgeBase: '' })
    f.assistant.setConversationEnabled(f.owner, 'conversation-escalation', { enabled: true })
    f.db
      .prepare(
        `INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
       VALUES(?,?,?,'incoming','Tôi muốn khiếu nại đơn hàng',?,?)`,
      )
      .run('incoming-escalation', f.tenantId, 'conversation-escalation', now, now)
    const fetchImpl = vi.fn(async () =>
      geminiResponse({
        reply: 'Em xin chuyển thông tin cho nhân viên phụ trách hỗ trợ mình.',
        handoff: true,
        handoffReason: 'Khách cần hỗ trợ khiếu nại.',
        extraction: { phone: null, address: null, items: [] },
      }),
    )
    const assistant = createInboxAssistant(f.db, {
      business: f.business,
      integrations: f.integrations,
      fetchImpl,
      now: () => new Date('2026-03-01T10:00:10.000Z'),
    })

    const result = await assistant.processDueJobs(f.owner)
    const manager = { tenantId: f.tenantId, userId: leaderId, role: 'manager' }
    const member = { tenantId: f.tenantId, userId: memberId, role: 'staff' }
    const outsiderId = randomUUID()
    f.db
      .prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)')
      .run(outsiderId, f.tenantId, 'Unassigned Member', 'staff')
    const outsider = { tenantId: f.tenantId, userId: outsiderId, role: 'staff' }

    expect(result).toMatchObject({ processedCount: 1, sentCount: 0, escalatedCount: 1 })
    expect(assistant.listEscalations(f.owner)).toMatchObject([
      {
        conversationId: 'conversation-escalation',
        leaderId,
        memberId,
        status: 'waiting_member',
      },
    ])
    expect(assistant.listEscalations(manager)).toHaveLength(1)
    expect(assistant.listEscalations(member)).toHaveLength(1)
    expect(assistant.listEscalations(outsider)).toHaveLength(0)
    expect(
      f.db
        .prepare('SELECT reason FROM ai_inbox_claims WHERE tenant_id=? AND conversation_id=?')
        .get(f.tenantId, 'conversation-escalation'),
    ).toEqual({ reason: 'human' })
  })
})
