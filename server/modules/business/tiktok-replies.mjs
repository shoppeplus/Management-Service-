import { text, fail, allowed } from './helpers.mjs'

export function createTiktokReplies({
  requirePermission,
  get,
  hasAiInboxClaims,
  run,
  stamp,
  newId,
  requireConversationScope,
  runTransaction,
  inboxSnapshot,
  sendMessage,
}) {
  const getTikTokShopReplyTarget = async (actor, conversationId) => {
    await requirePermission(actor, 'inbox.message')
    const conversation = await get(
      `SELECT id,connection_id,external_id,shop_id,channel,assignee_id,subject,tags_json
       FROM conversations WHERE tenant_id=? AND id=?`,
      actor.tenantId,
      text(conversationId, 'Mã hội thoại', 1, 128),
    )
    if (!conversation || conversation.channel !== 'tiktok' || !conversation.shop_id)
      fail(404, 'NOT_FOUND', 'Không tìm thấy hội thoại TikTok Shop.')
    await requireConversationScope(actor, conversation)
    const prefix = `${conversation.shop_id}:`
    if (
      typeof conversation.external_id !== 'string' ||
      !conversation.external_id.startsWith(prefix)
    )
      fail(422, 'INVALID_INPUT', 'Hội thoại TikTok Shop thiếu mã nguồn hợp lệ.')
    const remoteConversationId = text(
      conversation.external_id.slice(prefix.length),
      'Mã hội thoại TikTok Shop',
      1,
      128,
    )
    if (
      !(await get(
        `SELECT id FROM channel_connections
         WHERE tenant_id=? AND id=? AND channel='tiktok' AND status='connected'`,
        actor.tenantId,
        conversation.connection_id,
      ))
    )
      fail(503, 'CHANNEL_NOT_CONNECTED', 'Kết nối TikTok Shop chưa sẵn sàng để gửi tin.')
    if (
      !(await get(
        'SELECT shop_id FROM tiktokshop_accounts WHERE tenant_id=? AND shop_id=?',
        actor.tenantId,
        conversation.shop_id,
      ))
    )
      fail(503, 'CHANNEL_NOT_CONNECTED', 'TikTok Shop chưa được ủy quyền hoặc đã bị ngắt kết nối.')
    return { shopId: conversation.shop_id, remoteConversationId }
  }
  const claimTikTokShopConversation = async (actor, conversationId) => {
    await getTikTokShopReplyTarget(actor, conversationId)
    if (hasAiInboxClaims)
      await run(
        `INSERT INTO ai_inbox_claims(tenant_id,conversation_id,user_id,claimed_at,reason)
         VALUES(?,?,?,?,'human')
         ON CONFLICT(tenant_id,conversation_id) DO UPDATE SET
           user_id=excluded.user_id,claimed_at=excluded.claimed_at,reason='human'`,
        actor.tenantId,
        conversationId,
        actor.userId,
        stamp(),
      )
    return { claimed: true }
  }
  const recordTikTokShopReply = async (actor, conversationId, input) => {
    allowed(input, ['text', 'messageId', 'sentAt'])
    const target = await getTikTokShopReplyTarget(actor, conversationId)
    const messageText = text(input.text, 'Nội dung tin nhắn', 1, 2000)
    const messageId = text(input.messageId, 'Mã tin nhắn TikTok Shop', 1, 128)
    const timestamp = Date.parse(input.sentAt)
    if (!Number.isFinite(timestamp))
      fail(422, 'INVALID_INPUT', 'Thời gian tin nhắn TikTok Shop không hợp lệ.')
    const sentAt = new Date(timestamp).toISOString()
    const id = newId()
    const authorName = (
      await get('SELECT name FROM users WHERE tenant_id=? AND id=?', actor.tenantId, actor.userId)
    ).name
    await runTransaction(async (tx) => {
      const inserted = await tx.insertInboxMessage({
        id,
        tenantId: actor.tenantId,
        conversationId,
        externalId: messageId,
        type: 'outgoing',
        messageText,
        sentAt,
        authorName,
        createdAt: stamp(),
      })
      if (!inserted.changes) {
        if (
          !(await tx.get(
            'SELECT id FROM messages WHERE tenant_id=? AND conversation_id=? AND external_id=?',
            actor.tenantId,
            conversationId,
            messageId,
          ))
        )
          fail(409, 'TIKTOK_SHOP_MESSAGE_CONFLICT', 'Mã tin nhắn TikTok Shop đã được sử dụng.')
        return
      }
      await tx.run(
        `UPDATE conversations SET
          last_message_at=CASE WHEN last_message_at<? THEN ? ELSE last_message_at END,
          updated_at=? WHERE tenant_id=? AND id=?`,
        sentAt,
        sentAt,
        stamp(),
        actor.tenantId,
        conversationId,
      )
      await tx.audit(actor, 'conversation.message.sent', id, {
        channel: 'tiktok',
        shopId: target.shopId,
        description: 'TikTok Shop xác nhận đã gửi tin nhắn.',
      })
    }, actor.tenantId)
    return (await inboxSnapshot(actor, conversationId)).conversations.find(
      (item) => item.id === conversationId,
    )
  }
  const sendAiMessage = (actor, conversationId, input, facebookMessenger) =>
    sendMessage(actor, conversationId, { ...input, type: 'outgoing' }, 'ai', facebookMessenger)
  return {
    sendAiMessage,
    getTikTokShopReplyTarget,
    claimTikTokShopConversation,
    recordTikTokShopReply,
  }
}
