import { defaultCategories } from '../../lib/default-product-categories.mjs'
import { tenantCategoriesAsync } from '../../lib/category-scope.mjs'

const SQL = {
  insertCategory: `INSERT INTO product_categories
    (tenant_id,id,parent_id,code,name,english_name,sort_order,active,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?)`,
  updateCategory: `UPDATE product_categories SET parent_id=?,code=?,name=?,english_name=?,sort_order=?,active=?,updated_at=?
    WHERE tenant_id = ? AND id = ?`,
  activeSkuCategories:
    'SELECT category,sub_category FROM inventory_skus WHERE tenant_id = ? AND active=1',
  skus: `SELECT id,sku,name,category,product_id AS productId,reorder_point AS reorderPoint,warranty_months AS warrantyMonths,metadata_json AS metadata,sub_category AS subCategory,fulfillment_mode AS fulfillmentMode,
    price,price_known AS priceKnown,cost,active,unit FROM inventory_skus WHERE tenant_id = ? ORDER BY sku`,
  balances: `SELECT sku_id AS skuId,SUM(on_hand) AS onHand,SUM(reserved) AS reserved,
    SUM(damaged+warranty) AS quarantinedOrDamaged,SUM(on_hand-reserved-damaged-warranty) AS available
    FROM balances WHERE tenant_id = ? GROUP BY sku_id`,
  components: `SELECT bundle_sku_id AS bundleSkuId, component_sku_id AS componentSkuId, quantity
    FROM sku_bundle_components WHERE tenant_id = ? ORDER BY bundle_sku_id,component_sku_id`,
  deleteComponents: 'DELETE FROM sku_bundle_components WHERE tenant_id = ? AND bundle_sku_id = ?',
  insertComponent:
    'INSERT INTO sku_bundle_components (tenant_id,bundle_sku_id,component_sku_id,quantity) VALUES (?,?,?,?)',
}

export function createAsyncCatalogRepository(asyncDb, tenantId) {
  const all = (sql) => asyncDb.prepare(sql).all(tenantId)
  const insertCategory = async (row) => {
    const time = new Date().toISOString()
    await asyncDb
      .prepare(SQL.insertCategory)
      .run(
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
  const ensureSeeded = async () => {
    const exists = await asyncDb
      .prepare('SELECT 1 FROM product_categories WHERE tenant_id = ? LIMIT 1')
      .get(tenantId)
    if (!exists) {
      for (const row of defaultCategories) await insertCategory(row)
    }
  }
  return {
    ensureSeeded,
    async categories() {
      await ensureSeeded()
      const rows = await tenantCategoriesAsync(asyncDb, tenantId)
      return rows.map((row) => ({ ...row, active: Boolean(row.active) }))
    },
    insertCategory,
    async updateCategory(row) {
      await asyncDb
        .prepare(SQL.updateCategory)
        .run(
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
    activeSkuCategories: () => all(SQL.activeSkuCategories),
    skus: () => all(SQL.skus),
    balances: () => all(SQL.balances),
    components: () => all(SQL.components),
    async replaceComponents(id, components) {
      await asyncDb.prepare(SQL.deleteComponents).run(tenantId, id)
      const insert = asyncDb.prepare(SQL.insertComponent)
      for (const item of components) {
        await insert.run(tenantId, id, item.componentSkuId, item.quantity)
      }
    },
  }
}
