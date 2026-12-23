import { productShopLinksAsync } from '../../lib/product-shop-links.mjs'
import { fail } from './helpers.mjs'

export function createScopeLookups({
  get,
  asyncDb,
  getCategoryScope,
  isProductInScope,
  conversationIsInScope,
}) {
  const agentExists = async (tenantId, id) =>
    id === null ||
    Boolean(await get('SELECT id FROM users WHERE tenant_id=? AND id=? AND active=1', tenantId, id))
  const teamExists = async (tenantId, id) =>
    id === null ||
    Boolean(await get('SELECT id FROM teams WHERE tenant_id=? AND id=? AND active=1', tenantId, id))
  const requireProductScope = async (actor, productId, sourceShopId, scopeInput = null) => {
    const [scope, product, links] = await Promise.all([
      scopeInput ? Promise.resolve(scopeInput) : getCategoryScope(actor),
      get(
        'SELECT category,sub_category FROM inventory_skus WHERE tenant_id=? AND id=? AND active=1 AND price_known=1',
        actor.tenantId,
        productId,
      ),
      productShopLinksAsync(asyncDb, actor.tenantId, [productId]),
    ])
    if (!product) fail(404, 'NOT_FOUND', 'Sản phẩm không tồn tại hoặc chưa có giá bán.')
    const linkedShopIds = links.get(productId) ?? new Set()
    if (sourceShopId && !linkedShopIds.has(sourceShopId))
      fail(404, 'NOT_FOUND', 'Sản phẩm không thuộc TikTok Shop đã chọn.')
    if (!isProductInScope(scope, product, linkedShopIds))
      fail(404, 'NOT_FOUND', 'Sản phẩm không thuộc phạm vi Shop và danh mục được giao.')
  }
  const requireConversationScope = async (actor, row) => {
    const scope = await getCategoryScope(actor)
    if (!(await conversationIsInScope(scope, row, actor.tenantId)))
      fail(404, 'NOT_FOUND', 'Không tìm thấy hội thoại.')
  }
  return { requireConversationScope, agentExists, teamExists, requireProductScope }
}
