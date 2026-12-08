import { fail } from './helpers.mjs'

export function createScopeLookups({
  get,
  all,
  getCategoryScope,
  isProductInScope,
  conversationIsInScope,
}) {
  const agentExists = (tenantId, id) =>
    id === null ||
    Boolean(get('SELECT id FROM users WHERE tenant_id=? AND id=? AND active=1', tenantId, id))
  const teamExists = (tenantId, id) =>
    id === null ||
    Boolean(get('SELECT id FROM teams WHERE tenant_id=? AND id=? AND active=1', tenantId, id))
  const productShopIds = (tenantId, productId) =>
    new Set(
      all(
        'SELECT shop_id FROM tiktokshop_product_assignments WHERE tenant_id=? AND sku_id=?',
        tenantId,
        productId,
      ).map((row) => row.shop_id),
    )
  const requireProductScope = (actor, productId, sourceShopId, scope = getCategoryScope(actor)) => {
    const product = get(
      'SELECT category FROM inventory_skus WHERE tenant_id=? AND id=? AND active=1 AND price_known=1',
      actor.tenantId,
      productId,
    )
    if (!product) fail(404, 'NOT_FOUND', 'Sản phẩm không tồn tại hoặc chưa có giá bán.')
    const linkedShopIds = productShopIds(actor.tenantId, productId)
    if (sourceShopId && !linkedShopIds.has(sourceShopId))
      fail(404, 'NOT_FOUND', 'Sản phẩm không thuộc TikTok Shop đã chọn.')
    if (!isProductInScope(scope, product, linkedShopIds))
      fail(404, 'NOT_FOUND', 'Sản phẩm không thuộc phạm vi Shop và danh mục được giao.')
  }
  const requireConversationScope = (actor, row) => {
    if (!conversationIsInScope(getCategoryScope(actor), row, actor.tenantId))
      fail(404, 'NOT_FOUND', 'Không tìm thấy hội thoại.')
  }
  return { requireConversationScope, agentExists, teamExists, requireProductScope }
}
