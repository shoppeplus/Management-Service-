import { productShopLinks } from './product-shop-links.mjs'
import { createBusinessDataScope } from './business-data-scope.mjs'

export function canViewInventoryCost(role, permissions) {
  return (
    ['owner', 'admin', 'accountant'].includes(role) ||
    permissions.includes('purchaseOrder.approve') ||
    permissions.includes('config.update')
  )
}

export const hasProductScope = (role) => ['manager', 'staff', 'viewer'].includes(role)

export function productVisibility(db, actor, links) {
  if (!hasProductScope(actor.role)) return { visible: () => true, visibleShop: () => true }
  const shops = links ?? productShopLinks(db, actor.tenantId)
  const { getCategoryScope, isProductInScope } = createBusinessDataScope(db)
  const scope = getCategoryScope(actor)
  return {
    visible: (sku) => isProductInScope(scope, sku, shops.get(sku.id) ?? new Set()),
    visibleShop: (id) => scope.shopIds.has(id),
  }
}
