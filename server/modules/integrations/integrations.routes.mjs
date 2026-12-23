import { importTikTokShopOrders } from './order-import.mjs'
import { trackSync } from '../notifications/service.mjs'
import { createIntegrationsRepository } from './repository.mjs'
import {
  parseTikTokShopAssignmentInput,
  parseTikTokShopCategoriesInput,
  parseTikTokShopCatalogMappingsInput,
  parseTikTokShopOrderSyncInput,
  parseTikTokShopProductIdsInput,
  parseTikTokShopReplyInput,
} from './schema.mjs'

const repositoryCache = new WeakMap()

function getRepository(db) {
  let repository = repositoryCache.get(db)
  if (!repository) {
    repository = createIntegrationsRepository(db)
    repositoryCache.set(db, repository)
  }
  return repository
}

export async function handleRoute({
  request,
  url,
  actor,
  db,
  business,
  integrations,
  send,
  fail,
  readJson,
}) {
  const { method } = request
  const accountsPath = '/api/v1/integrations/settings/tiktokshop/accounts'
  const assignmentsPath = `${accountsPath}/assignment-options`

  const inboxSyncMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/tiktokshop\/accounts\/([^/]+)\/inbox\/sync$/,
  )
  if (inboxSyncMatch && method === 'POST') {
    let shopId
    try {
      shopId = decodeURIComponent(inboxSyncMatch[1])
    } catch {
      throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
    }
    const synced = await integrations.syncTikTokShopMessages(actor, shopId)
    const persisted = await business.importTikTokShopMessages(actor, shopId, synced.conversations)
    send(200, {
      shopId,
      ...persisted,
      hasMoreConversations: synced.hasMoreConversations,
    })
    return true
  }

  const replyMatch = url.pathname.match(
    /^\/api\/v1\/inbox\/conversations\/([^/]+)\/tiktokshop-messages$/,
  )
  if (replyMatch && method === 'POST') {
    let conversationId
    try {
      conversationId = decodeURIComponent(replyMatch[1])
    } catch {
      throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
    }
    let input
    try {
      input = parseTikTokShopReplyInput(await readJson())
    } catch (error) {
      if (error?.status) throw error
      throw fail(400, 'INVALID_REQUEST', 'Yêu cầu gửi tin nhắn TikTok Shop không hợp lệ.')
    }
    const target = await business.getTikTokShopReplyTarget(actor, conversationId)
    await business.claimTikTokShopConversation(actor, conversationId)
    const sent = await integrations.sendTikTokShopMessage(
      actor,
      target.shopId,
      target.remoteConversationId,
      input.text,
    )
    send(
      200,
      await business.recordTikTokShopReply(actor, conversationId, {
        ...input,
        messageId: sent.messageId,
        sentAt: sent.sentAt,
      }),
    )
    return true
  }

  if (url.pathname === `${accountsPath}/order-warehouses` && method === 'GET') {
    send(200, await integrations.listTikTokShopOrderWarehouses(actor))
    return true
  }

  if (url.pathname === accountsPath && method === 'GET') {
    send(200, await integrations.listTikTokShopAccounts(actor))
    return true
  }

  if (url.pathname === assignmentsPath && method === 'GET') {
    send(200, await integrations.listTikTokShopAssignmentOptions(actor))
    return true
  }

  const catalogSyncMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/tiktokshop\/accounts\/([^/]+)\/catalog\/sync$/,
  )
  if (catalogSyncMatch && method === 'POST') {
    let shopId
    try {
      shopId = decodeURIComponent(catalogSyncMatch[1])
    } catch {
      throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
    }
    send(
      200,
      await trackSync(db, actor, 'TikTok Shop', shopId, () =>
        integrations.syncTikTokShopProducts(actor, shopId),
      ),
    )
    return true
  }

  const catalogMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/tiktokshop\/accounts\/([^/]+)\/catalog$/,
  )
  if (catalogMatch && method === 'GET') {
    let shopId
    try {
      shopId = decodeURIComponent(catalogMatch[1])
    } catch {
      throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
    }
    send(200, await integrations.getTikTokShopCatalog(actor, shopId))
    return true
  }

  const catalogMappingsMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/tiktokshop\/accounts\/([^/]+)\/catalog\/mappings$/,
  )
  if (catalogMappingsMatch && method === 'PUT') {
    let shopId
    let input
    try {
      shopId = decodeURIComponent(catalogMappingsMatch[1])
    } catch {
      throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
    }
    try {
      input = await readJson()
    } catch {
      throw fail(400, 'INVALID_REQUEST', 'Yêu cầu liên kết SKU TikTok Shop không hợp lệ.')
    }
    send(
      200,
      await integrations.setTikTokShopCatalogMappings(
        actor,
        shopId,
        parseTikTokShopCatalogMappingsInput(input),
      ),
    )
    return true
  }

  const orderSyncMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/tiktokshop\/accounts\/([^/]+)\/orders\/sync$/,
  )
  if (orderSyncMatch && method === 'POST') {
    let shopId
    let input
    try {
      shopId = decodeURIComponent(orderSyncMatch[1])
    } catch {
      throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
    }
    try {
      input = await readJson()
    } catch {
      throw fail(400, 'INVALID_REQUEST', 'Yêu cầu đồng bộ đơn TikTok Shop không hợp lệ.')
    }
    const parsedInput = parseTikTokShopOrderSyncInput(input)

    const repository = getRepository(db)
    const warehouse = await repository.findActiveWarehouse(actor.tenantId, parsedInput.warehouseId)
    if (!warehouse) throw fail(422, 'INVALID_WAREHOUSE', 'Kho đã chọn không tồn tại hoặc đã ngừng.')
    const result = await trackSync(db, actor, 'TikTok Shop', shopId, async () => {
      const synced = await integrations.syncTikTokShopOrders(actor, shopId)
      return importTikTokShopOrders({
        repository,
        business,
        actor,
        synced,
        warehouseId: parsedInput.warehouseId,
      })
    })
    send(200, result)
    return true
  }

  const productsMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/tiktokshop\/accounts\/([^/]+)\/products$/,
  )
  if (productsMatch && (method === 'GET' || method === 'PUT')) {
    let shopId
    try {
      shopId = decodeURIComponent(productsMatch[1])
    } catch {
      throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
    }
    if (method === 'GET') {
      send(200, await integrations.listTikTokShopProducts(actor, shopId))
      return true
    }
    let input
    try {
      input = await readJson()
    } catch {
      throw fail(400, 'INVALID_REQUEST', 'Yêu cầu gán sản phẩm TikTok Shop không hợp lệ.')
    }
    send(
      200,
      await integrations.setTikTokShopProducts(
        actor,
        shopId,
        parseTikTokShopProductIdsInput(input),
      ),
    )
    return true
  }

  const categoriesMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/tiktokshop\/accounts\/([^/]+)\/categories$/,
  )
  if (categoriesMatch && method === 'PUT') {
    let shopId
    let input
    try {
      shopId = decodeURIComponent(categoriesMatch[1])
    } catch {
      throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
    }
    try {
      input = await readJson()
    } catch {
      throw fail(400, 'INVALID_REQUEST', 'Yêu cầu danh mục TikTok Shop không hợp lệ.')
    }
    send(
      200,
      await integrations.setTikTokShopCategories(
        actor,
        shopId,
        parseTikTokShopCategoriesInput(input),
      ),
    )
    return true
  }

  const assignmentMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/tiktokshop\/accounts\/([^/]+)\/assignments$/,
  )
  if (assignmentMatch && method === 'POST') {
    let shopId
    let input
    try {
      shopId = decodeURIComponent(assignmentMatch[1])
    } catch {
      throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
    }
    try {
      input = await readJson()
    } catch {
      throw fail(400, 'INVALID_REQUEST', 'Yêu cầu phân công TikTok Shop không hợp lệ.')
    }
    send(
      200,
      await integrations.assignTikTokShop(actor, shopId, parseTikTokShopAssignmentInput(input)),
    )
    return true
  }

  const userAssignmentMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/tiktokshop\/accounts\/([^/]+)\/assignments\/([^/]+)$/,
  )
  if (userAssignmentMatch && method === 'DELETE') {
    let shopId
    let userId
    try {
      shopId = decodeURIComponent(userAssignmentMatch[1])
      userId = decodeURIComponent(userAssignmentMatch[2])
    } catch {
      throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
    }
    send(200, await integrations.unassignTikTokShop(actor, shopId, userId))
    return true
  }

  const accountMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/tiktokshop\/accounts\/([^/]+)$/,
  )
  if (accountMatch && method === 'DELETE') {
    let shopId
    try {
      shopId = decodeURIComponent(accountMatch[1])
    } catch {
      throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
    }
    send(200, await integrations.removeTikTokShopAccount(actor, shopId))
    return true
  }

  return false
}
