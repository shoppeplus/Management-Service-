import { createHash } from 'node:crypto'
import { transaction } from '../../database.mjs'
import { allowed, fail, text } from './helpers.mjs'

export function createMessageCommands({
  get,
  requirePermission,
  hasAiInboxClaims,
  run,
  stamp,
  newId,
  insertInboxMessage,
  audit,
  requireConversationScope,
  db,
  inboxSnapshot,
  telegramApi,
}) {
  const sendMessage = async (actor, conversationId, input, origin = 'human', facebookMessenger) => {
    allowed(input, ['text', 'type', 'attachments'])
    const conversation = get(
      'SELECT * FROM conversations WHERE tenant_id=? AND id=?',
      actor.tenantId,
      conversationId,
    )
    if (!conversation) fail(404, 'NOT_FOUND', 'Không tìm thấy hội thoại.')
    if (!['human', 'ai'].includes(origin) || (origin === 'ai' && input.type !== 'outgoing'))
      fail(422, 'INVALID_INPUT', 'Nguồn tin nhắn không hợp lệ.')
    if (!['outgoing', 'note'].includes(input.type))
      fail(422, 'INVALID_INPUT', 'Loại tin nhắn không hợp lệ.')
    if (input.type === 'outgoing') {
      requirePermission(actor, origin === 'ai' ? 'inbox.read' : 'inbox.message')
      requireConversationScope(actor, conversation)
      if (conversation.channel === 'messenger') {
        if (!facebookMessenger || typeof facebookMessenger.sendMessage !== 'function')
          fail(
            503,
            'CHANNEL_NOT_CONNECTED',
            'Chưa có adapter gửi tin thật cho Facebook Messenger. Nội dung chưa được gửi.',
          )
        if (Array.isArray(input.attachments) && input.attachments.length)
          fail(
            501,
            'UPLOAD_NOT_CONFIGURED',
            'Facebook Messenger hiện chỉ hỗ trợ gửi tin nhắn văn bản.',
          )
        if (input.attachments !== undefined && !Array.isArray(input.attachments))
          fail(422, 'INVALID_INPUT', 'Danh sách tệp đính kèm không hợp lệ.')
        const externalId =
          typeof conversation.external_id === 'string'
            ? conversation.external_id.match(/^(\d{1,30}):(\d{1,30})$/)
            : null
        if (!externalId || !conversation.connection_id)
          fail(422, 'INVALID_INPUT', 'Hội thoại Facebook thiếu thông tin Trang hoặc khách hợp lệ.')
        const [, pageId, recipientId] = externalId
        const expectedConnectionId = `fbm-${createHash('sha256')
          .update(`${actor.tenantId}:${pageId}`)
          .digest('hex')
          .slice(0, 32)}`
        if (conversation.connection_id !== expectedConnectionId)
          fail(422, 'INVALID_INPUT', 'Kết nối Facebook không khớp với hội thoại.')
        const connection = get(
          "SELECT id FROM channel_connections WHERE tenant_id=? AND id=? AND channel='messenger' AND status='connected'",
          actor.tenantId,
          conversation.connection_id,
        )
        if (!connection)
          fail(503, 'CHANNEL_NOT_CONNECTED', 'Kết nối Facebook Messenger chưa sẵn sàng để gửi tin.')
        const body = text(input.text, 'Nội dung tin nhắn', 1, 2000)
        if (origin === 'human' && hasAiInboxClaims)
          transaction(db, () => {
            run(
              `INSERT INTO ai_inbox_claims(tenant_id,conversation_id,user_id,claimed_at,reason)
               VALUES(?,?,?,?,'human')
               ON CONFLICT(tenant_id,conversation_id) DO UPDATE SET
                 user_id=excluded.user_id,claimed_at=excluded.claimed_at,reason='human'`,
              actor.tenantId,
              conversationId,
              actor.userId,
              stamp(),
            )
          })
        const sent = await facebookMessenger.sendMessage(actor, pageId, recipientId, body)
        if (typeof sent?.messageId !== 'string' || !sent.messageId)
          fail(502, 'FACEBOOK_SEND_INVALID_RESPONSE', 'Facebook không xác nhận tin nhắn đã gửi.')
        const sentTimestamp = Date.parse(sent.sentAt)
        if (!Number.isFinite(sentTimestamp))
          fail(502, 'FACEBOOK_SEND_INVALID_RESPONSE', 'Facebook trả về thời gian gửi không hợp lệ.')
        const sentAt = new Date(sentTimestamp).toISOString()
        const id = newId()
        const author = get(
          'SELECT name FROM users WHERE tenant_id=? AND id=?',
          actor.tenantId,
          actor.userId,
        )
        transaction(db, () => {
          insertInboxMessage({
            id,
            tenantId: actor.tenantId,
            conversationId,
            externalId: sent.messageId,
            type: 'outgoing',
            messageText: body,
            sentAt,
            authorName: origin === 'ai' ? 'Trợ lý AI' : author.name,
            createdAt: stamp(),
            origin,
          })
          run(
            'UPDATE conversations SET last_message_at=?,updated_at=? WHERE tenant_id=? AND id=?',
            sentAt,
            stamp(),
            actor.tenantId,
            conversationId,
          )
          audit(actor, 'conversation.message.sent', id, {
            channel: 'messenger',
            description: 'Facebook xác nhận đã gửi tin nhắn.',
          })
        })
        return inboxSnapshot(actor, conversationId).conversations.find(
          (item) => item.id === conversationId,
        )
      }
      if (conversation.channel !== 'telegram')
        fail(
          503,
          'CHANNEL_NOT_CONNECTED',
          'Chưa có adapter gửi tin thật cho kênh này. Nội dung chưa được gửi.',
        )
      if (Array.isArray(input.attachments) && input.attachments.length)
        fail(501, 'UPLOAD_NOT_CONFIGURED', 'Telegram hiện chỉ hỗ trợ gửi tin nhắn văn bản.')
      if (input.attachments !== undefined && !Array.isArray(input.attachments))
        fail(422, 'INVALID_INPUT', 'Danh sách tệp đính kèm không hợp lệ.')
      if (
        !conversation.connection_id ||
        typeof conversation.external_id !== 'string' ||
        !conversation.external_id.startsWith(`${conversation.connection_id}:`)
      )
        fail(422, 'INVALID_INPUT', 'Hội thoại Telegram thiếu thông tin chat nguồn hợp lệ.')
      const chatIdText = conversation.external_id.slice(conversation.connection_id.length + 1)
      if (!/^\d+$/.test(chatIdText) || !Number.isSafeInteger(Number(chatIdText)))
        fail(422, 'INVALID_INPUT', 'Mã chat Telegram không hợp lệ.')
      const connection = get(
        "SELECT telegram_bot_id FROM channel_connections WHERE tenant_id=? AND id=? AND channel='telegram' AND status='connected'",
        actor.tenantId,
        conversation.connection_id,
      )
      if (!connection)
        fail(503, 'CHANNEL_NOT_CONNECTED', 'Kết nối Telegram chưa sẵn sàng để gửi tin.')
      const body = text(input.text, 'Nội dung tin nhắn', 1, 4096)
      if (origin === 'human' && hasAiInboxClaims)
        transaction(db, () => {
          run(
            `INSERT INTO ai_inbox_claims(tenant_id,conversation_id,user_id,claimed_at,reason)
             VALUES(?,?,?,?,'human')
             ON CONFLICT(tenant_id,conversation_id) DO UPDATE SET
               user_id=excluded.user_id,claimed_at=excluded.claimed_at,reason='human'`,
            actor.tenantId,
            conversationId,
            actor.userId,
            stamp(),
          )
        })
      const sent = await telegramApi(
        actor,
        'sendMessage',
        {
          chat_id: Number(chatIdText),
          text: body,
        },
        connection.telegram_bot_id,
      )
      if (!Number.isSafeInteger(sent?.message_id))
        fail(502, 'TELEGRAM_INVALID_RESPONSE', 'Telegram không xác nhận tin nhắn đã gửi.')
      const sentAt =
        Number.isSafeInteger(sent.date) && sent.date > 0
          ? new Date(sent.date * 1000).toISOString()
          : stamp()
      const id = newId()
      const author = get(
        'SELECT name FROM users WHERE tenant_id=? AND id=?',
        actor.tenantId,
        actor.userId,
      )
      transaction(db, () => {
        insertInboxMessage({
          id,
          tenantId: actor.tenantId,
          conversationId,
          externalId: String(sent.message_id),
          type: 'outgoing',
          messageText: body,
          sentAt,
          authorName: origin === 'ai' ? 'Trợ lý AI' : author.name,
          createdAt: stamp(),
          origin,
        })
        run(
          'UPDATE conversations SET last_message_at=?,updated_at=? WHERE tenant_id=? AND id=?',
          sentAt,
          stamp(),
          actor.tenantId,
          conversationId,
        )
        audit(actor, 'conversation.message.sent', id, {
          channel: 'telegram',
          description: 'Telegram xác nhận đã gửi tin nhắn.',
        })
      })
      return inboxSnapshot(actor, conversationId).conversations.find(
        (item) => item.id === conversationId,
      )
    }
    requirePermission(actor, 'inbox.manage')
    requireConversationScope(actor, conversation)
    if (Array.isArray(input.attachments) && input.attachments.length)
      fail(501, 'UPLOAD_NOT_CONFIGURED', 'Dịch vụ lưu tệp đính kèm chưa được cấu hình.')
    if (input.attachments !== undefined && !Array.isArray(input.attachments))
      fail(422, 'INVALID_INPUT', 'Danh sách tệp đính kèm không hợp lệ.')
    const body = text(input.text, 'Nội dung ghi chú', 1, 10000)
    const id = newId()
    const sentAt = stamp()
    transaction(db, () => {
      insertInboxMessage({
        id,
        tenantId: actor.tenantId,
        conversationId,
        type: 'note',
        messageText: body,
        sentAt,
        authorName: get(
          'SELECT name FROM users WHERE tenant_id=? AND id=?',
          actor.tenantId,
          actor.userId,
        ).name,
        createdAt: sentAt,
      })
      run(
        'UPDATE conversations SET last_message_at=?,updated_at=? WHERE tenant_id=? AND id=?',
        sentAt,
        sentAt,
        actor.tenantId,
        conversationId,
      )
      audit(actor, 'conversation.note.created', id, { description: 'Thêm ghi chú nội bộ.' })
    })
    return inboxSnapshot(actor, conversationId).conversations.find(
      (item) => item.id === conversationId,
    )
  }
  return { sendMessage }
}
