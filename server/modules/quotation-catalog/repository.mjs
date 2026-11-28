export function createQuotationCatalogRepository(db) {
  return {
    getActiveUser(tenantId, userId) {
      return db
        .prepare('SELECT role FROM users WHERE tenant_id=? AND id=? AND active=1')
        .get(tenantId, userId)
    },
    getTenant(tenantId) {
      return db.prepare('SELECT id,name,config_json FROM tenants WHERE id=?').get(tenantId)
    },
    listActiveWarehouses(tenantId) {
      return db
        .prepare(
          'SELECT id,code,name FROM warehouses WHERE tenant_id=? AND active=1 ORDER BY name,id',
        )
        .all(tenantId)
    },
    listAvailableBalances(tenantId, warehouseId) {
      return db
        .prepare(
          `SELECT b.sku_id,SUM(b.on_hand-b.reserved-b.damaged-b.warranty) AS available
           FROM balances b JOIN warehouses w ON w.tenant_id=b.tenant_id AND w.id=b.warehouse_id AND w.active=1
           WHERE b.tenant_id=? AND (? IS NULL OR b.warehouse_id=?) GROUP BY b.sku_id`,
        )
        .all(tenantId, warehouseId, warehouseId)
    },
    listActiveProducts(tenantId) {
      return db
        .prepare(
          'SELECT id,sku,name,category,unit,price,price_known,metadata_json,warranty_months FROM inventory_skus WHERE tenant_id=? AND active=1 ORDER BY name,id',
        )
        .all(tenantId)
    },
  }
}
