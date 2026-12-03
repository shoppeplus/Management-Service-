export function createIntegrationsRepository(db) {
  const activeWarehouseByTenant = db.prepare(
    'SELECT id FROM warehouses WHERE tenant_id=? AND id=? AND active=1',
  )
  const importedTikTokShopOrder = db.prepare(
    `SELECT sales_order_id FROM tiktokshop_order_imports
     WHERE tenant_id=? AND shop_id=? AND external_order_id=?`,
  )
  const mappedTikTokShopSku = db.prepare(
    `SELECT internal_sku_id FROM tiktokshop_catalog_skus
     WHERE tenant_id=? AND shop_id=? AND product_id=? AND external_sku_id=?`,
  )
  const salesOrderByRequest = db.prepare(
    `SELECT sales_order_id FROM sales_order_contexts
     WHERE tenant_id=? AND client_request_id=?`,
  )
  const customerByPhone = db.prepare(
    'SELECT id FROM customers WHERE tenant_id=? AND phone_normalized=?',
  )
  const insertTikTokShopOrderImport = db.prepare(
    `INSERT INTO tiktokshop_order_imports(
      tenant_id,shop_id,external_order_id,sales_order_id,imported_at
    ) VALUES(?,?,?,?,?)
    ON CONFLICT(tenant_id,shop_id,external_order_id) DO NOTHING`,
  )

  return {
    findActiveWarehouse(tenantId, warehouseId) {
      return activeWarehouseByTenant.get(tenantId, warehouseId) ?? null
    },
    findImportedTikTokShopOrder(tenantId, shopId, externalOrderId) {
      return importedTikTokShopOrder.get(tenantId, shopId, externalOrderId) ?? null
    },
    findTikTokShopSkuMapping(tenantId, shopId, productId, externalSkuId) {
      return mappedTikTokShopSku.get(tenantId, shopId, productId, externalSkuId) ?? null
    },
    findSalesOrderByRequest(tenantId, requestId) {
      return salesOrderByRequest.get(tenantId, requestId) ?? null
    },
    findCustomerByPhone(tenantId, normalizedPhone) {
      return customerByPhone.get(tenantId, normalizedPhone) ?? null
    },
    recordTikTokShopOrderImport({ tenantId, shopId, externalOrderId, salesOrderId, importedAt }) {
      return insertTikTokShopOrderImport.run(
        tenantId,
        shopId,
        externalOrderId,
        salesOrderId,
        importedAt,
      )
    },
  }
}
