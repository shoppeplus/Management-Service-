import { transaction, DomainError } from '../../database.mjs'
import { matchesProductScope, tenantProductCategories } from '../../lib/category-scope.mjs'

export function setProductShop(db, actor, skuId, shopId, linked) {
  if (!['admin', 'owner'].includes(actor.role))
    throw new DomainError(403, 'FORBIDDEN', 'Chỉ quản trị viên được gán shop.')
  return transaction(db, () => {
    const tenant = actor.tenantId
    const sku = db
      .prepare(
        'SELECT category,sub_category,active,price_known FROM inventory_skus WHERE tenant_id=? AND id=?',
      )
      .get(tenant, skuId)
    if (
      !sku ||
      !db
        .prepare('SELECT 1 FROM tiktokshop_accounts WHERE tenant_id=? AND shop_id=?')
        .get(tenant, shopId)
    )
      throw new DomainError(404, 'NOT_FOUND', 'Không tìm thấy SKU hoặc shop đã kết nối.')
    if (linked) {
      const labels = db
        .prepare(
          'SELECT category FROM tiktokshop_account_categories WHERE tenant_id=? AND shop_id=?',
        )
        .all(tenant, shopId)
      if (
        !sku.active ||
        !sku.price_known ||
        !matchesProductScope(
          sku,
          tenantProductCategories(
            db,
            tenant,
            labels.map((row) => row.category),
          ),
        )
      )
        throw new DomainError(
          422,
          'INVALID_PRODUCT',
          'SKU phải đang kinh doanh, có giá và thuộc ngành hàng của shop.',
        )
      db.prepare(
        'INSERT INTO tiktokshop_product_assignments (tenant_id,shop_id,sku_id,assigned_by,created_at) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING',
      ).run(tenant, shopId, skuId, actor.userId, new Date().toISOString())
    } else {
      db.prepare(
        'DELETE FROM tiktokshop_product_assignments WHERE tenant_id=? AND shop_id=? AND sku_id=?',
      ).run(tenant, shopId, skuId)
      db.prepare(
        'UPDATE tiktokshop_catalog_skus SET internal_sku_id=NULL WHERE tenant_id=? AND shop_id=? AND internal_sku_id=?',
      ).run(tenant, shopId, skuId)
    }
    return { skuId, shopId, linked }
  })
}
