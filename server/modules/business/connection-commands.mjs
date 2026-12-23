import { fail, channelIds, text } from './helpers.mjs'

export function createConnectionCommands({
  inboxSnapshot,
  inboxCursor,
  requirePermission,
  getCategoryScope,
  inferConversationCategory,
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
    async inboxCatalogScope(actor, conversation = null) {
      await requirePermission(actor, 'inbox.read')
      const scope = await getCategoryScope(actor)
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
    async listConnections(actor) {
      await requirePermission(actor, 'inbox.read')
      return (await inboxSnapshot(actor)).connections ?? []
    },
    async beginChannelConnection(actor, channel) {
      await requirePermission(actor, 'inbox.manage')
      if (!channelIds.includes(channel)) fail(404, 'NOT_FOUND', 'Kênh không được hỗ trợ.')
      return unavailable()
    },
    async syncConnection(actor, connectionId) {
      await requirePermission(actor, 'inbox.manage')
      text(connectionId, 'ID kết nối', 1, 200)
      fail(404, 'NOT_FOUND', 'Không tìm thấy kết nối.')
    },
    reset() {
      fail(405, 'METHOD_NOT_ALLOWED', 'Không cho phép khôi phục dữ liệu ở chế độ thật.')
    },
  }
}
