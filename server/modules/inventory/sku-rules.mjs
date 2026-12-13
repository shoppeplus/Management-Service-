import { DomainError } from '../../database.mjs'
import { categoryAliases, normalizeCategory, tenantCategories } from '../../lib/category-scope.mjs'
import { defaultCategories } from '../../lib/default-product-categories.mjs'

export function checkSkuCategory(db, tenantId, sku) {
  const rows = tenantCategories(db, tenantId)
  const categories = rows.length ? rows : defaultCategories
  const lookup = (value) =>
    categories.find((row) => categoryAliases(row).includes(normalizeCategory(value)))
  const category = lookup(sku.category)
  const child = lookup(sku.sub_category)
  const activeBranch = (node) =>
    !node ||
    (node.active && (!node.parentId || categories.find((row) => row.id === node.parentId)?.active))
  if (!activeBranch(category) || !activeBranch(child))
    throw new DomainError(409, 'CATEGORY_INACTIVE', 'Danh mục đã ngừng hoạt động.')
  if (child && (!child.parentId || (sku.category && child.parentId !== category?.id)))
    throw new DomainError(422, 'INVALID_CATEGORY', 'Danh mục con không thuộc ngành hàng đã chọn.')
}

export function checkFulfillmentChange(db, tenantId, sku, mode) {
  if (mode === sku.fulfillment_mode) return
  if (sku.fulfillment_mode !== 'bundle' && mode !== 'bundle') return
  const column = mode === 'bundle' ? 'component_sku_id' : 'bundle_sku_id'
  const linked = db
    .prepare(`SELECT 1 FROM sku_bundle_components WHERE tenant_id = ? AND ${column} = ? LIMIT 1`)
    .get(tenantId, sku.id)
  if (linked)
    throw new DomainError(409, 'BUNDLE_IN_USE', 'Cần gỡ định mức liên quan trước khi đổi loại SKU.')
}
