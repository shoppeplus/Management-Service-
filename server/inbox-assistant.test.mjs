// @vitest-environment node
import { createHash, randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { openDatabase } from './database.mjs'
import { createBusiness } from './modules/business/service.mjs'
import { handleRoute as handleInboxAssistantRoute } from './modules/inbox-assistant/inbox-assistant.routes.mjs'
import { parseAssistantSettings } from './modules/inbox-assistant/schema.mjs'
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
  db.prepare(
    `INSERT INTO customer_profiles(
      tenant_id,customer_id,status,source,created_at,updated_at
    ) VALUES(?,?,'lead','manual',?,?)`,
  ).run(tenantId, customerId, now, now)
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

function createAutoReplyAssistant(f, actor, conversationId, fetchImpl, knowledgeBase = '') {
  f.assistant.updateSettings(f.owner, { mode: 'auto_reply', knowledgeBase })
  f.assistant.setConversationEnabled(actor, conversationId, { enabled: true })
  return createInboxAssistant(f.db, {
    business: f.business,
    integrations: f.integrations,
    fetchImpl,
    now: () => new Date('2026-03-01T10:00:10.000Z'),
  })
}

describe('Inbox assistant backend', () => {
  it('accepts only off and auto-reply settings', () => {
    const f = fixture()
    expect(parseAssistantSettings({ mode: 'auto_reply', knowledgeBase: '' })).toEqual({
      mode: 'auto_reply',
      knowledgeBase: '',
    })
    expect(() => parseAssistantSettings({ mode: 'copilot', knowledgeBase: '' })).toThrow(
      'Cài đặt Trợ lý AI không hợp lệ.',
    )
    expect(() =>
      f.db
        .prepare('INSERT INTO ai_inbox_settings(tenant_id,mode) VALUES(?,?)')
        .run(f.tenantId, 'copilot'),
    ).toThrow()
  })

  it('creates a Gemini reply suggestion without sending a message', async () => {
    const f = fixture()
    f.createProduct('SERUM-01', 'Serum dưỡng da', 'Mỹ phẩm', 120000)
    f.createConversation('conversation-manual-suggestion', 'Khách hỏi giá serum')
    f.db
      .prepare(
        `INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
         VALUES(?,?,?,'incoming','Serum này giá bao nhiêu?',?,?)`,
      )
      .run(randomUUID(), f.tenantId, 'conversation-manual-suggestion', now, now)
    f.assistant.updateSettings(f.owner, { mode: 'auto_reply', knowledgeBase: '' })
    f.assistant.setConversationEnabled(f.owner, 'conversation-manual-suggestion', {
      enabled: true,
    })
    const fetchImpl = vi.fn(async () =>
      geminiResponse({
        reply: 'Dạ, Serum dưỡng da đang có giá 120.000đ ạ.',
        handoff: false,
        handoffReason: '',
      }),
    )
    const sendAiMessage = vi.spyOn(f.business, 'sendAiMessage')
    const beforeCount = f.business.inbox(f.owner).conversations[0].messages.length
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(fetchImpl)
    const response = { status: 0, body: null }
    try {
      await expect(
        handleInboxAssistantRoute({
          request: { method: 'POST' },
          url: new URL(
            'http://localhost/api/v1/inbox-assistant/conversations/conversation-manual-suggestion/suggestion',
          ),
          actor: f.owner,
          db: f.db,
          business: f.business,
          integrations: f.integrations,
          facebookMessenger: {},
          readJson: async () => ({}),
          send: (status, body) => Object.assign(response, { status, body }),
        }),
      ).resolves.toBe(true)
      expect(sendAiMessage).not.toHaveBeenCalled()
    } finally {
      fetchSpy.mockRestore()
      sendAiMessage.mockRestore()
    }

    expect(response).toEqual({
      status: 200,
      body: { suggestion: 'Dạ, Serum dưỡng da đang có giá 120.000đ ạ.' },
    })
    expect(fetchImpl).toHaveBeenCalledOnce()
    expect(f.business.inbox(f.owner).conversations[0].messages).toHaveLength(beforeCount)
  })

  it('blocks manual suggestions until both business and conversation AI are enabled', async () => {
    const f = fixture()
    f.createConversation('conversation-disabled-suggestion', 'Khách cần tư vấn')
    const fetchImpl = vi.fn()
    const assistant = createInboxAssistant(f.db, {
      business: f.business,
      integrations: f.integrations,
      fetchImpl,
    })

    await expect(
      assistant.suggestReply(f.owner, 'conversation-disabled-suggestion'),
    ).rejects.toMatchObject({ code: 'AI_ASSISTANT_DISABLED' })
    f.assistant.updateSettings(f.owner, { mode: 'auto_reply', knowledgeBase: '' })
    await expect(
      assistant.suggestReply(f.owner, 'conversation-disabled-suggestion'),
    ).rejects.toMatchObject({ code: 'AI_ASSISTANT_DISABLED' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('uses only tenant-scoped, category-authorized catalog facts for Gemini auto-replies', async () => {
    const f = fixture()
    const allowedProductId = f.createProduct('SERUM-01', 'Serum dưỡng da', 'Mỹ phẩm', 120000)
    f.createProduct('CUP-01', 'Cốc gốm', 'Đồ gia dụng', 90000)
    f.createConversation('conversation-gemini-reply', 'Khách hỏi giá serum')
    f.db
      .prepare(
        `INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
       VALUES(?,?,?,'incoming','Serum này giá bao nhiêu?',?,?)`,
      )
      .run(randomUUID(), f.tenantId, 'conversation-gemini-reply', now, now)
    const output = {
      reply: 'Dạ, Serum dưỡng da đang có giá 120.000đ.',
      handoff: true,
      handoffReason: 'Cần nhân viên tiếp nhận.',
    }
    const fetchImpl = vi.fn(async () => geminiResponse(output))
    const assistant = createAutoReplyAssistant(
      f,
      f.owner,
      'conversation-gemini-reply',
      fetchImpl,
      'Chỉ tư vấn thông tin đã được xác minh.',
    )

    const result = await assistant.processDueJobs(f.owner)
    const request = JSON.parse(fetchImpl.mock.calls[0][1].body)
    const prompt = JSON.parse(request.contents[0].parts[0].text)
    expect(result).toMatchObject({ processedCount: 1, escalatedCount: 1, failures: [] })
    expect(prompt.products.map((product) => product.id)).toEqual([allowedProductId])
    expect(request.systemInstruction.parts[0].text).toContain(
      'do not hand off only for missing product details',
    )
    expect(JSON.stringify(request)).not.toContain('saved-test-key')
  })

  it('rejects unverified prices in generated replies', async () => {
    const f = fixture()
    f.createProduct('SERUM-01', 'Serum dưỡng da', 'Mỹ phẩm', 120000)
    f.createConversation('conversation-forged-product', 'Khách hỏi serum')
    f.db
      .prepare(
        `INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
       VALUES(?,?,?,'incoming','Có serum không?',?,?)`,
      )
      .run(randomUUID(), f.tenantId, 'conversation-forged-product', now, now)
    const fetchImpl = vi.fn(async () =>
      geminiResponse({
        reply: 'Dạ sản phẩm có giá 1đ ạ.',
        handoff: false,
        handoffReason: '',
      }),
    )
    const assistant = createAutoReplyAssistant(f, f.owner, 'conversation-forged-product', fetchImpl)

    const result = await assistant.processDueJobs(f.owner)
    expect(result.failures).toEqual([expect.objectContaining({ code: 'GEMINI_UNGROUNDED_CLAIM' })])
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
    const fetchImpl = vi.fn(async () =>
      geminiResponse({
        reply: 'Dạ sản phẩm còn hàng ạ.',
        handoff: false,
        handoffReason: '',
      }),
    )
    const assistant = createAutoReplyAssistant(f, f.owner, 'conversation-unknown-stock', fetchImpl)

    const result = await assistant.processDueJobs(f.owner)
    expect(result.failures).toEqual([expect.objectContaining({ code: 'GEMINI_UNGROUNDED_CLAIM' })])
  })

  it('uses the Leader team catalog scope for Gemini auto-replies', async () => {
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
    const manager = { tenantId: f.tenantId, userId: managerId, role: 'manager' }
    const fetchImpl = vi.fn(async () =>
      geminiResponse({
        reply: 'Dạ, em có thể tư vấn thêm về sản phẩm ạ.',
        handoff: true,
        handoffReason: 'Cần nhân viên tiếp nhận.',
      }),
    )
    const assistant = createAutoReplyAssistant(f, manager, 'conversation-team-scope', fetchImpl)

    const result = await assistant.processDueJobs(manager)
    const request = JSON.parse(fetchImpl.mock.calls[0][1].body)
    const prompt = JSON.parse(request.contents[0].parts[0].text)
    expect(result).toMatchObject({ escalatedCount: 1, failures: [] })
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
        `INSERT INTO channel_connections(id,tenant_id,channel,telegram_bot_id,account_name,status,created_at,updated_at)
     VALUES(?,?, 'telegram',12345,'Test bot','connected',?,?)`,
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
      telegramTokenForActor: () => '12345:unit-test',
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
        `INSERT INTO channel_connections(id,tenant_id,channel,telegram_bot_id,account_name,status,created_at,updated_at)
     VALUES(?,?, 'telegram',12345,'Test bot','connected',?,?)`,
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
      telegramTokenForActor: () => '12345:unit-test',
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

  it('auto-replies to the latest unanswered Facebook message when enabled for its conversation', async () => {
    const f = fixture()
    const customerId = f.db.prepare('SELECT id FROM customers WHERE tenant_id=?').get(f.tenantId).id
    const pageId = '123'
    const recipientId = '456'
    const connectionId = `fbm-${createHash('sha256')
      .update(`${f.tenantId}:${pageId}`)
      .digest('hex')
      .slice(0, 32)}`
    f.db
      .prepare(
        `INSERT INTO channel_connections(
          id,tenant_id,channel,account_name,status,created_at,updated_at
        ) VALUES(?,?,'messenger','Facebook Page','connected',?,?)`,
      )
      .run(connectionId, f.tenantId, now, now)
    f.db
      .prepare(
        `INSERT INTO conversations(
          id,tenant_id,customer_id,channel,connection_id,external_id,subject,
          last_message_at,due_at,created_at,updated_at
        ) VALUES(?,?,?,'messenger',?,?,'Facebook customer question',?,?,?,?)`,
      )
      .run(
        'conversation-facebook-auto-reply',
        f.tenantId,
        customerId,
        connectionId,
        `${pageId}:${recipientId}`,
        now,
        now,
        now,
        now,
      )
    f.db
      .prepare(
        `INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
         VALUES(?,?,?,'incoming','Mình muốn mua hàng',?,?)`,
      )
      .run(randomUUID(), f.tenantId, 'conversation-facebook-auto-reply', now, now)
    const fetchImpl = vi.fn(async () =>
      geminiResponse({
        reply: 'Dạ, shop có thể hỗ trợ mình đặt hàng ạ.',
        handoff: false,
        handoffReason: '',
      }),
    )
    const facebookMessenger = {
      sendMessage: vi.fn(async () => ({
        messageId: 'mid.facebook.auto-reply',
        sentAt: now,
      })),
    }
    let clock = new Date(now)
    const business = createBusiness(f.db, { inventory: f.inventory })
    const assistant = createInboxAssistant(f.db, {
      business,
      integrations: f.integrations,
      facebookMessenger,
      fetchImpl,
      now: () => clock,
    })
    await assistant.updateSettings(f.owner, { mode: 'auto_reply', knowledgeBase: '' })
    assistant.setConversationEnabled(f.owner, 'conversation-facebook-auto-reply', {
      enabled: true,
    })
    expect(
      f.db
        .prepare(
          "SELECT COUNT(*) AS total FROM ai_inbox_jobs WHERE tenant_id=? AND conversation_id=? AND status='pending'",
        )
        .get(f.tenantId, 'conversation-facebook-auto-reply').total,
    ).toBe(1)

    clock = new Date('2026-03-01T10:00:10.000Z')
    const result = await assistant.processDueJobs(f.owner)

    expect(result).toMatchObject({ processedCount: 1, sentCount: 1, escalatedCount: 0 })
    expect(facebookMessenger.sendMessage).toHaveBeenCalledWith(
      f.owner,
      pageId,
      recipientId,
      'Dạ, shop có thể hỗ trợ mình đặt hàng ạ.',
    )
    expect(
      f.db
        .prepare(
          `SELECT origin,author_name,text FROM messages
           WHERE tenant_id=? AND conversation_id=? AND origin='ai'`,
        )
        .get(f.tenantId, 'conversation-facebook-auto-reply'),
    ).toMatchObject({
      origin: 'ai',
      author_name: 'Trợ lý AI',
      text: 'Dạ, shop có thể hỗ trợ mình đặt hàng ạ.',
    })
  })

  it('queues the latest unanswered message when enabling auto-reply for a conversation', async () => {
    const f = fixture()
    f.createConversation('conversation-enable-auto-reply', 'Khách muốn mua hàng')
    await f.assistant.updateSettings(f.owner, { mode: 'auto_reply', knowledgeBase: '' })
    f.db
      .prepare(
        `INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
         VALUES(?,?,?,'incoming','Mình muốn mua hàng',?,?)`,
      )
      .run(randomUUID(), f.tenantId, 'conversation-enable-auto-reply', now, now)

    f.assistant.setConversationEnabled(f.owner, 'conversation-enable-auto-reply', {
      enabled: true,
    })

    expect(
      f.db
        .prepare(
          `SELECT status FROM ai_inbox_jobs
           WHERE tenant_id=? AND conversation_id=?`,
        )
        .get(f.tenantId, 'conversation-enable-auto-reply'),
    ).toEqual({ status: 'pending' })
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
    const escalationId = assistant.listEscalations(manager)[0].id
    expect(() => assistant.resolveEscalation(outsider, escalationId)).toThrow(
      'Không tìm thấy mục bàn giao cần xử lý.',
    )
    const response = { status: 0, body: null }
    await handleInboxAssistantRoute({
      request: { method: 'POST' },
      url: new URL(`http://localhost/api/v1/inbox-assistant/escalations/${escalationId}/resolve`),
      actor: manager,
      db: f.db,
      business: f.business,
      integrations: f.integrations,
      facebookMessenger: {},
      readJson: async () => ({}),
      send: (status, body) => Object.assign(response, { status, body }),
    })
    expect(response).toEqual({
      status: 200,
      body: { id: escalationId, status: 'resolved' },
    })
    expect(assistant.listEscalations(f.owner)).toHaveLength(0)
    expect(
      f.db
        .prepare(
          `SELECT event,actor_id FROM ai_inbox_events
           WHERE tenant_id=? AND event='conversation.escalation.resolved'`,
        )
        .get(f.tenantId),
    ).toEqual({ event: 'conversation.escalation.resolved', actor_id: leaderId })
    expect(
      f.db
        .prepare('SELECT reason FROM ai_inbox_claims WHERE tenant_id=? AND conversation_id=?')
        .get(f.tenantId, 'conversation-escalation'),
    ).toEqual({ reason: 'human' })
  })
})
