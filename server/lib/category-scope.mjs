import { defaultCategories } from './default-product-categories.mjs'

export const normalizeCategory = (category) =>
  category
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .trim()
    .toLowerCase()

export const categoryAliases = (row) =>
  [row.id, row.code, row.name, row.englishName].filter(Boolean).map(normalizeCategory)

const TENANT_CATEGORIES_SQL = `SELECT id, code, name, english_name AS englishName, parent_id AS parentId,
    sort_order AS sortOrder, active FROM product_categories WHERE tenant_id = ? ORDER BY sort_order, code`

export async function tenantCategoriesAsync(asyncDb, tenantId) {
  return asyncDb.prepare(TENANT_CATEGORIES_SQL).all(tenantId)
}

// Expand downward only. A grant to one child never grants its siblings.
export function expandCategoryScope(allowed, nodes) {
  const expanded = new Set(allowed)
  const granted = new Set(
    nodes
      .filter((node) => categoryAliases(node).some((alias) => allowed.has(alias)))
      .map((node) => node.id),
  )
  for (const node of nodes) {
    if (granted.has(node.id) || granted.has(node.parentId))
      for (const alias of categoryAliases(node)) expanded.add(alias)
  }
  return expanded
}

export async function tenantProductCategoriesAsync(asyncDb, tenantId, labels) {
  const nodes = labels.length ? await tenantCategoriesAsync(asyncDb, tenantId) : []
  return expandCategoryScope(
    new Set(labels.map(normalizeCategory)),
    nodes.length ? nodes : defaultCategories,
  )
}

export function isProductCategoryInScope(category, allowedCategories) {
  return (
    typeof category === 'string' &&
    expandCategoryScope(allowedCategories, defaultCategories).has(normalizeCategory(category))
  )
}

export function matchesProductScope(product, expanded) {
  return [product.category, product.subCategory ?? product.sub_category].some(
    (value) => typeof value === 'string' && value.trim() && expanded.has(normalizeCategory(value)),
  )
}
