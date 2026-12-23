import { createAsyncDatabase } from '../../lib/async-database.mjs'

export function createMarketplaceInventoryRepository(db, tenantId) {
  const asyncDb = createAsyncDatabase(db)
  const get = (sql, ...values) => asyncDb.prepare(sql).get(tenantId, ...values)
  const all = (sql, ...values) => asyncDb.prepare(sql).all(tenantId, ...values)

  return {
    shops() {
      return all(
        'SELECT shop_id AS shopId,shop_name AS shopName FROM tiktokshop_shop_registry WHERE tenant_id=? ORDER BY LOWER(shop_name),shop_id',
      )
    },
    warehouse(id) {
      return get('SELECT id,name FROM warehouses WHERE tenant_id=? AND id=? AND active=1', id)
    },
    bootstrapVariants() {
      return all(
        `SELECT c.shop_id AS shopId,c.product_id AS productId,c.external_sku_id AS externalSkuId,
          c.seller_sku AS sellerSku,p.title,st.remote_quantity AS remoteQuantity,
          st.remote_price_vnd AS remotePriceVnd
         FROM tiktokshop_catalog_skus c
         JOIN tiktokshop_catalog_products p ON p.tenant_id=c.tenant_id
           AND p.shop_id=c.shop_id AND p.product_id=c.product_id
         LEFT JOIN tiktokshop_sku_stocks st ON st.tenant_id=c.tenant_id
           AND st.shop_id=c.shop_id AND st.product_id=c.product_id
           AND st.external_sku_id=c.external_sku_id
         WHERE c.tenant_id=? AND c.internal_sku_id IS NULL
         ORDER BY LOWER(c.seller_sku),c.shop_id,c.product_id,c.external_sku_id`,
      )
    },
    policies() {
      return all(
        `SELECT p.shop_id AS shopId,p.sync_mode AS syncMode,
          p.default_warehouse_id AS defaultWarehouseId,p.safety_buffer AS safetyBuffer,
          p.allocation_percent AS allocationPercent,p.updated_at AS updatedAt
         FROM tiktokshop_inventory_policies p WHERE p.tenant_id=?`,
      )
    },
    mappedVariants() {
      return all(
        `SELECT c.shop_id AS shopId,c.product_id AS productId,c.external_sku_id AS externalSkuId,
          c.seller_sku AS sellerSku,st.remote_quantity AS remoteQuantity,
          st.remote_price_vnd AS remotePriceVnd,st.synced_at AS syncedAt,
          s.id AS skuId,s.sku,s.name,s.category,s.sub_category AS subCategory,
          s.price,s.cost,s.reorder_point AS reorderPoint,s.max_stock AS maxStock
         FROM tiktokshop_catalog_skus c
         JOIN inventory_skus s ON s.tenant_id=c.tenant_id AND s.id=c.internal_sku_id
         LEFT JOIN tiktokshop_sku_stocks st ON st.tenant_id=c.tenant_id
           AND st.shop_id=c.shop_id AND st.product_id=c.product_id
           AND st.external_sku_id=c.external_sku_id
         WHERE c.tenant_id=? ORDER BY c.shop_id,LOWER(s.sku),c.external_sku_id`,
      )
    },
    availableByWarehouse(warehouseId) {
      const warehouseFilter = warehouseId ? ' AND warehouse_id=?' : ''
      return all(
        `SELECT sku_id AS skuId,SUM(on_hand-reserved-damaged-warranty) AS available
         FROM balances WHERE tenant_id=?${warehouseFilter} GROUP BY sku_id`,
        ...(warehouseId ? [warehouseId] : []),
      )
    },
    catalogSku(shopId, productId, externalSkuId) {
      return get(
        `SELECT internal_sku_id AS internalSkuId FROM tiktokshop_catalog_skus
         WHERE tenant_id=? AND shop_id=? AND product_id=? AND external_sku_id=?`,
        shopId,
        productId,
        externalSkuId,
      )
    },
    timestamp() {
      return new Date().toISOString()
    },
    insertPolicy(policy) {
      return asyncDb
        .prepare(
          `INSERT INTO tiktokshop_inventory_policies(
          tenant_id,shop_id,sync_mode,default_warehouse_id,safety_buffer,allocation_percent,updated_at
        ) VALUES(?,?,?,?,?,?,?)
        ON CONFLICT(tenant_id,shop_id) DO UPDATE SET
          sync_mode=excluded.sync_mode,default_warehouse_id=excluded.default_warehouse_id,
          safety_buffer=excluded.safety_buffer,allocation_percent=excluded.allocation_percent,
          updated_at=excluded.updated_at`,
        )
        .run(
          tenantId,
          policy.shopId,
          policy.syncMode,
          policy.defaultWarehouseId,
          policy.safetyBuffer,
          policy.allocationPercent,
          policy.updatedAt,
        )
    },
  }
}
