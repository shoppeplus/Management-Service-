import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { productVisibilityAsync } from '../../lib/product-visibility.mjs'
import { parseWarrantyAgingQuery } from './schema.mjs'
import { createWarrantyAgingRepository } from './repository.mjs'

const DAY_MS = 86400000

function classify(endAt, receivedAt, now, config) {
  const end = Date.parse(endAt)
  const received = Date.parse(receivedAt)
  const daysRemaining = Math.ceil((end - now) / DAY_MS)
  const percentRemaining =
    end <= received ? 0 : Math.max(0, Math.min(100, ((end - now) / (end - received)) * 100))
  const level =
    daysRemaining <= 0
      ? 'expired'
      : daysRemaining <= config.warrantyCriticalDays
        ? 'critical'
        : daysRemaining <= config.warrantyWarningDays ||
            percentRemaining <= config.warrantyWarningPercent
          ? 'warning'
          : 'ok'
  return { daysRemaining, percentRemaining, level }
}

export function createWarrantyAgingService(db) {
  const asyncDb = createAsyncDatabase(db)
  const repository = createWarrantyAgingRepository(asyncDb)

  return {
    async list(actor, input = {}) {
      const filters = parseWarrantyAgingQuery(input)
      if (!actor?.tenantId || !actor?.userId)
        throw new DomainError(401, 'UNAUTHENTICATED', 'Cần đăng nhập để xem cảnh báo bảo hành.')
      const [activeUser, tenant] = await Promise.all([
        repository.activeUser(actor.tenantId, actor.userId),
        repository.tenant(actor.tenantId),
      ])
      if (!activeUser)
        throw new DomainError(403, 'FORBIDDEN', 'Người dùng không thuộc doanh nghiệp này.')
      if (!tenant) throw new DomainError(404, 'TENANT_NOT_FOUND', 'Doanh nghiệp không tồn tại.')
      const config = JSON.parse(tenant.config_json)
      if (config.inventoryEnabled === false)
        throw new DomainError(403, 'MODULE_DISABLED', 'Phân hệ kho đang tắt.')
      const thresholds = {
        warrantyCriticalDays: config.warrantyCriticalDays ?? 15,
        warrantyWarningDays: config.warrantyWarningDays ?? 60,
        warrantyWarningPercent: config.warrantyWarningPercent ?? 20,
      }
      const [{ visible }, lots, serials] = await Promise.all([
        productVisibilityAsync(asyncDb, actor),
        repository.lots(actor.tenantId, filters),
        repository.serials(actor.tenantId, filters),
      ])
      const now = Date.now()
      const items = [
        ...lots.map((row) => {
          const item = {
            itemType: 'lot',
            lotId: row.lot_id,
            serialId: null,
            serialNumber: null,
            skuId: row.sku_id,
            sku: row.sku,
            name: row.name,
            category: row.category,
            subCategory: row.sub_category,
            warehouseId: row.warehouse_id,
            warehouseName: row.warehouse_name,
            locationId: row.location_id,
            locationName: row.location_name,
            receivedAt: row.received_at,
            isEstimatedDate: row.provenance === 'backfill_estimated',
            warrantyMonths: row.warranty_months,
            warrantyEndsAt: row.warranty_ends_at,
            quantityRemaining: row.quantity_remaining,
            totalSkuOnHand: row.total_sku_on_hand,
          }
          return {
            ...item,
            ...classify(item.warrantyEndsAt, item.receivedAt, now, thresholds),
            product: row,
          }
        }),
        ...serials.map((row) => {
          const item = {
            itemType: 'serial',
            lotId: null,
            serialId: row.serial_id,
            serialNumber: row.serial_number,
            skuId: row.sku_id,
            sku: row.sku,
            name: row.name,
            category: row.category,
            subCategory: row.sub_category,
            warehouseId: row.warehouse_id,
            warehouseName: row.warehouse_name,
            locationId: row.location_id,
            locationName: row.location_name,
            receivedAt: row.received_at,
            isEstimatedDate: false,
            warrantyMonths: row.warranty_months,
            warrantyEndsAt: row.warranty_ends_at,
            quantityRemaining: 1,
            totalSkuOnHand: row.total_sku_on_hand,
          }
          return {
            ...item,
            ...classify(item.warrantyEndsAt, item.receivedAt, now, thresholds),
            product: row,
          }
        }),
      ]
        .filter((item) => visible(item.product))
        .map((entry) => {
          const item = { ...entry }
          delete item.product
          return item
        })
        .sort(
          (left, right) =>
            left.warrantyEndsAt.localeCompare(right.warrantyEndsAt) ||
            left.receivedAt.localeCompare(right.receivedAt) ||
            (left.lotId ?? left.serialId).localeCompare(right.lotId ?? right.serialId),
        )
      const summary = {
        expiredLotCount: 0,
        criticalLotCount: 0,
        warningLotCount: 0,
        expiredUnits: 0,
        criticalUnits: 0,
        warningUnits: 0,
        badgeCount: 0,
      }
      for (const item of items) {
        if (item.level === 'ok') continue
        const key = item.level
        summary[`${key}LotCount`] += 1
        summary[`${key}Units`] += item.quantityRemaining
      }
      summary.badgeCount = summary.expiredLotCount + summary.criticalLotCount
      const result = {
        items: items
          .filter((item) => !filters.level || item.level === filters.level)
          .slice(0, filters.limit),
        summary,
      }
      return result
    },
  }
}
