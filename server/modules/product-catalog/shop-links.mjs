import { hasAdminCapabilityAsync } from '../../access-control.mjs'
import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { matchesProductScope, tenantProductCategoriesAsync } from '../../lib/category-scope.mjs'

export async function setProductShop(db, actor, skuId, shopId, linked) {
  const asyncDb = createAsyncDatabase(db)
  if (!(await hasAdminCapabilityAsync(asyncDb, actor, 'catalog.manage')))
    throw new DomainError(403, 'FORBIDDEN', 'Chỉ quản trị viên được gán shop.')
  return asyncDb.tenantWriter(actor.tenantId).transaction(async (tx) => {
    const tenant = actor.tenantId
    const [sku, shop] = await Promise.all([
      tx
        .prepare(
          'SELECT category,sub_category,active,price_known FROM inventory_skus WHERE tenant_id=? AND id=?',
        )
        .get(tenant, skuId),
      tx
        .prepare('SELECT 1 FROM tiktokshop_accounts WHERE tenant_id=? AND shop_id=?')
        .get(tenant, shopId),
    ])
    if (!sku || !shop)
      throw new DomainError(404, 'NOT_FOUND', 'Không tìm thấy SKU hoặc shop đã kết nối.')
    if (linked) {
      const labels = await tx
        .prepare(
          'SELECT category FROM tiktokshop_account_categories WHERE tenant_id=? AND shop_id=?',
        )
        .all(tenant, shopId)
      const allowedCategories = await tenantProductCategoriesAsync(
        tx,
        tenant,
        labels.map((row) => row.category),
      )
      if (!sku.active || !sku.price_known || !matchesProductScope(sku, allowedCategories))
        throw new DomainError(
          422,
          'INVALID_PRODUCT',
          'SKU phải đang kinh doanh, có giá và thuộc ngành hàng của shop.',
        )
      await tx
        .prepare(
          'INSERT INTO tiktokshop_product_assignments (tenant_id,shop_id,sku_id,assigned_by,created_at) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING',
        )
        .run(tenant, shopId, skuId, actor.userId, new Date().toISOString())
    } else {
      await tx
        .prepare(
          'DELETE FROM tiktokshop_product_assignments WHERE tenant_id=? AND shop_id=? AND sku_id=?',
        )
        .run(tenant, shopId, skuId)
      await tx
        .prepare(
          'UPDATE tiktokshop_catalog_skus SET internal_sku_id=NULL WHERE tenant_id=? AND shop_id=? AND internal_sku_id=?',
        )
        .run(tenant, shopId, skuId)
    }
    return { skuId, shopId, linked }
  })
}
