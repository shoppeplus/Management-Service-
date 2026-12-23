import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'

export function createInventoryStagingRepository(db, tenantId) {
  const asyncDb = createAsyncDatabase(db)
  const get = (sql, ...values) => asyncDb.prepare(sql).get(tenantId, ...values)
  const all = (sql, ...values) => asyncDb.prepare(sql).all(tenantId, ...values)
  return {
    warehouse(id) {
      return get('SELECT * FROM warehouses WHERE tenant_id=? AND id=? AND active=1', id)
    },
    categories() {
      return all(
        'SELECT id,parent_id AS parentId,code,name,english_name AS englishName,active FROM product_categories WHERE tenant_id=? AND active=1',
      )
    },
    sku(code) {
      return get('SELECT * FROM inventory_skus WHERE tenant_id=? AND sku=? COLLATE NOCASE', code)
    },
    skuById(id) {
      return get('SELECT * FROM inventory_skus WHERE tenant_id=? AND id=?', id)
    },
    async balances(warehouseId, skuId) {
      const row = await get(
        'SELECT COALESCE(SUM(on_hand),0) AS onHand FROM balances WHERE tenant_id=? AND warehouse_id=? AND sku_id=?',
        warehouseId,
        skuId,
      )
      return row?.onHand ?? 0
    },
    stockLocations(warehouseId, skuId) {
      return all(
        `SELECT location_id AS locationId,on_hand AS onHand,reserved,damaged,warranty
        FROM balances WHERE tenant_id=? AND warehouse_id=? AND sku_id=?
        ORDER BY location_id`,
        warehouseId,
        skuId,
      )
    },
    async defaultLocation(warehouseId) {
      const row = await get(
        'SELECT id FROM locations WHERE tenant_id=? AND warehouse_id=? ORDER BY is_default DESC,id LIMIT 1',
        warehouseId,
      )
      return row?.id
    },
    async insertBatch(batch) {
      await asyncDb
        .prepare(
          `INSERT INTO inventory_import_batches
          (id,tenant_id,warehouse_id,file_name,import_mode,status,total_rows,valid_rows,warning_rows,note,
          created_by,created_at) VALUES (?,?,?,?,?,'pending_review',?,?,?,?,?,?)`,
        )
        .run(
          batch.id,
          tenantId,
          batch.warehouseId,
          batch.fileName,
          batch.importMode,
          batch.totalRows,
          batch.validRows,
          batch.warningRows,
          batch.note,
          batch.createdBy,
          batch.createdAt,
        )
    },
    async insertRow(row) {
      await asyncDb
        .prepare(
          `INSERT INTO inventory_import_batch_rows
          (id,tenant_id,batch_id,row_number,sku,payload_json,severity,warnings_json)
          VALUES (?,?,?,?,?,?,?,?)`,
        )
        .run(
          row.id,
          tenantId,
          row.batchId,
          row.rowNumber,
          row.sku,
          JSON.stringify(row.payload),
          row.severity,
          JSON.stringify(row.warnings),
        )
    },
    list() {
      return all(
        `SELECT b.*,COUNT(r.id) AS row_count FROM inventory_import_batches b
        LEFT JOIN inventory_import_batch_rows r ON r.tenant_id=b.tenant_id AND r.batch_id=b.id
        WHERE b.tenant_id=? GROUP BY b.tenant_id,b.id ORDER BY b.created_at DESC`,
      )
    },
    batch(id) {
      return get('SELECT * FROM inventory_import_batches WHERE tenant_id=? AND id=?', id)
    },
    rows(id) {
      return all(
        'SELECT * FROM inventory_import_batch_rows WHERE tenant_id=? AND batch_id=? ORDER BY row_number',
        id,
      )
    },
    async updateReview(id, status, reviewerId, reviewedAt, summary, reason = '') {
      await asyncDb
        .prepare(
          `UPDATE inventory_import_batches SET status=?,reviewed_by=?,reviewed_at=?,
          result_summary_json=?,rejection_reason=? WHERE tenant_id=? AND id=? AND status='pending_review'`,
        )
        .run(status, reviewerId, reviewedAt, JSON.stringify(summary), reason, tenantId, id)
    },
    async linkMarketplaceSkus(references, skuId, userId, createdAt) {
      const update = asyncDb.prepare(
        `UPDATE tiktokshop_catalog_skus SET internal_sku_id=?
         WHERE tenant_id=? AND shop_id=? AND product_id=? AND external_sku_id=?
           AND internal_sku_id IS NULL`,
      )
      const assign = asyncDb.prepare(
        `INSERT INTO tiktokshop_product_assignments(
          tenant_id,shop_id,sku_id,assigned_by,created_at
        ) VALUES(?,?,?,?,?) ON CONFLICT(tenant_id,shop_id,sku_id) DO NOTHING`,
      )
      for (const reference of references) {
        const result = await update.run(
          skuId,
          tenantId,
          reference.shopId,
          reference.productId,
          reference.externalSkuId,
        )
        if (result.changes !== 1)
          throw new DomainError(
            409,
            'TIKTOK_SHOP_SKU_ALREADY_MAPPED',
            'SKU TikTok Shop đã được liên kết trong một thao tác khác.',
          )
        await assign.run(tenantId, reference.shopId, skuId, userId, createdAt)
      }
    },
  }
}
