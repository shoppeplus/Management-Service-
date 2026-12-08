import { transaction } from '../../database.mjs'
import { pickNextAssigneeForConnection } from '../../lib/channel-distribution.mjs'
import { recordFirstInbound } from '../../lib/customer-classification.mjs'
import { fail, channelIds, text, slaHours } from './helpers.mjs'

export function createConnectionCommands({
  inboxSnapshot,
  inboxCursor,
  requirePermission,
  getCategoryScope,
  inferConversationCategory,
  get,
  newId,
  stamp,
  run,
  audit,
  operationsSnapshot,
  teamOperationsSnapshot,
  createCustomer,
  updateCustomer,
  updateCustomerPotential,
  updateNewCustomerWindowDays,
  updateConversation,
  sendMessage,
  sendAiMessage,
  getTikTokShopReplyTarget,
  claimTikTokShopConversation,
  recordTikTokShopReply,
  importTikTokShopMessages,
  updateCustomerProfile,
  addCustomerNote,
  createOrder,
  changeOrderStatus,
  changePaymentStatus,
  createShipment,
  advanceShipment,
  createTicket,
  updateTicket,
  addTicketComment,
  telegramApi,
  requireBotToken,
  db,
}) {
  const unavailable = () =>
    fail(
      503,
      'CHANNEL_NOT_CONFIGURED',
      'Chưa cấu hình OAuth/API nhà cung cấp. Không có kênh nào được đồng bộ hoặc gửi tin.',
    )
  return {
    inbox: inboxSnapshot,
    inboxCursor,
    inboxCatalogScope(actor, conversation = null) {
      requirePermission(actor, 'inbox.read')
      const scope = getCategoryScope(actor)
      return {
        isTenantWide: scope.isTenantWide,
        categories: [...scope.categories],
        shopIds: [...scope.shopIds],
        conversationCategory: conversation ? inferConversationCategory(conversation, false) : null,
      }
    },
    operations: operationsSnapshot,
    teamOperations: teamOperationsSnapshot,
    createCustomer,
    updateCustomer,
    updateCustomerPotential,
    updateNewCustomerWindowDays,
    updateConversation,
    sendMessage,
    sendAiMessage,
    importTikTokShopMessages,
    getTikTokShopReplyTarget,
    claimTikTokShopConversation,
    recordTikTokShopReply,
    updateCustomerProfile,
    addCustomerNote,
    createOrder,
    changeOrderStatus,
    changePaymentStatus,
    createShipment,
    advanceShipment,
    createTicket,
    updateTicket,
    addTicketComment,
    listConnections(actor) {
      requirePermission(actor, 'inbox.read')
      return inboxSnapshot(actor).connections ?? []
    },
    async beginChannelConnection(actor, channel) {
      requirePermission(actor, 'inbox.manage')
      if (!channelIds.includes(channel)) fail(404, 'NOT_FOUND', 'Kênh không được hỗ trợ.')
      if (channel === 'telegram') {
        const bot = await telegramApi(actor, 'getMe', {})
        if (!bot || !Number.isSafeInteger(bot.id) || typeof bot.username !== 'string')
          fail(502, 'TELEGRAM_INVALID_RESPONSE', 'Thông tin bot Telegram không hợp lệ.')
        const accountName = `@${text(bot.username, 'Tên bot', 1, 100)}`
        transaction(db, () => {
          requireBotToken(actor, bot.id)
          const connectedAt = stamp()
          const linked = run(
            `INSERT INTO channel_connections(id,tenant_id,channel,telegram_bot_id,account_name,status,detail,created_at,updated_at)
             SELECT ?,?,'telegram',?,?,'connected',?,?,?
             WHERE NOT EXISTS (
               SELECT 1 FROM channel_connections
               WHERE telegram_bot_id=? AND tenant_id<>? AND status='connected'
             )
             ON CONFLICT(tenant_id,telegram_bot_id) DO UPDATE SET
               account_name=excluded.account_name,status='connected',updated_at=excluded.updated_at`,
            newId(),
            actor.tenantId,
            bot.id,
            accountName,
            'Telegram Bot API · đồng bộ thủ công',
            connectedAt,
            connectedAt,
            bot.id,
            actor.tenantId,
          )
          if (!linked.changes)
            fail(409, 'TELEGRAM_BOT_IN_USE', 'Bot Telegram này đã được gắn với doanh nghiệp khác.')
        })
        return { authorizationUrl: `https://t.me/${encodeURIComponent(bot.username)}` }
      }
      return unavailable()
    },
    async syncConnection(actor, connectionId, requestId) {
      requirePermission(actor, 'inbox.manage')
      text(connectionId, 'ID kết nối', 1, 200)
      const requestKey =
        requestId === undefined ? undefined : text(requestId, 'Mã yêu cầu đồng bộ', 1, 100)
      const connection = get(
        "SELECT * FROM channel_connections WHERE tenant_id=? AND id=? AND channel='telegram'",
        actor.tenantId,
        connectionId,
      )
      if (!connection) fail(404, 'NOT_FOUND', 'Không tìm thấy kết nối Telegram.')
      if (connection.status !== 'connected')
        fail(409, 'CHANNEL_NOT_CONNECTED', 'Hãy liên kết lại bot Telegram trước khi đồng bộ.')
      const updates = await telegramApi(
        actor,
        'getUpdates',
        {
          offset: connection.provider_cursor + 1,
          limit: 100,
          timeout: 0,
          allowed_updates: ['message'],
        },
        connection.telegram_bot_id,
      )
      if (!Array.isArray(updates))
        fail(502, 'TELEGRAM_INVALID_RESPONSE', 'Telegram trả về danh sách tin nhắn không hợp lệ.')
      const stampNow = stamp()
      let importedMessages = 0
      let cursor = connection.provider_cursor
      transaction(db, () => {
        for (const update of updates) {
          if (!Number.isSafeInteger(update?.update_id) || update.update_id < 0) continue
          cursor = Math.max(cursor, update.update_id)
          const message = update.message
          const chat = message?.chat
          const sender = message?.from
          const body =
            typeof message?.text === 'string'
              ? message.text
              : typeof message?.caption === 'string'
                ? message.caption
                : ''
          if (
            chat?.type !== 'private' ||
            !Number.isSafeInteger(chat.id) ||
            !Number.isSafeInteger(message?.message_id) ||
            sender?.is_bot ||
            !body.trim()
          )
            continue
          const externalConversationId = `${connection.id}:${chat.id}`
          let conversation = get(
            'SELECT id,customer_id,assignee_id FROM conversations WHERE tenant_id=? AND channel=? AND external_id=?',
            actor.tenantId,
            'telegram',
            externalConversationId,
          )
          if (
            conversation &&
            get(
              'SELECT id FROM messages WHERE tenant_id=? AND conversation_id=? AND external_id=?',
              actor.tenantId,
              conversation.id,
              String(message.message_id),
            )
          )
            continue
          const sentAt =
            Number.isSafeInteger(message.date) && message.date > 0
              ? new Date(message.date * 1000).toISOString()
              : stampNow
          const cleanBody = text(body, 'Tin nhắn Telegram', 1, 10000)
          if (!conversation) {
            const senderName = [sender?.first_name, sender?.last_name]
              .filter((name) => typeof name === 'string' && name.trim())
              .join(' ')
              .trim()
            const customerName =
              senderName.length >= 2
                ? senderName
                : typeof sender?.username === 'string' && sender.username.trim()
                  ? `@${sender.username.trim()}`
                  : `Khách Telegram ${chat.id}`
            const customerId = newId()
            run(
              `INSERT INTO customers(
                id,tenant_id,name,phone,phone_normalized,email,company,membership,location,
                avatar_color,created_at,updated_at
              ) VALUES(?,?,?,'','','','','Standard','','#dedcf5',?,?)`,
              customerId,
              actor.tenantId,
              customerName.slice(0, 200),
              stampNow,
              stampNow,
            )
            run(
              "INSERT INTO customer_profiles(tenant_id,customer_id,status,source,created_at,updated_at) VALUES(?,?,'lead','telegram',?,?)",
              actor.tenantId,
              customerId,
              stampNow,
              stampNow,
            )
            const conversationId = newId()
            const assigneeId = pickNextAssigneeForConnection(
              db,
              actor.tenantId,
              connection.id,
              stampNow,
            )
            run(
              `INSERT INTO conversations(
                id,tenant_id,customer_id,channel,connection_id,external_id,status,priority,
                assignee_id,subject,unread,last_message_at,due_at,created_at,updated_at
              ) VALUES(?,?,?,'telegram',?,?,'open','normal',?,?,0,?,?,?,?)`,
              conversationId,
              actor.tenantId,
              customerId,
              connection.id,
              externalConversationId,
              assigneeId,
              cleanBody.slice(0, 200),
              sentAt,
              new Date(new Date(stampNow).getTime() + slaHours.normal * 3600000).toISOString(),
              stampNow,
              stampNow,
            )
            conversation = {
              id: conversationId,
              customer_id: customerId,
              assignee_id: assigneeId,
            }
          }
          run(
            `INSERT INTO messages(
              id,tenant_id,conversation_id,external_id,type,text,sent_at,delivery,author_name,created_at
            ) VALUES(?,?,?,?,'incoming',?,?, 'delivered',?,?)`,
            newId(),
            actor.tenantId,
            conversation.id,
            String(message.message_id),
            cleanBody,
            sentAt,
            typeof sender?.username === 'string' && sender.username.trim()
              ? `@${sender.username.trim()}`
              : null,
            stampNow,
          )
          if (!conversation.assignee_id) {
            const assigneeId = pickNextAssigneeForConnection(
              db,
              actor.tenantId,
              connection.id,
              stampNow,
            )
            if (assigneeId) {
              run(
                `UPDATE conversations SET assignee_id=?,updated_at=?
                 WHERE tenant_id=? AND id=? AND assignee_id IS NULL`,
                assigneeId,
                stampNow,
                actor.tenantId,
                conversation.id,
              )
              conversation.assignee_id = assigneeId
            }
          }
          recordFirstInbound(db, actor.tenantId, conversation.customer_id, sentAt, stampNow)
          run(
            'UPDATE conversations SET unread=unread+1,last_message_at=?,updated_at=? WHERE tenant_id=? AND id=?',
            sentAt,
            stampNow,
            actor.tenantId,
            conversation.id,
          )
          importedMessages += 1
        }
        const updated = run(
          "UPDATE channel_connections SET provider_cursor=MAX(provider_cursor,?),last_synced_at=?,detail=?,updated_at=? WHERE tenant_id=? AND id=? AND status='connected' AND telegram_bot_id=?",
          cursor,
          stampNow,
          `Telegram Bot API · đồng bộ thủ công (${importedMessages} tin nhắn mới)`,
          stampNow,
          actor.tenantId,
          connection.id,
          connection.telegram_bot_id,
        )
        if (!updated.changes)
          fail(409, 'CHANNEL_NOT_CONNECTED', 'Kết nối Telegram đã ngắt trong khi đồng bộ.')
        if (importedMessages)
          audit(actor, 'telegram.messages.synced', connection.id, {
            importedMessages,
            ...(requestKey ? { requestId: requestKey } : {}),
          })
      })
      return {
        connection: inboxSnapshot(actor).connections.find((item) => item.id === connection.id),
        inbox: inboxSnapshot(actor),
        importedMessages,
      }
    },
    reset() {
      fail(405, 'METHOD_NOT_ALLOWED', 'Không cho phép khôi phục dữ liệu ở chế độ thật.')
    },
  }
}
