import { describe, expect, it } from 'vitest'
import { parseTikTokShopStock } from './tiktokshop-stock-parser.mjs'

describe('TikTok Shop stock parser', () => {
  it('sums warehouse inventory and converts a VND sale price to integer', () => {
    expect(
      parseTikTokShopStock({
        inventory: [
          { warehouse_id: 'wh-1', quantity: 3 },
          { warehouse_id: 17, quantity: '4' },
          { warehouse_id: 'wh-1', quantity: 2 },
        ],
        price: { currency: 'VND', sale_price: '125000.00', tax_exclusive_price: '100000' },
      }),
    ).toEqual({
      inventoryKnown: true,
      remoteQuantity: 9,
      warehouseBreakdown: [
        { warehouseId: '17', quantity: 4 },
        { warehouseId: 'wh-1', quantity: 5 },
      ],
      remotePriceVnd: 125000,
      priceProvided: true,
    })
  })

  it('does not claim stock or a VND price when the provider omits inventory or uses another currency', () => {
    expect(parseTikTokShopStock({ price: { currency: 'USD', sale_price: '12.50' } })).toEqual({
      inventoryKnown: false,
      remoteQuantity: null,
      warehouseBreakdown: [],
      remotePriceVnd: null,
      priceProvided: true,
    })
  })

  it.each([
    [{ inventory: [{ warehouse_id: 'wh-1', quantity: -1 }] }],
    [{ inventory: [{ warehouse_id: 'wh-1', quantity: 1.5 }] }],
    [
      {
        inventory: [
          { warehouse_id: 'wh-1', quantity: Number.MAX_SAFE_INTEGER },
          { warehouse_id: 'wh-2', quantity: 1 },
        ],
      },
    ],
    [{ inventory: [], price: { currency: 'VND', sale_price: '100.5' } }],
    [{ price: '125000' }],
  ])('rejects invalid quantities or non-integral VND prices', (payload) => {
    expect(() => parseTikTokShopStock(payload)).toThrow()
  })
})
