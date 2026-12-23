import { createHash } from 'node:crypto'
import { hasAdminCapabilityAsync } from '../../access-control.mjs'
import { pickNextAssigneeForConnectionAsync } from '../../lib/channel-distribution.mjs'
import { recordFirstInboundAsync } from '../../lib/customer-classification.mjs'
import { fail, text, allowed, slaHours } from './helpers.mjs'

export function createTiktokImport({
  requirePermission,
  get,
  stamp,
  newId,
  asyncDb,
  runTransaction,
}) {
  const importTikTokShopMessages = async (actor, shopId, payload) => {
    if (!(await hasAdminCapabilityAsync(asyncDb, actor, 'integrations.manage')))
      fail(403, 'FORBIDDEN', 'Chỉ owner/admin có thể đồng bộ tin nhắn TikTok Shop.')
    await requirePermission(actor, 'inbox.read')
    const cleanShopId = text(shopId, 'TikTok Shop ID', 1, 128)
    const shop = await get(
      'SELECT account_name FROM tiktokshop_accounts WHERE tenant_id=? AND shop_id=?',
      actor.tenantId,
      cleanShopId,
    )
    if (!shop) fail(404, 'TIKTOK_SHOP_NOT_FOUND', 'Không tìm thấy TikTok Shop đã kết nối.')
    if (!Array.isArray(payload) || payload.length > 100)
      fail(422, 'INVALID_INPUT', 'Danh sách hội thoại TikTok Shop không hợp lệ.')

    const syncAt = stamp()
    const connectionId = `ttshop-${createHash('sha256')
      .update(`${actor.tenantId}:${cleanShopId}`)
      .digest('hex')
      .slice(0, 32)}`
    let importedMessages = 0
    let importedConversations = 0
    let skippedConversations = 0

    await runTransaction(async (tx) => {
      await tx.run(
        `INSERT INTO channel_connections(
          id,tenant_id,channel,account_name,status,last_synced_at,detail,created_at,updated_at
        ) VALUES(?,?,'tiktok',?,'connected',?,'TikTok Shop Customer Service',?,?)
        ON CONFLICT(tenant_id,id) DO UPDATE SET
          account_name=excluded.account_name,status='connected',
          last_synced_at=excluded.last_synced_at,detail=excluded.detail,updated_at=excluded.updated_at
        WHERE channel_connections.tenant_id=excluded.tenant_id`,
        connectionId,
        actor.tenantId,
        shop.account_name,
        syncAt,
        syncAt,
        syncAt,
      )
      for (const item of payload) {
        allowed(item, ['conversationId', 'buyerId', 'buyerName', 'messages'])
        const remoteConversationId = text(item.conversationId, 'Mã hội thoại', 1, 128)
        const buyerId = text(item.buyerId, 'Mã khách hàng TikTok Shop', 1, 128)
        const customerName = text(item.buyerName, 'Tên khách hàng', 1, 200)
        if (!Array.isArray(item.messages) || item.messages.length > 2000)
          fail(422, 'INVALID_INPUT', 'Danh sách tin nhắn TikTok Shop không hợp lệ.')
        const normalizedMessages = item.messages.map((message) => {
          allowed(message, ['id', 'role', 'text', 'sentAt'])
          if (!['buyer', 'seller'].includes(message.role))
            fail(422, 'INVALID_INPUT', 'Vai trò người gửi TikTok Shop không hợp lệ.')
          const messageId = text(message.id, 'Mã tin nhắn', 1, 128)
          const messageText = text(message.text, 'Nội dung tin nhắn', 1, 2000)
          const timestamp = Date.parse(message.sentAt)
          if (!Number.isFinite(timestamp))
            fail(422, 'INVALID_INPUT', 'Thời gian tin nhắn TikTok Shop không hợp lệ.')
          return {
            id: messageId,
            role: message.role,
            text: messageText,
            sentAt: new Date(timestamp).toISOString(),
          }
        })
        if (!normalizedMessages.length) {
          skippedConversations += 1
          continue
        }
        normalizedMessages.sort((a, b) => a.sentAt.localeCompare(b.sentAt))
        const latestMessage = normalizedMessages[normalizedMessages.length - 1]
        const conversationExternalId = `${cleanShopId}:${remoteConversationId}`
        const customerId = `ttsc-${createHash('sha256')
          .update(`${actor.tenantId}:${cleanShopId}:${buyerId}`)
          .digest('hex')
          .slice(0, 32)}`
        await tx.run(
          `INSERT INTO customers(
            id,tenant_id,name,phone,phone_normalized,email,company,membership,location,
            avatar_color,created_at,updated_at
          ) VALUES(?,?,?,'','','','','Standard','','#dedcf5',?,?)
          ON CONFLICT(tenant_id,id) DO NOTHING`,
          customerId,
          actor.tenantId,
          customerName,
          syncAt,
          syncAt,
        )
        await tx.run(
          `INSERT INTO customer_profiles(
            tenant_id,customer_id,status,source,created_at,updated_at
          ) VALUES(?,?,'lead','tiktokshop',?,?)
          ON CONFLICT(tenant_id,customer_id) DO NOTHING`,
          actor.tenantId,
          customerId,
          syncAt,
          syncAt,
        )
        let conversation = await tx.get(
          `SELECT id,shop_id,assignee_id FROM conversations
           WHERE tenant_id=? AND channel='tiktok' AND external_id=?`,
          actor.tenantId,
          conversationExternalId,
        )
        if (conversation && conversation.shop_id !== cleanShopId)
          fail(409, 'TIKTOK_SHOP_CONVERSATION_CONFLICT', 'Hội thoại đã liên kết với Shop khác.')
        if (!conversation) {
          const conversationId = newId()
          const firstCustomerMessage =
            normalizedMessages.find((message) => message.role === 'buyer') ?? latestMessage
          const firstSentAt = normalizedMessages[0].sentAt
          const dueAt = new Date(Date.parse(latestMessage.sentAt) + slaHours.normal * 3600000)
          const assigneeId =
            firstCustomerMessage.role === 'buyer'
              ? await pickNextAssigneeForConnectionAsync(
                  tx.db,
                  actor.tenantId,
                  connectionId,
                  syncAt,
                )
              : null
          await tx.run(
            `INSERT INTO conversations(
              id,tenant_id,customer_id,channel,connection_id,external_id,shop_id,status,priority,
              assignee_id,subject,unread,last_message_at,due_at,created_at,updated_at
            ) VALUES(?,?,?,'tiktok',?,?,?,'open','normal',?,?,0,?,?,?,?)`,
            conversationId,
            actor.tenantId,
            customerId,
            connectionId,
            conversationExternalId,
            cleanShopId,
            assigneeId,
            firstCustomerMessage.text.slice(0, 200),
            latestMessage.sentAt,
            dueAt.toISOString(),
            firstSentAt,
            syncAt,
          )
          conversation = {
            id: conversationId,
            shop_id: cleanShopId,
            assignee_id: assigneeId,
          }
          importedConversations += 1
        }

        let newIncoming = 0
        for (const message of normalizedMessages) {
          const inserted = await tx.insertInboxMessage({
            id: newId(),
            tenantId: actor.tenantId,
            conversationId: conversation.id,
            externalId: message.id,
            type: message.role === 'buyer' ? 'incoming' : 'outgoing',
            messageText: message.text,
            sentAt: message.sentAt,
            delivery: message.role === 'buyer' ? 'delivered' : 'sent',
            authorName: message.role === 'buyer' ? customerName : shop.account_name,
            createdAt: message.sentAt,
          })
          if (!inserted.changes) continue
          importedMessages += 1
          if (message.role === 'buyer') {
            newIncoming += 1
            await recordFirstInboundAsync(tx.db, actor.tenantId, customerId, message.sentAt, syncAt)
          }
        }
        if (newIncoming && !conversation.assignee_id) {
          const assigneeId = await pickNextAssigneeForConnectionAsync(
            tx.db,
            actor.tenantId,
            connectionId,
            syncAt,
          )
          if (assigneeId) {
            await tx.run(
              `UPDATE conversations SET assignee_id=?,updated_at=?
               WHERE tenant_id=? AND id=? AND assignee_id IS NULL`,
              assigneeId,
              syncAt,
              actor.tenantId,
              conversation.id,
            )
            conversation.assignee_id = assigneeId
          }
        }
        await tx.run(
          `UPDATE conversations SET unread=unread+?,
           last_message_at=CASE WHEN last_message_at<? THEN ? ELSE last_message_at END,
           updated_at=? WHERE tenant_id=? AND id=?`,
          newIncoming,
          latestMessage.sentAt,
          latestMessage.sentAt,
          syncAt,
          actor.tenantId,
          conversation.id,
        )
      }
      if (importedMessages)
        await tx.audit(actor, 'tiktokshop.inbox.synced', connectionId, {
          shopId: cleanShopId,
          importedConversations,
          importedMessages,
          skippedConversations,
        })
    }, actor.tenantId)
    return { importedConversations, importedMessages, skippedConversations }
  }
  return { importTikTokShopMessages }
}
