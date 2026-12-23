import { productShopLinksAsync } from './product-shop-links.mjs'
import { getCategoryScopeAsync, isProductInScope } from './business-data-scope-async.mjs'

export function canViewInventoryCost(role, permissions) {
  return (
    ['owner', 'admin', 'accountant'].includes(role) ||
    permissions.includes('purchaseOrder.approve') ||
    permissions.includes('config.update')
  )
}

export const hasProductScope = (role) => ['manager', 'staff', 'viewer'].includes(role)

export async function productVisibilityAsync(asyncDb, actor, links) {
  if (!hasProductScope(actor.role)) return { visible: () => true, visibleShop: () => true }
  const [shops, scope] = await Promise.all([
    links ? Promise.resolve(links) : productShopLinksAsync(asyncDb, actor.tenantId),
    getCategoryScopeAsync(asyncDb, actor),
  ])
  return {
    visible: (sku) => isProductInScope(scope, sku, shops.get(sku.id) ?? new Set()),
    visibleShop: (id) => scope.shopIds.has(id),
  }
}
