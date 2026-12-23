import { getUserDataScopeAsync } from '../access-control.mjs'
import { createAsyncDatabase } from './async-database.mjs'
import {
  matchesProductScope,
  normalizeCategory,
  tenantProductCategoriesAsync,
} from './category-scope.mjs'
import { productShopLinksAsync } from './product-shop-links.mjs'

const normalizeProductMatchText = (value) =>
  normalizeCategory(value)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const parseJson = (value, fallback = []) => {
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

const inferConversationCategory = (conversation, allowChannelFallback = true) => {
  if (conversation.category?.trim()) return conversation.category.trim()
  const text = [
    conversation.subject,
    ...conversation.tags,
    ...conversation.messages.map((message) => message.text),
  ]
    .join(' ')
    .toLowerCase()
  if (/serum|kem|son|mỹ phẩm|skincare|da|nến thơm|tinh dầu/.test(text)) return 'Mỹ phẩm'
  if (/áo|quần|size|thời trang|jogger|linen|lụa/.test(text)) return 'Thời trang'
  if (/camera|khóa|điện tử|bảo hành|kỹ thuật|cảm biến/.test(text)) return 'Điện tử'
  if (/túi|đồng hồ|kính|phụ kiện|ví/.test(text)) return 'Phụ kiện'
  if (/cốc|gốm|bình|đèn|gia dụng|khay|bàn/.test(text)) return 'Đồ gia dụng'
  if (!allowChannelFallback) return null
  const deterministicMap = {
    shopee: 'Đồ gia dụng',
    tiktok: 'Mỹ phẩm',
    lazada: 'Điện tử',
    zalo: 'Điện tử',
    messenger: 'Thời trang',
    instagram: 'Phụ kiện',
  }
  return deterministicMap[conversation.channel] ?? 'Đồ gia dụng'
}

function isConversationCategoryInScope(scope, conversation) {
  if (conversation.channel === 'tiktok')
    return typeof conversation.shopId === 'string' && scope.shopIds.has(conversation.shopId)
  const tags = Array.isArray(conversation.tags) ? conversation.tags : []
  if (tags.some((tag) => typeof tag === 'string' && scope.categories.has(normalizeCategory(tag))))
    return true
  const conversationText = normalizeCategory(
    [
      conversation.subject,
      ...tags,
      ...(Array.isArray(conversation.messages)
        ? conversation.messages.map((message) => message.text)
        : []),
    ].join(' '),
  )
  if (
    [...scope.categories].some(
      (category) => category.length >= 4 && conversationText.includes(category),
    )
  )
    return true
  const normalizedText = ` ${normalizeProductMatchText(conversationText)} `
  if ([...scope.productTerms].some((term) => normalizedText.includes(` ${term} `))) return true
  const category = inferConversationCategory(
    {
      channel: conversation.channel,
      subject: conversation.subject,
      tags,
      messages: conversation.messages ?? [],
    },
    false,
  )
  return category !== null && scope.categories.has(normalizeCategory(category))
}

export async function isConversationInScopeAsync(asyncDb, scope, row, tenantId, messages = null) {
  if (scope.isTenantWide) return true
  if (scope.tier === 'F1' && row.connection_id)
    return typeof row.connection_id === 'string' && scope.connectionIds.has(row.connection_id)
  if (scope.tier === 'F2' && row.connection_id)
    return (
      typeof row.connection_id === 'string' &&
      scope.connectionIds.has(row.connection_id) &&
      scope.userIds.has(row.assignee_id)
    )
  if (
    scope.userIds.has(row.assignee_id) &&
    (row.channel !== 'tiktok' || scope.shopIds.has(row.shop_id))
  )
    return true
  const conversationMessages =
    messages ??
    (
      await asyncDb
        .prepare(
          'SELECT text FROM messages WHERE tenant_id=? AND conversation_id=? ORDER BY sent_at,id',
        )
        .all(tenantId, row.id)
    ).map((message) => ({ text: message.text }))
  return isConversationCategoryInScope(scope, {
    channel: row.channel,
    shopId: row.shop_id,
    subject: row.subject,
    tags: parseJson(row.tags_json),
    messages: conversationMessages,
  })
}

export function isProductInScope(scope, product, linkedShopIds) {
  if (scope.isTenantWide) return true
  if (!matchesProductScope(product, scope.productCategories)) return false
  if (scope.shopIds.size > 0) return [...linkedShopIds].some((shopId) => scope.shopIds.has(shopId))
  return linkedShopIds.size === 0
}

export async function getCategoryScopeAsync(asyncDb, actor) {
  const all = (sql, ...values) => asyncDb.prepare(sql).all(...values)
  const userScope = await getUserDataScopeAsync(asyncDb, actor.tenantId, actor.userId, actor.role)
  const userIds = new Set([actor.userId, ...userScope.teamMemberIds])
  const connectionIds = new Set(
    userScope.isTenantWide
      ? []
      : (userScope.tier === 'F1'
          ? await all(
              `SELECT a.connection_id FROM channel_lead_allocations a
               JOIN channel_connections c ON c.tenant_id=a.tenant_id AND c.id=a.connection_id
               WHERE a.tenant_id=? AND a.leader_id=? AND c.status='connected'`,
              actor.tenantId,
              actor.userId,
            )
          : await all(
              `SELECT DISTINCT a.connection_id FROM channel_sale_assignments a
               JOIN channel_lead_allocations l
                 ON l.tenant_id=a.tenant_id AND l.connection_id=a.connection_id
                   AND l.leader_id=a.leader_id
               JOIN user_assignments team
                 ON team.tenant_id=a.tenant_id AND team.user_id=a.sale_id
                   AND team.leader_id=a.leader_id
               JOIN users leader
                 ON leader.tenant_id=a.tenant_id AND leader.id=a.leader_id
                   AND leader.active=1 AND leader.role='manager'
               JOIN users sale
                 ON sale.tenant_id=a.tenant_id AND sale.id=a.sale_id AND sale.active=1
               JOIN channel_connections c
                 ON c.tenant_id=a.tenant_id AND c.id=a.connection_id AND c.status='connected'
               WHERE a.tenant_id=? AND a.sale_id=?`,
              actor.tenantId,
              actor.userId,
            )
        ).map((row) => row.connection_id),
  )
  const categories = userScope.isTenantWide
    ? []
    : (
        await all(
          `SELECT category FROM user_product_scopes
           WHERE tenant_id=? AND user_id IN (${[...userIds].map(() => '?').join(',')})`,
          actor.tenantId,
          ...userIds,
        )
      ).map((row) => row.category)
  if (connectionIds.size) {
    const channelRows = await all(
      `SELECT DISTINCT category FROM channel_connection_categories
       WHERE tenant_id=? AND connection_id IN (${[...connectionIds].map(() => '?').join(',')})`,
      actor.tenantId,
      ...connectionIds,
    )
    categories.push(...channelRows.map((row) => row.category))
  }
  const shopIds = userScope.isTenantWide
    ? new Set()
    : new Set(
        (
          await all(
            `SELECT DISTINCT shop_id FROM tiktokshop_user_assignments
             WHERE tenant_id=? AND user_id IN (${[...userIds].map(() => '?').join(',')})`,
            actor.tenantId,
            ...userIds,
          )
        ).map((row) => row.shop_id),
      )
  if (!userScope.isTenantWide && categories.length) {
    const shopCategories = await all(
      'SELECT shop_id,category FROM tiktokshop_account_categories WHERE tenant_id=?',
      actor.tenantId,
    )
    for (const row of shopCategories) {
      if (
        categories.some(
          (category) => normalizeCategory(category) === normalizeCategory(row.category),
        )
      )
        shopIds.add(row.shop_id)
    }
  }
  if (shopIds.size > 0) {
    const shopCatRows = await all(
      `SELECT DISTINCT category FROM tiktokshop_account_categories
       WHERE tenant_id=? AND shop_id IN (${[...shopIds].map(() => '?').join(',')})`,
      actor.tenantId,
      ...shopIds,
    )
    categories.push(...shopCatRows.map((row) => row.category))
  }
  const categorySet = new Set(categories.map(normalizeCategory))
  const productCategories = await tenantProductCategoriesAsync(asyncDb, actor.tenantId, categories)
  const productTerms = new Set()
  if (!userScope.isTenantWide && categorySet.size > 0) {
    const tenantProducts = await all(
      'SELECT sku,name,category,sub_category FROM inventory_skus WHERE tenant_id=?',
      actor.tenantId,
    )
    for (const product of tenantProducts) {
      if (!matchesProductScope(product, productCategories)) continue
      const sku = normalizeProductMatchText(product.sku)
      const name = normalizeProductMatchText(product.name)
      if (sku.length >= 3) productTerms.add(sku)
      if (name.length >= 4) productTerms.add(name)
    }
  }
  return {
    tier: userScope.tier,
    isTenantWide: userScope.isTenantWide,
    categories: categorySet,
    productCategories,
    productTerms,
    userIds,
    shopIds,
    connectionIds,
  }
}

const chunks = (values, size = 500) => {
  const result = []
  for (let index = 0; index < values.length; index += size)
    result.push(values.slice(index, index + size))
  return result
}

export function createBusinessDataScopeAsync(db) {
  const asyncDb = createAsyncDatabase(db)
  const all = (sql, ...values) => asyncDb.prepare(sql).all(...values)
  const rowsByIds = async (table, column, tenantId, ids) => {
    const out = []
    for (const idsChunk of chunks([...new Set(ids)])) {
      if (!idsChunk.length) continue
      const rows = await all(
        `SELECT * FROM ${table} WHERE tenant_id=? AND ${column} IN (${idsChunk.map(() => '?').join(',')})`,
        tenantId,
        ...idsChunk,
      )
      out.push(...rows)
    }
    return out
  }

  const getCategoryScope = (actor) => getCategoryScopeAsync(asyncDb, actor)
  const isConversationInScope = (scope, row, tenantId, messages = null) =>
    isConversationInScopeAsync(asyncDb, scope, row, tenantId, messages)

  const visibleOrderIds = async (actor, orders, scopeInput = null) => {
    const scope = scopeInput ?? (await getCategoryScope(actor))
    if (scope.isTenantWide) return new Set(orders.map((order) => order.id))
    if (!orders.length) return new Set()
    const skuIds = [
      ...new Set(orders.flatMap((order) => order.items.map((item) => item.productId))),
    ]
    const customerIds = [...new Set(orders.map((order) => order.customerId).filter(Boolean))]
    const conversationIds = [
      ...new Set(orders.map((order) => order.conversationId).filter(Boolean)),
    ]
    const [products, shopIdsByProduct, profiles, conversations, messages] = await Promise.all([
      rowsByIds('inventory_skus', 'id', actor.tenantId, skuIds),
      productShopLinksAsync(asyncDb, actor.tenantId, skuIds),
      rowsByIds('customer_profiles', 'customer_id', actor.tenantId, customerIds),
      rowsByIds('conversations', 'id', actor.tenantId, conversationIds),
      rowsByIds('messages', 'conversation_id', actor.tenantId, conversationIds),
    ])
    const productIds = new Set(
      products
        .filter((product) =>
          isProductInScope(scope, product, shopIdsByProduct.get(product.id) ?? new Set()),
        )
        .map((product) => product.id),
    )
    const ownedCustomerIds = new Set(
      profiles
        .filter((profile) => profile.owner_id && scope.userIds.has(profile.owner_id))
        .map((profile) => profile.customer_id),
    )
    const messagesByConversation = new Map()
    for (const message of messages) {
      const list = messagesByConversation.get(message.conversation_id) ?? []
      list.push({ text: message.text })
      messagesByConversation.set(message.conversation_id, list)
    }
    const visibleConversationIds = new Set()
    for (const conversation of conversations) {
      if (
        await isConversationInScope(
          scope,
          conversation,
          actor.tenantId,
          messagesByConversation.get(conversation.id) ?? [],
        )
      )
        visibleConversationIds.add(conversation.id)
    }
    return new Set(
      orders
        .filter(
          (order) =>
            order.items.length > 0 &&
            order.items.every((item) => productIds.has(item.productId)) &&
            (!order.sourceShopId || scope.shopIds.has(order.sourceShopId)) &&
            (scope.userIds.has(order.createdBy) ||
              (order.conversationId && visibleConversationIds.has(order.conversationId)) ||
              ownedCustomerIds.has(order.customerId)),
        )
        .map((order) => order.id),
    )
  }

  const customerIsInScope = async (actor, profile, scopeInput = null) => {
    const scope = scopeInput ?? (await getCategoryScope(actor))
    if (scope.isTenantWide) return true
    if (profile.owner_id) return scope.userIds.has(profile.owner_id)
    const conversations = await all(
      'SELECT * FROM conversations WHERE tenant_id=? AND customer_id=?',
      actor.tenantId,
      profile.customer_id,
    )
    for (const conversation of conversations) {
      if (await isConversationInScope(scope, conversation, actor.tenantId)) return true
    }
    return false
  }

  const canAssignToUser = (scope, userId) =>
    userId === null || scope.isTenantWide || scope.userIds.has(userId)

  const ticketIsInScope = (scope, ticket, orderIds, conversationIds) =>
    scope.isTenantWide ||
    scope.userIds.has(ticket.assigneeId) ||
    (ticket.orderId !== null && orderIds.has(ticket.orderId)) ||
    (ticket.conversationId !== null && conversationIds.has(ticket.conversationId))

  return {
    canAssignToUser,
    customerIsInScope,
    getCategoryScope,
    inferConversationCategory,
    isConversationInScope,
    isProductInScope,
    ticketIsInScope,
    visibleOrderIds,
  }
}
