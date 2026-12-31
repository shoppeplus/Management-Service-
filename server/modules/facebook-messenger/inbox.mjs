import { createHash, randomUUID } from 'node:crypto'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { pickNextAssigneeForConnectionAsync } from '../../lib/channel-distribution.mjs'
import { recordFirstInboundAsync } from '../../lib/customer-classification.mjs'
import { cleanAvatarUrl } from './profile.mjs'

const fail = (status, code, message) => {
  const error = new Error(message)
  error.status = status
  error.code = code
  throw error
}

const cleanId = (value, label) => {
  if (typeof value !== 'string' || !/^\d{1,30}$/.test(value))
    fail(422, 'FACEBOOK_INVALID_EVENT', `${label} không hợp lệ.`)
  return value
}

const cleanText = (value, label, max = 10000) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max)
    fail(422, 'FACEBOOK_INVALID_EVENT', `${label} không hợp lệ.`)
  return value.trim()
}

export async function importFacebookMessengerMessages(
  db,
  { tenantId, pageId, accountName, messages, now = () => new Date() },
) {
  const cleanPageId = cleanId(pageId, 'Facebook Page ID')
  if (!Array.isArray(messages) || messages.length > 2000)
    fail(422, 'FACEBOOK_INVALID_EVENT', 'Danh sách tin nhắn Facebook không hợp lệ.')

  const normalized = messages.map((message) => {
    if (!message || typeof message !== 'object' || Array.isArray(message))
      fail(422, 'FACEBOOK_INVALID_EVENT', 'Tin nhắn Facebook không hợp lệ.')
    const participantId = cleanId(message.participantId, 'Mã khách Facebook')
    const messageId = cleanText(message.messageId, 'Mã tin nhắn Facebook', 500)
    const body = cleanText(message.text, 'Nội dung tin nhắn Facebook')
    const timestamp = Date.parse(message.sentAt)
    if (!Number.isFinite(timestamp) || !['incoming', 'outgoing'].includes(message.direction))
      fail(422, 'FACEBOOK_INVALID_EVENT', 'Thời gian hoặc hướng tin nhắn Facebook không hợp lệ.')
    return {
      participantId,
      participantName:
        typeof message.participantName === 'string' && message.participantName.trim()
          ? message.participantName.trim().slice(0, 200)
          : `Facebook customer ${participantId.slice(-6)}`,
      participantAvatarUrl: cleanAvatarUrl(message.participantAvatarUrl),
      messageId,
      metadata: message.metadata,
      text: body,
      sentAt: new Date(timestamp).toISOString(),
      direction: message.direction,
    }
  })
  normalized.sort((left, right) => left.sentAt.localeCompare(right.sentAt))

  const syncAt = now().toISOString()
  const connectionId = `fbm-${createHash('sha256')
    .update(`${tenantId}:${cleanPageId}`)
    .digest('hex')
    .slice(0, 32)}`
  let importedMessages = 0
  let importedConversations = 0
  let importedIncoming = 0

  const asyncDb = createAsyncDatabase(db)
  await asyncDb.transaction(async (tx) => {
    const page = await tx
      .prepare('SELECT account_name FROM facebook_pages WHERE tenant_id=? AND page_id=?')
      .get(tenantId, cleanPageId)
    if (!page) fail(404, 'FACEBOOK_PAGE_NOT_FOUND', 'Không tìm thấy Trang Facebook đã kết nối.')
    await tx
      .prepare(
        `INSERT INTO channel_connections(
        id,tenant_id,channel,account_name,status,last_synced_at,detail,created_at,updated_at
      ) VALUES(?,?,'messenger',?,'connected',?,'Facebook Page Messenger · Webhook',?,?)
      ON CONFLICT(tenant_id,id) DO UPDATE SET
        account_name=excluded.account_name,status='connected',
        last_synced_at=excluded.last_synced_at,detail=excluded.detail,updated_at=excluded.updated_at
      WHERE channel_connections.tenant_id=excluded.tenant_id`,
      )
      .run(connectionId, tenantId, accountName || page.account_name, syncAt, syncAt, syncAt)

    for (const message of normalized) {
      const customerId = `fbmc-${createHash('sha256')
        .update(`${tenantId}:${cleanPageId}:${message.participantId}`)
        .digest('hex')
        .slice(0, 32)}`
      const existingCustomer = await tx
        .prepare('SELECT id,name,avatar_url FROM customers WHERE tenant_id=? AND id=?')
        .get(tenantId, customerId)
      if (!existingCustomer) {
        await tx
          .prepare(
            `INSERT INTO customers(
            id,tenant_id,name,phone,phone_normalized,email,company,membership,location,
            avatar_color,avatar_url,created_at,updated_at
          ) VALUES(?,?,?,'','','','','Standard','','#d8e8df',?,?,?)`,
          )
          .run(
            customerId,
            tenantId,
            message.participantName,
            message.participantAvatarUrl,
            syncAt,
            syncAt,
          )
        await tx
          .prepare(
            `INSERT INTO customer_profiles(
            tenant_id,customer_id,status,source,created_at,updated_at
          ) VALUES(?,?,'lead','facebook_messenger',?,?)`,
          )
          .run(tenantId, customerId, syncAt, syncAt)
      } else {
        const upgradeName =
          existingCustomer.name.startsWith('Facebook customer ') &&
          !message.participantName.startsWith('Facebook customer ')
        const upgradeAvatar =
          Boolean(message.participantAvatarUrl) &&
          message.participantAvatarUrl !== (existingCustomer.avatar_url || '')
        if (upgradeName || upgradeAvatar) {
          await tx
            .prepare(
              'UPDATE customers SET name=?,avatar_url=?,updated_at=? WHERE tenant_id=? AND id=?',
            )
            .run(
              upgradeName ? message.participantName : existingCustomer.name,
              upgradeAvatar ? message.participantAvatarUrl : existingCustomer.avatar_url || '',
              syncAt,
              tenantId,
              customerId,
            )
        }
      }

      const externalConversationId = `${cleanPageId}:${message.participantId}`
      let conversation = await tx
        .prepare(
          `SELECT id,assignee_id FROM conversations
           WHERE tenant_id=? AND channel='messenger' AND external_id=?`,
        )
        .get(tenantId, externalConversationId)
      if (!conversation) {
        const conversationId = randomUUID()
        const assigneeId =
          message.direction === 'incoming'
            ? await pickNextAssigneeForConnectionAsync(tx, tenantId, connectionId, syncAt)
            : null
        await tx
          .prepare(
            `INSERT INTO conversations(
            id,tenant_id,customer_id,channel,connection_id,external_id,status,priority,
            assignee_id,subject,unread,last_message_at,due_at,created_at,updated_at
          ) VALUES(?,?,?,'messenger',?,?,'open','normal',?,?,0,?,?,?,?)`,
          )
          .run(
            conversationId,
            tenantId,
            customerId,
            connectionId,
            externalConversationId,
            assigneeId,
            message.text.slice(0, 200),
            message.sentAt,
            new Date(Date.parse(message.sentAt) + 24 * 60 * 60 * 1000).toISOString(),
            message.sentAt,
            syncAt,
          )
        conversation = { id: conversationId, assignee_id: assigneeId }
        importedConversations += 1
      }
      if (
        message.direction === 'outgoing' &&
        typeof message.metadata === 'string' &&
        /^fb-send-[0-9a-f]{64}$/.test(message.metadata)
      ) {
        const matched = await tx
          .prepare(
            `UPDATE messages SET external_id=?,sent_at=?,delivery_status='sent',delivery='delivered'
          WHERE tenant_id=? AND conversation_id=? AND id=? AND type='outgoing' AND text=?
          AND delivery_status='pending' AND external_id IS NULL
          AND NOT EXISTS (SELECT 1 FROM messages WHERE tenant_id=? AND conversation_id=? AND external_id=?)`,
          )
          .run(
            message.messageId,
            message.sentAt,
            tenantId,
            conversation.id,
            message.metadata,
            message.text,
            tenantId,
            conversation.id,
            message.messageId,
          )
        if (matched.changes) continue
      }
      const inserted = await tx
        .prepare(
          `INSERT INTO messages(
            id,tenant_id,conversation_id,external_id,type,text,sent_at,delivery,author_name,created_at
          ) VALUES(?,?,?,?,?,?,?,'delivered',?,?)
          ON CONFLICT(tenant_id,conversation_id,external_id) DO NOTHING`,
        )
        .run(
          randomUUID(),
          tenantId,
          conversation.id,
          message.messageId,
          message.direction,
          message.text,
          message.sentAt,
          message.direction === 'incoming'
            ? message.participantName
            : accountName || page.account_name,
          syncAt,
        )
      if (!inserted.changes) continue
      importedMessages += 1
      if (message.direction === 'incoming') {
        importedIncoming += 1
        if (!conversation.assignee_id) {
          const assigneeId = await pickNextAssigneeForConnectionAsync(
            tx,
            tenantId,
            connectionId,
            syncAt,
          )
          if (assigneeId) {
            await tx
              .prepare(
                `UPDATE conversations SET assignee_id=?,updated_at=?
                 WHERE tenant_id=? AND id=? AND assignee_id IS NULL`,
              )
              .run(assigneeId, syncAt, tenantId, conversation.id)
            conversation.assignee_id = assigneeId
          }
        }
        await recordFirstInboundAsync(tx, tenantId, customerId, message.sentAt, syncAt)
      }
      await tx
        .prepare(
          `UPDATE conversations SET unread=unread+?,
          last_message_at=CASE WHEN last_message_at<? THEN ? ELSE last_message_at END,
          updated_at=? WHERE tenant_id=? AND id=?`,
        )
        .run(
          message.direction === 'incoming' ? 1 : 0,
          message.sentAt,
          message.sentAt,
          syncAt,
          tenantId,
          conversation.id,
        )
    }
  })

  return { importedConversations, importedMessages, importedIncoming }
}
