import { describe, expect, it, vi } from 'vitest'
import { importTikTokShopOrders } from './order-import.mjs'

const actor = { tenantId: 'tenant-a', userId: 'admin-a', role: 'owner' }
const synced = {
  shopId: 'shop-a',
  fromTime: 1_700_000_000,
  lastSyncedAt: '2026-01-01T00:00:00.000Z',
  orders: [
    {
      order_id: 'external-1',
      order_status: 'UNPAID',
      line_items: [
        { product_id: 'product-1', sku_id: 'variant-1', quantity: 2 },
        { product_id: 'product-2', sku_id: 'variant-2', quantity: 3 },
      ],
      recipient_address: {
        name: 'Customer One',
        phone_number: '+84912345678',
        full_address: '1 Example Street, Hanoi',
      },
    },
    {
      order_id: 'external-2',
      order_status: 'AWAITING_SHIPMENT',
      line_items: [{ product_id: 'unmapped-product', sku_id: 'unmapped-variant', quantity: 1 }],
      recipient_address: {
        name: 'Customer Two',
        phone_number: '+84912345679',
        full_address: '2 Example Street, Hanoi',
      },
    },
    {
      order_id: 'external-3',
      order_status: 'CANCELLED',
      line_items: [],
    },
  ],
}

function createImportFixture({ failOrder } = {}) {
  const imported = new Map()
  const createdOrders = new Map()
  const mappings = new Map([
    ['product-1:variant-1', 'internal-1'],
    ['product-2:variant-2', 'internal-1'],
  ])
  const repository = {
    findActiveWarehouse: vi.fn((tenantId, warehouseId) => ({ id: warehouseId })),
    findImportedTikTokShopOrder: vi.fn(
      (tenantId, shopId, externalOrderId) => imported.get(`${shopId}:${externalOrderId}`) ?? null,
    ),
    findTikTokShopSkuMapping: vi.fn((tenantId, shopId, productId, externalSkuId) =>
      mappings.has(`${productId}:${externalSkuId}`)
        ? { internal_sku_id: mappings.get(`${productId}:${externalSkuId}`) }
        : null,
    ),
    findSalesOrderByRequest: vi.fn((tenantId, requestId) => createdOrders.get(requestId) ?? null),
    findCustomerByPhone: vi.fn(() => null),
    recordTikTokShopOrderImport: vi.fn(({ shopId, externalOrderId, salesOrderId }) =>
      imported.set(`${shopId}:${externalOrderId}`, { sales_order_id: salesOrderId }),
    ),
  }
  const business = {
    createCustomer: vi.fn(() => ({ id: 'customer-1' })),
    createOrder: vi.fn((_, input) => {
      if (failOrder) throw failOrder
      createdOrders.set(input.clientRequestId, { sales_order_id: 'sales-order-1' })
    }),
  }
  return { repository, business, imported }
}

describe('TikTok Shop order import', () => {
  it('creates idempotent internal drafts and reports unmapped and inactive orders', async () => {
    const { repository, business } = createImportFixture()
    const input = { repository, business, actor, synced, warehouseId: 'warehouse-a' }

    const first = await importTikTokShopOrders(input)
    expect(first).toMatchObject({
      importedCount: 1,
      alreadyImportedCount: 0,
      ignoredStatusCount: 1,
      skippedCount: 1,
      skipped: [{ orderId: 'external-2', reason: 'PRODUCT_MAPPING_REQUIRED' }],
    })
    expect(business.createCustomer).toHaveBeenCalledTimes(1)
    expect(business.createOrder).toHaveBeenCalledWith(
      actor,
      expect.objectContaining({
        customerId: 'customer-1',
        sourceShopId: 'shop-a',
        paymentMethod: 'bank_transfer',
        warehouseId: 'warehouse-a',
        items: [{ productId: 'internal-1', quantity: 5 }],
        clientRequestId: expect.stringMatching(/^ttshop-[a-f0-9]{64}$/),
      }),
    )

    const second = await importTikTokShopOrders(input)
    expect(second.alreadyImportedCount).toBe(1)
    expect(second.importedCount).toBe(0)
    expect(business.createOrder).toHaveBeenCalledTimes(1)
  })

  it('does not convert server failures into skipped-order results', async () => {
    const { repository, business } = createImportFixture({
      failOrder: Object.assign(new Error('database unavailable'), { status: 500 }),
    })

    await expect(
      importTikTokShopOrders({
        repository,
        business,
        actor,
        synced: { ...synced, orders: [synced.orders[0]] },
        warehouseId: 'warehouse-a',
      }),
    ).rejects.toThrow('database unavailable')
  })

  it('rejects a warehouse outside the active tenant warehouses', async () => {
    const { repository, business } = createImportFixture()
    repository.findActiveWarehouse.mockReturnValue(null)

    await expect(
      importTikTokShopOrders({
        repository,
        business,
        actor,
        synced,
        warehouseId: 'foreign-warehouse',
      }),
    ).rejects.toThrow('Kho đã chọn không tồn tại hoặc đã ngừng.')
    expect(business.createOrder).not.toHaveBeenCalled()
  })
})
