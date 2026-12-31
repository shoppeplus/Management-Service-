import { describe, expect, it } from 'vitest'
import { duplicateLineIndexes, mergeOrderProductLines, mergeSalesOrderLines } from './orderLines'

describe('orderLines helpers', () => {
  it('detects duplicate non-empty product or SKU indexes', () => {
    expect([...duplicateLineIndexes(['', 'sku-1', '', 'sku-2', 'sku-1'])]).toEqual([4])
  })

  it('merges duplicate product lines while preserving order and enforcing max quantity', () => {
    expect(
      mergeOrderProductLines([
        { productId: 'sku-a', quantity: 2 },
        { productId: 'sku-b', quantity: 1 },
        { productId: 'sku-a', quantity: 3 },
      ]),
    ).toEqual({
      ok: true,
      mergedCount: 1,
      items: [
        { productId: 'sku-a', quantity: 5 },
        { productId: 'sku-b', quantity: 1 },
      ],
    })

    expect(
      mergeOrderProductLines(
        [
          { productId: 'sku-a', quantity: 600 },
          { productId: 'sku-a', quantity: 500 },
        ],
        999,
      ),
    ).toEqual({ ok: false, productId: 'sku-a', total: 1100 })
  })

  it('merges matching sales order lines and rejects conflicting location or warranty', () => {
    expect(
      mergeSalesOrderLines([
        { skuId: 'sku-a', quantity: 2, locationId: 'loc-1', customerWarrantyMonths: 12 },
        { skuId: 'sku-a', quantity: 4, locationId: 'loc-1', customerWarrantyMonths: 12 },
      ]),
    ).toEqual({
      ok: true,
      mergedCount: 1,
      lines: [{ skuId: 'sku-a', quantity: 6, locationId: 'loc-1', customerWarrantyMonths: 12 }],
    })

    expect(
      mergeSalesOrderLines([
        { skuId: 'sku-a', quantity: 1, locationId: 'loc-1', customerWarrantyMonths: 12 },
        { skuId: 'sku-a', quantity: 1, locationId: 'loc-2', customerWarrantyMonths: 12 },
      ]),
    ).toEqual({ ok: false, reason: 'conflict', skuId: 'sku-a' })

    expect(
      mergeSalesOrderLines([
        { skuId: 'sku-a', quantity: 1, customerWarrantyMonths: 12 },
        { skuId: 'sku-a', quantity: 1, customerWarrantyMonths: 6 },
      ]),
    ).toEqual({ ok: false, reason: 'conflict', skuId: 'sku-a' })
  })
})
