import { createDependencies } from './dependencies.mjs'
import { createCustomerModel } from './customer-model.mjs'
import { createScopeLookups } from './scope-lookups.mjs'
import { createInboxSnapshot } from './inbox-snapshot.mjs'
import { createRelatedCustomers } from './related-customers.mjs'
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
export function createBusinessComponents(db, { inventory, now = () => new Date() } = {}) {
  const {
    asyncDb,
    runTransaction,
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
    hasAiInboxClaims,
    customerIsInScope,
    canAssignToUser,
    requireAnyPermission,
    inferConversationCategory,
  } = createDependencies({ inventory, db, now })
  const {
    tenantClassificationSettings,
    customerView,
    customerClassificationView,
    customerInput,
    assertCustomerUnique,
    customerById,
  } = createCustomerModel({ get, stamp })
  const { requireConversationScope, agentExists, teamExists, requireProductScope } =
    createScopeLookups({
      asyncDb,
      get,
      getCategoryScope,
      isProductInScope,
      conversationIsInScope,
    })
  const { inboxSnapshot, inboxCursor } = createInboxSnapshot({
    requirePermission,
    getCategoryScope,
    stamp,
    get,
    all,
    conversationIsInScope,
    tenantClassificationSettings,
    customerView,
    relatedCustomerIds: createRelatedCustomers({ all, visibleOrderIds }),
  })
  const { operationsSnapshot } = createOperationsSnapshot({
    asyncDb,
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
    customerInput,
    assertCustomerUnique,
    customerView,
    customerById,
    runTransaction,
  })
  const { updateConversation } = createConversationCommands({
    requirePermission,
    get,
    stamp,
    requireConversationScope,
    agentExists,
    teamExists,
    runTransaction,
    inboxSnapshot,
  })
  const { sendMessage } = createMessageCommands({
    get,
    requirePermission,
    hasAiInboxClaims,
    stamp,
    newId,
    requireConversationScope,
    runTransaction,
    inboxSnapshot,
  })
  const { importTikTokShopMessages } = createTiktokImport({
    requirePermission,
    get,
    stamp,
    newId,
    asyncDb,
    runTransaction,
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
    requireConversationScope,
    runTransaction,
    inboxSnapshot,
    sendMessage,
  })
  const { updateCustomerProfile, addCustomerNote } = createProfileCommands({
    requirePermission,
    get,
    getCategoryScope,
    customerIsInScope,
    canAssignToUser,
    stamp,
    newId,
    customerById,
    agentExists,
    runTransaction,
    operationsSnapshot,
  })
  const { createOrder } = createOrderCreate({
    requirePermission,
    get,
    getCategoryScope,
    stamp,
    customerById,
    requireConversationScope,
    requireProductScope,
    operationsSnapshot,
    runTransaction,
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
      stamp,
      newId,
      requireOrder,
      runTransaction,
      inventory,
      operationsSnapshot,
    })
  const { createTicket, updateTicket, addTicketComment } = createCareCommands({
    requirePermission,
    get,
    newId,
    stamp,
    customerById,
    requireOrder,
    requireTicketScope,
    agentExists,
    now,
    runTransaction,
    operationsSnapshot,
  })
  const { updateCustomerPotential, updateNewCustomerWindowDays } = createClassificationCommands({
    requireAnyPermission,
    get,
    getCategoryScope,
    customerIsInScope,
    stamp,
    requirePermission,
    customerById,
    tenantClassificationSettings,
    customerClassificationView,
    asyncDb,
    runTransaction,
  })
  return createConnectionCommands({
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
  })
}
