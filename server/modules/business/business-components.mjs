import { createDependencies } from './dependencies.mjs'
import { createTelegramClient } from './telegram-client.mjs'
import { createCustomerModel } from './customer-model.mjs'
import { createScopeLookups } from './scope-lookups.mjs'
import { createInboxSnapshot } from './inbox-snapshot.mjs'
import { createOperationsSnapshot } from './operations-snapshot.mjs'
import { createTeamSnapshot } from './team-snapshot.mjs'
import { createCustomerCommands } from './customer-commands.mjs'
import { createConversationCommands } from './conversation-commands.mjs'
import { createMessageCommands } from './message-commands.mjs'
import { createTiktokImport } from './tiktok-import.mjs'
import { createTiktokReplies } from './tiktok-replies.mjs'
import { createProfileCommands } from './profile-commands.mjs'
import { createOrderCreate } from './order-create.mjs'
import { createOrderAccess } from './order-access.mjs'
import { createOrderFulfillment } from './order-fulfillment.mjs'
import { createCareCommands } from './care-commands.mjs'
import { createClassificationCommands } from './classification-commands.mjs'
import { createConnectionCommands } from './connection-commands.mjs'
export function createBusinessComponents(
  db,
  {
    inventory,
    now = () => new Date(),
    telegramToken: fallbackTelegramToken,
    telegramTokenForActor = () => undefined,
    telegramFetch = fetch,
  } = {},
) {
  const {
    get,
    stamp,
    all,
    getCategoryScope,
    isProductInScope,
    conversationIsInScope,
    requirePermission,
    visibleOrderIds,
    ticketIsInScope,
    newId,
    run,
    audit,
    hasAiInboxClaims,
    insertInboxMessage,
    customerIsInScope,
    canAssignToUser,
    requireAnyPermission,
    inferConversationCategory,
  } = createDependencies({ inventory, db, now })
  const { telegramApi } = createTelegramClient({
    telegramTokenForActor,
    fallbackTelegramToken,
    telegramFetch,
  })
  const {
    tenantClassificationSettings,
    customerView,
    customerClassificationView,
    customerInput,
    assertCustomerUnique,
    customerById,
  } = createCustomerModel({ get, stamp })
  const { requireConversationScope, agentExists, teamExists, requireProductScope } =
    createScopeLookups({ get, all, getCategoryScope, isProductInScope, conversationIsInScope })
  const { inboxSnapshot, inboxCursor } = createInboxSnapshot({
    requirePermission,
    getCategoryScope,
    stamp,
    get,
    all,
    conversationIsInScope,
    tenantClassificationSettings,
    customerView,
  })
  const { operationsSnapshot } = createOperationsSnapshot({
    requirePermission,
    getCategoryScope,
    stamp,
    all,
    isProductInScope,
    visibleOrderIds,
    ticketIsInScope,
    inboxSnapshot,
    tenantClassificationSettings,
    customerClassificationView,
    inventory,
  })
  const { teamOperationsSnapshot } = createTeamSnapshot({
    requirePermission,
    getCategoryScope,
    all,
    operationsSnapshot,
    inboxSnapshot,
    customerView,
  })
  const { createCustomer, updateCustomer } = createCustomerCommands({
    requirePermission,
    newId,
    stamp,
    run,
    audit,
    get,
    customerInput,
    assertCustomerUnique,
    customerView,
    customerById,
    db,
  })
  const { updateConversation } = createConversationCommands({
    requirePermission,
    get,
    run,
    stamp,
    audit,
    requireConversationScope,
    agentExists,
    teamExists,
    db,
    inboxSnapshot,
  })
  const { sendMessage } = createMessageCommands({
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
  })
  const { importTikTokShopMessages } = createTiktokImport({
    requirePermission,
    get,
    stamp,
    run,
    newId,
    insertInboxMessage,
    audit,
    db,
  })
  const {
    sendAiMessage,
    getTikTokShopReplyTarget,
    claimTikTokShopConversation,
    recordTikTokShopReply,
  } = createTiktokReplies({
    requirePermission,
    get,
    hasAiInboxClaims,
    run,
    stamp,
    newId,
    insertInboxMessage,
    audit,
    requireConversationScope,
    db,
    inboxSnapshot,
    sendMessage,
  })
  const { updateCustomerProfile, addCustomerNote } = createProfileCommands({
    requirePermission,
    get,
    getCategoryScope,
    customerIsInScope,
    canAssignToUser,
    run,
    stamp,
    audit,
    newId,
    customerById,
    agentExists,
    db,
    operationsSnapshot,
  })
  const { createOrder } = createOrderCreate({
    requirePermission,
    get,
    getCategoryScope,
    run,
    stamp,
    audit,
    customerById,
    requireConversationScope,
    requireProductScope,
    operationsSnapshot,
    db,
    inventory,
  })
  const { requireOrder, requireTicketScope } = createOrderAccess({
    get,
    all,
    visibleOrderIds,
    getCategoryScope,
    conversationIsInScope,
    ticketIsInScope,
  })
  const { changeOrderStatus, changePaymentStatus, createShipment, advanceShipment } =
    createOrderFulfillment({
      requirePermission,
      run,
      stamp,
      audit,
      newId,
      get,
      requireOrder,
      db,
      inventory,
      operationsSnapshot,
    })
  const { createTicket, updateTicket, addTicketComment } = createCareCommands({
    requirePermission,
    get,
    newId,
    stamp,
    run,
    audit,
    customerById,
    requireOrder,
    requireTicketScope,
    agentExists,
    now,
    db,
    operationsSnapshot,
  })
  const { updateCustomerPotential, updateNewCustomerWindowDays } = createClassificationCommands({
    requireAnyPermission,
    get,
    getCategoryScope,
    customerIsInScope,
    stamp,
    run,
    audit,
    requirePermission,
    customerById,
    tenantClassificationSettings,
    customerClassificationView,
    db,
  })
  return createConnectionCommands({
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
    db,
  })
}
