import { describe, expect, it } from 'vitest'
import {
  evaluateLineStock,
  getWarehouseStockAvailability,
  stockOptionSuffix,
} from './orderStockStatus'

describe('orderStockStatus helpers', () => {
  it('evaluates partial shortage when requested exceeds available stock (e.g. 10 in stock, 20 ordered)', () => {
    expect(evaluateLineStock(10, 20)).toEqual({
      level: 'partial_shortage',
      available: 10,
      requested: 20,
      reservable: 10,
      shortage: 10,
    })
  })

  it('evaluates out_of_stock, low_stock, and in_stock levels accurately', () => {
    expect(evaluateLineStock(0, 5)).toMatchObject({
      level: 'out_of_stock',
      reservable: 0,
      shortage: 5,
    })
    expect(evaluateLineStock(3, 2, 5)).toMatchObject({
      level: 'low_stock',
      reservable: 2,
      shortage: 0,
    })
    expect(evaluateLineStock(15, 5, 5)).toMatchObject({
      level: 'in_stock',
      reservable: 5,
      shortage: 0,
    })
  })

  it('aggregates warehouse balances and formats option suffixes', () => {
    const balances = [
      {
        warehouseId: 'wh-1',
        locationId: 'loc-1',
        skuId: 'sku-1',
        onHand: 12,
        reserved: 2,
        damaged: 0,
        warranty: 0,
        available: 10,
        inventoryValue: 1200000,
        averageCost: 100000,
        updatedAt: '2026-12-31T00:00:00Z',
      },
      {
        warehouseId: 'wh-2',
        locationId: 'loc-2',
        skuId: 'sku-1',
        onHand: 5,
        reserved: 0,
        damaged: 0,
        warranty: 0,
        available: 5,
        inventoryValue: 500000,
        averageCost: 100000,
        updatedAt: '2026-12-31T00:00:00Z',
      },
    ]
    expect(getWarehouseStockAvailability(balances, 'wh-1', 'sku-1')).toEqual({
      onHand: 12,
      reserved: 2,
      available: 10,
    })
    const t = (vi: string) => vi
    expect(stockOptionSuffix(10, t)).toBe(' · Còn 10')
    expect(stockOptionSuffix(0, t)).toBe(' · Hết hàng (0)')
  })
})
