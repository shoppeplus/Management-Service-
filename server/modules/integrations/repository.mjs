import { createAsyncDatabase } from '../../lib/async-database.mjs'

export function createIntegrationsRepository(db) {
  const asyncDb = createAsyncDatabase(db)
  const activeWarehouseByTenant = asyncDb.prepare(
    'SELECT id FROM warehouses WHERE tenant_id=? AND id=? AND active=1',
  )
  const importedTikTokShopOrder = asyncDb.prepare(
    `SELECT sales_order_id FROM tiktokshop_order_imports
     WHERE tenant_id=? AND shop_id=? AND external_order_id=?`,
  )
  const mappedTikTokShopSku = asyncDb.prepare(
    `SELECT internal_sku_id FROM tiktokshop_catalog_skus
     WHERE tenant_id=? AND shop_id=? AND product_id=? AND external_sku_id=?`,
  )
  const salesOrderByRequest = asyncDb.prepare(
    `SELECT sales_order_id FROM sales_order_contexts
     WHERE tenant_id=? AND client_request_id=?`,
  )
  const customerByPhone = asyncDb.prepare(
    'SELECT id FROM customers WHERE tenant_id=? AND phone_normalized=?',
  )
  const insertTikTokShopOrderImport = asyncDb.prepare(
    `INSERT INTO tiktokshop_order_imports(
      tenant_id,shop_id,external_order_id,sales_order_id,imported_at
    ) VALUES(?,?,?,?,?)
    ON CONFLICT(tenant_id,shop_id,external_order_id) DO NOTHING`,
  )

  return {
    async findActiveWarehouse(tenantId, warehouseId) {
      return (await activeWarehouseByTenant.get(tenantId, warehouseId)) ?? null
    },
    async findImportedTikTokShopOrder(tenantId, shopId, externalOrderId) {
      return (await importedTikTokShopOrder.get(tenantId, shopId, externalOrderId)) ?? null
    },
    async findTikTokShopSkuMapping(tenantId, shopId, productId, externalSkuId) {
      return (await mappedTikTokShopSku.get(tenantId, shopId, productId, externalSkuId)) ?? null
    },
    async findSalesOrderByRequest(tenantId, requestId) {
      return (await salesOrderByRequest.get(tenantId, requestId)) ?? null
    },
    async findCustomerByPhone(tenantId, normalizedPhone) {
      return (await customerByPhone.get(tenantId, normalizedPhone)) ?? null
    },
    async recordTikTokShopOrderImport({
      tenantId,
      shopId,
      externalOrderId,
      salesOrderId,
      importedAt,
    }) {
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
