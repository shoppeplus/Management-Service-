import { DomainError } from '../../database.mjs'
import { publicPresentation } from '../../product-presentation.mjs'
import { parseQuotationCatalogFilters } from './schema.mjs'
import { createQuotationCatalogRepository } from './repository.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export function createQuotationCatalog(db) {
  const repo = createQuotationCatalogRepository(db)

  return {
    load(actor, filters = {}) {
      if (!actor || typeof actor.tenantId !== 'string' || typeof actor.userId !== 'string')
        fail(401, 'UNAUTHENTICATED', 'Cần đăng nhập kho để lấy dữ liệu báo giá.')
      const parsed = parseQuotationCatalogFilters(filters)
      db.exec('BEGIN')
      try {
        const user = repo.getActiveUser(actor.tenantId, actor.userId)
        if (!user || (actor.role !== undefined && actor.role !== user.role))
          fail(403, 'FORBIDDEN', 'Người dùng không có quyền truy cập dữ liệu doanh nghiệp này.')
        const tenant = repo.getTenant(actor.tenantId)
        if (!tenant || JSON.parse(tenant.config_json).inventoryEnabled === false)
          fail(403, 'MODULE_DISABLED', 'Phân hệ kho đang tắt; không thể lấy dữ liệu báo giá.')
        const warehouses = repo.listActiveWarehouses(actor.tenantId)
        const warehouseId = parsed.warehouseId ?? null
        if (warehouseId && !warehouses.some((warehouse) => warehouse.id === warehouseId))
          fail(404, 'NOT_FOUND', 'Kho không tồn tại hoặc đã ngừng hoạt động trong doanh nghiệp.')
        const balances = repo.listAvailableBalances(actor.tenantId, warehouseId)
        const availability = new Map(balances.map((row) => [row.sku_id, row.available]))
        const products = repo.listActiveProducts(actor.tenantId).map((row) => {
          const stock = availability.get(row.id) ?? 0
          if (!Number.isSafeInteger(stock) || stock < 0)
            fail(422, 'AMOUNT_OVERFLOW', 'Tồn khả dụng vượt giới hạn số nguyên an toàn.')
          return {
            id: row.id,
            sku: row.sku,
            name: row.name,
            category: row.category,
            unit: row.unit,
            price: row.price_known ? row.price : null,
            stock,
            warrantyMonths: row.warranty_months,
            ...publicPresentation(JSON.parse(row.metadata_json)),
          }
        })
        const result = {
          tenant: { id: tenant.id, name: tenant.name },
          actor: { userId: actor.userId, role: user.role },
          warehouses,
          warehouseId,
          asOf: new Date().toISOString(),
          products,
        }
        db.exec('COMMIT')
        return result
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
  }
}
