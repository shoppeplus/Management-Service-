import { defaultCategories } from '../../lib/default-product-categories.mjs'
import { tenantCategories } from '../../lib/category-scope.mjs'

export function createCatalogRepository(db, tenantId) {
  const all = (sql) => db.prepare(sql).all(tenantId)
  const insertCategory = (row) => {
    const time = new Date().toISOString()
    db.prepare(
      `INSERT INTO product_categories
      (tenant_id,id,parent_id,code,name,english_name,sort_order,active,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      tenantId,
      row.id,
      row.parentId,
      row.code,
      row.name,
      row.englishName,
      row.sortOrder,
      Number(row.active),
      time,
      time,
    )
  }
  const ensureSeeded = () => {
    if (!db.prepare('SELECT 1 FROM product_categories WHERE tenant_id = ? LIMIT 1').get(tenantId))
      for (const row of defaultCategories) insertCategory(row)
  }
  return {
    ensureSeeded,
    categories() {
      ensureSeeded()
      return tenantCategories(db, tenantId).map((row) => ({ ...row, active: Boolean(row.active) }))
    },
    insertCategory,
    updateCategory(row) {
      db.prepare(
        `UPDATE product_categories SET parent_id=?,code=?,name=?,english_name=?,sort_order=?,active=?,updated_at=?
        WHERE tenant_id = ? AND id = ?`,
      ).run(
        row.parentId,
        row.code,
        row.name,
        row.englishName,
        row.sortOrder,
        Number(row.active),
        new Date().toISOString(),
        tenantId,
        row.id,
      )
    },
    activeSkuCategories: () =>
      all('SELECT category,sub_category FROM inventory_skus WHERE tenant_id = ? AND active=1'),
    skus: () =>
      all(`SELECT id,sku,name,category,product_id AS productId,reorder_point AS reorderPoint,warranty_months AS warrantyMonths,metadata_json AS metadata,sub_category AS subCategory,fulfillment_mode AS fulfillmentMode,
      price,price_known AS priceKnown,cost,active,unit FROM inventory_skus WHERE tenant_id = ? ORDER BY sku`),
    balances: () =>
      all(`SELECT sku_id AS skuId,SUM(on_hand) AS onHand,SUM(reserved) AS reserved,
      SUM(damaged+warranty) AS quarantinedOrDamaged,SUM(on_hand-reserved-damaged-warranty) AS available
      FROM balances WHERE tenant_id = ? GROUP BY sku_id`),
    components: () =>
      all(`SELECT bundle_sku_id AS bundleSkuId, component_sku_id AS componentSkuId, quantity
      FROM sku_bundle_components WHERE tenant_id = ? ORDER BY bundle_sku_id,component_sku_id`),
    replaceComponents(id, components) {
      db.prepare('DELETE FROM sku_bundle_components WHERE tenant_id = ? AND bundle_sku_id = ?').run(
        tenantId,
        id,
      )
      const insert = db.prepare(
        'INSERT INTO sku_bundle_components (tenant_id,bundle_sku_id,component_sku_id,quantity) VALUES (?,?,?,?)',
      )
      for (const item of components) insert.run(tenantId, id, item.componentSkuId, item.quantity)
    },
  }
}
