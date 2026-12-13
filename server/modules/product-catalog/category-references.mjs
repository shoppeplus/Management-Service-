import { categoryAliases, normalizeCategory } from '../../lib/category-scope.mjs'

// Older SKUs and scope grants store labels. Keep them attached to the same node after an edit.
export function updateCategoryReferences(db, tenantId, previous, next, nodes) {
  const removed = new Set(categoryAliases(previous))
  for (const alias of categoryAliases(next)) removed.delete(alias)
  const moved = previous.parentId !== next.parentId
  if (!removed.size && !moved) return
  const priorAliases = new Set(categoryAliases(previous))
  const products = db
    .prepare('SELECT id,category,sub_category FROM inventory_skus WHERE tenant_id = ?')
    .all(tenantId)
  const update = db.prepare(
    'UPDATE inventory_skus SET category=?, sub_category=? WHERE tenant_id = ? AND id=?',
  )
  for (const row of products) {
    const category = normalizeCategory(row.category)
    const sub = normalizeCategory(row.sub_category)
    let parentName = removed.has(category) ? next.name : row.category
    let childName = removed.has(sub) ? next.name : row.sub_category
    if (moved && priorAliases.has(sub)) {
      parentName = nodes.find((node) => node.id === next.parentId)?.name ?? next.name
      childName = next.parentId ? next.name : ''
    }
    if (parentName !== row.category || childName !== row.sub_category)
      update.run(parentName, childName, tenantId, row.id)
  }

  if (!removed.size) return
  for (const [table, ownerKey] of [
    ['user_product_scopes', 'user_id'],
    ['channel_connection_categories', 'connection_id'],
    ['tiktokshop_account_categories', 'shop_id'],
  ]) {
    const grants = db
      .prepare(`SELECT ${ownerKey} AS owner,category FROM ${table} WHERE tenant_id = ?`)
      .all(tenantId)
    for (const grant of grants) {
      if (!removed.has(normalizeCategory(grant.category))) continue
      // IDs are stable and fit the length limit on channel scope labels.
      const sameGrant = db
        .prepare(`SELECT 1 FROM ${table} WHERE tenant_id = ? AND ${ownerKey}=? AND category=?`)
        .get(tenantId, grant.owner, next.id)
      if (sameGrant)
        db.prepare(`DELETE FROM ${table} WHERE tenant_id = ? AND ${ownerKey}=? AND category=?`).run(
          tenantId,
          grant.owner,
          grant.category,
        )
      else
        db.prepare(
          `UPDATE ${table} SET category=? WHERE tenant_id = ? AND ${ownerKey}=? AND category=?`,
        ).run(next.id, tenantId, grant.owner, grant.category)
    }
  }
}
