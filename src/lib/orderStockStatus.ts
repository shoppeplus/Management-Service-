import type { InventorySnapshot } from '../types/inventory'

export type OrderStockLevel = 'in_stock' | 'low_stock' | 'partial_shortage' | 'out_of_stock'

export interface StockAvailability {
  onHand: number
  reserved: number
  available: number
}

export interface LineStockEvaluation {
  level: OrderStockLevel
  available: number
  requested: number
  reservable: number
  shortage: number
}

export function getWarehouseStockAvailability(
  balances: readonly InventorySnapshot['balances'][number][],
  warehouseId: string,
  skuId: string,
  locationId = '',
): StockAvailability {
  let onHand = 0
  let reserved = 0
  let available = 0
  for (const balance of balances) {
    if (warehouseId && balance.warehouseId !== warehouseId) continue
    if (balance.skuId !== skuId) continue
    if (locationId && balance.locationId !== locationId) continue
    onHand += balance.onHand
    reserved += balance.reserved
    available += balance.available
  }
  return { onHand, reserved, available: Math.max(0, available) }
}

export function evaluateLineStock(
  available: number,
  requested: number,
  reorderPoint = 0,
): LineStockEvaluation {
  const safeAvailable = Math.max(0, Math.trunc(available))
  const safeRequested = Number.isSafeInteger(requested) && requested > 0 ? requested : 1
  const reservable = Math.min(safeAvailable, safeRequested)
  const shortage = Math.max(0, safeRequested - safeAvailable)
  if (safeAvailable === 0) {
    return {
      level: 'out_of_stock',
      available: 0,
      requested: safeRequested,
      reservable: 0,
      shortage: safeRequested,
    }
  }
  if (shortage > 0) {
    return {
      level: 'partial_shortage',
      available: safeAvailable,
      requested: safeRequested,
      reservable,
      shortage,
    }
  }
  if (reorderPoint > 0 && safeAvailable <= reorderPoint) {
    return {
      level: 'low_stock',
      available: safeAvailable,
      requested: safeRequested,
      reservable,
      shortage: 0,
    }
  }
  return {
    level: 'in_stock',
    available: safeAvailable,
    requested: safeRequested,
    reservable,
    shortage: 0,
  }
}

export function stockOptionSuffix(
  available: number | null,
  t: (vi: string, en: string) => string,
): string {
  if (available === null) return ''
  return available > 0
    ? t(` · Còn ${available}`, ` · ${available} in stock`)
    : t(' · Hết hàng (0)', ' · Out of stock (0)')
}
