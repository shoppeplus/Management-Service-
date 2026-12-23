import { z } from 'zod'
import { createHash } from 'node:crypto'
import { allowed, fail, text } from './helpers.mjs'

function uncertain() {
  fail(
    409,
    'MESSAGE_DELIVERY_UNCERTAIN',
    'Chưa xác định Facebook đã nhận tin hay chưa. Hãy đồng bộ hội thoại trước khi gửi lại.',
  )
}
function deliveryKey(actor, origin, requestId) {
  if (!z.string().min(8).max(200).safeParse(requestId).success)
    fail(422, 'INVALID_INPUT', 'Mã gửi không hợp lệ.')
  return (
    'fb-send-' +
    createHash('sha256')
      .update(
        JSON.stringify([actor.tenantId, origin, origin === 'ai' ? null : actor.userId, requestId]),
      )
      .digest('hex')
  )
}

export function createMessageCommands({
  get,
  requirePermission,
  hasAiInboxClaims,
  stamp,
  newId,
  requireConversationScope,
  runTransaction,
  inboxSnapshot,
}) {
  const sendMessage = async (actor, conversationId, input, origin = 'human', facebookMessenger) => {
    allowed(input, ['text', 'type', 'attachments', 'requestId'])
    const conversation = await get(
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
      await requirePermission(actor, origin === 'ai' ? 'inbox.read' : 'inbox.message')
      await requireConversationScope(actor, conversation)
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
        const connection = await get(
          "SELECT id FROM channel_connections WHERE tenant_id=? AND id=? AND channel='messenger' AND status='connected'",
          actor.tenantId,
          conversation.connection_id,
        )
        if (!connection)
          fail(503, 'CHANNEL_NOT_CONNECTED', 'Kết nối Facebook Messenger chưa sẵn sàng để gửi tin.')
        const body = text(input.text, 'Nội dung tin nhắn', 1, 2000)
        const id =
          input.requestId === undefined ? newId() : deliveryKey(actor, origin, input.requestId)
        const createdAt = stamp()
        const fresh = await runTransaction(async (tx) => {
          const previous = await tx.get(
            'SELECT conversation_id,text,delivery_status FROM messages WHERE tenant_id=? AND id=?',
            actor.tenantId,
            id,
          )
          if (previous) {
            if (previous.conversation_id !== conversationId || previous.text !== body)
              fail(409, 'IDEMPOTENCY_CONFLICT', 'Mã gửi đã được sử dụng cho nội dung khác.')
            if (previous.delivery_status === 'sent') return false
            if (previous.delivery_status === 'failed')
              fail(409, 'MESSAGE_REJECTED', 'Facebook đã từ chối lần gửi này.')
            uncertain()
          }
          if (origin === 'human' && hasAiInboxClaims) {
            await tx.run(
              `INSERT INTO ai_inbox_claims(tenant_id,conversation_id,user_id,claimed_at,reason)
               VALUES(?,?,?,?,'human')
               ON CONFLICT(tenant_id,conversation_id) DO UPDATE SET
                 user_id=excluded.user_id,claimed_at=excluded.claimed_at,reason='human'`,
              actor.tenantId,
              conversationId,
              actor.userId,
              createdAt,
            )
          }
          const author = await tx.get(
            'SELECT name FROM users WHERE tenant_id=? AND id=?',
            actor.tenantId,
            actor.userId,
          )
          await tx.insertInboxMessage({
            id,
            tenantId: actor.tenantId,
            conversationId,
            type: 'outgoing',
            messageText: body,
            sentAt: createdAt,
            deliveryStatus: 'pending',
            authorName: origin === 'ai' ? 'Trợ lý AI' : author.name,
            createdAt,
            origin,
          })
          await tx.run(
            'UPDATE conversations SET last_message_at=?,updated_at=? WHERE tenant_id=? AND id=?',
            createdAt,
            createdAt,
            actor.tenantId,
            conversationId,
          )
          await tx.audit(actor, 'conversation.message.pending', id, {
            channel: 'messenger',
            description: 'Đang chờ Facebook xác nhận gửi tin nhắn.',
          })
          return true
        }, actor.tenantId)
        const snapshot = async () =>
          (await inboxSnapshot(actor, conversationId)).conversations.find(
            (item) => item.id === conversationId,
          )
        if (!fresh) return snapshot()
        let sentAt
        let externalMessageId
        try {
          const sent = await facebookMessenger.sendMessage(
            actor,
            pageId,
            recipientId,
            body,
            ...(input.requestId ? [id] : []),
          )
          if (typeof sent?.messageId !== 'string' || !sent.messageId)
            fail(502, 'FACEBOOK_SEND_INVALID_RESPONSE', 'Facebook không xác nhận tin nhắn đã gửi.')
          externalMessageId = sent.messageId
          const sentTimestamp = Date.parse(sent.sentAt)
          if (!Number.isFinite(sentTimestamp))
            fail(
              502,
              'FACEBOOK_SEND_INVALID_RESPONSE',
              'Facebook trả về thời gian gửi không hợp lệ.',
            )
          sentAt = new Date(sentTimestamp).toISOString()
        } catch (error) {
          const rejected = [
            'FACEBOOK_API_FAILED',
            'FACEBOOK_REAUTH_REQUIRED',
            'FACEBOOK_PAGE_NOT_FOUND',
            'FACEBOOK_CREDENTIALS_UNREADABLE',
          ].includes(error.code)
          const confirmed = await runTransaction(async (tx) => {
            const row = await tx.get(
              'SELECT delivery_status FROM messages WHERE tenant_id=? AND id=?',
              actor.tenantId,
              id,
            )
            if (row?.delivery_status === 'sent') return true
            if (rejected)
              await tx.run(
                "UPDATE messages SET delivery_status='failed' WHERE tenant_id=? AND id=? AND delivery_status='pending'",
                actor.tenantId,
                id,
              )
            await tx.audit(
              actor,
              rejected ? 'conversation.message.failed' : 'conversation.message.uncertain',
              id,
              {
                channel: 'messenger',
                description: rejected
                  ? 'Facebook từ chối tin nhắn.'
                  : 'Chưa xác định kết quả gửi tin.',
              },
            )
            return false
          }, actor.tenantId)
          if (confirmed) return snapshot()
          if (rejected) throw error
          uncertain()
        }
        try {
          await runTransaction(async (tx) => {
            const existing = await tx.get(
              'SELECT id,text,type,delivery FROM messages WHERE tenant_id=? AND conversation_id=? AND external_id=?',
              actor.tenantId,
              conversationId,
              externalMessageId,
            )
            if (existing && existing.id !== id) {
              // Fold only a matching, separately imported echo into the original local message.
              if (
                existing.type !== 'outgoing' ||
                existing.text !== body ||
                existing.delivery !== 'delivered' ||
                existing.id.startsWith('fb-send-')
              )
                uncertain()
              await tx.run(
                'DELETE FROM messages WHERE tenant_id=? AND conversation_id=? AND id=? AND external_id=?',
                actor.tenantId,
                conversationId,
                existing.id,
                externalMessageId,
              )
            }
            const updated = await tx.run(
              "UPDATE messages SET external_id=?,sent_at=?,delivery_status='sent',delivery=? WHERE tenant_id=? AND conversation_id=? AND id=? AND (external_id IS NULL OR external_id=?)",
              externalMessageId,
              sentAt,
              existing?.delivery ?? 'sent',
              actor.tenantId,
              conversationId,
              id,
              externalMessageId,
            )
            if (!updated.changes) uncertain()
            await tx.run(
              'UPDATE conversations SET last_message_at=CASE WHEN last_message_at<? THEN ? ELSE last_message_at END,updated_at=? WHERE tenant_id=? AND id=?',
              sentAt,
              sentAt,
              stamp(),
              actor.tenantId,
              conversationId,
            )
            await tx.audit(actor, 'conversation.message.sent', id, {
              channel: 'messenger',
              description: 'Facebook xác nhận đã gửi tin nhắn.',
            })
          }, actor.tenantId)
        } catch {
          uncertain()
        }
        return snapshot()
      }
      fail(
        503,
        'CHANNEL_NOT_CONNECTED',
        'Chưa có adapter gửi tin thật cho kênh này. Nội dung chưa được gửi.',
      )
    }
    await requirePermission(actor, 'inbox.manage')
    await requireConversationScope(actor, conversation)
    if (Array.isArray(input.attachments) && input.attachments.length)
      fail(501, 'UPLOAD_NOT_CONFIGURED', 'Dịch vụ lưu tệp đính kèm chưa được cấu hình.')
    if (input.attachments !== undefined && !Array.isArray(input.attachments))
      fail(422, 'INVALID_INPUT', 'Danh sách tệp đính kèm không hợp lệ.')
    const body = text(input.text, 'Nội dung ghi chú', 1, 10000)
    const id = newId()
    const sentAt = stamp()
    await runTransaction(async (tx) => {
      const author = await tx.get(
        'SELECT name FROM users WHERE tenant_id=? AND id=?',
        actor.tenantId,
        actor.userId,
      )
      await tx.insertInboxMessage({
        id,
        tenantId: actor.tenantId,
        conversationId,
        type: 'note',
        messageText: body,
        sentAt,
        authorName: author.name,
        createdAt: sentAt,
      })
      await tx.run(
        'UPDATE conversations SET last_message_at=?,updated_at=? WHERE tenant_id=? AND id=?',
        sentAt,
        sentAt,
        actor.tenantId,
        conversationId,
      )
      await tx.audit(actor, 'conversation.note.created', id, {
        description: 'Thêm ghi chú nội bộ.',
      })
    }, actor.tenantId)
    return (await inboxSnapshot(actor, conversationId)).conversations.find(
      (item) => item.id === conversationId,
    )
  }
  return { sendMessage }
}
