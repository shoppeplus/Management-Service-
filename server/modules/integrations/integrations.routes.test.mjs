import { describe, expect, it, vi } from 'vitest'
import { handleRoute } from './integrations.routes.mjs'

describe('TikTok Shop account routes', () => {
  it('lists only the authenticated actor’s accounts through the integration service', async () => {
    const actor = { tenantId: 'tenant-a', userId: 'owner-a', role: 'owner' }
    const accounts = [{ shopId: 'shop-123', accountName: 'Connected Shop', connected: true }]
    const integrations = {
      listTikTokShopAccounts: vi.fn(() => accounts),
    }
    const send = vi.fn()

    await expect(
      handleRoute({
        request: { method: 'GET' },
        url: new URL('http://localhost/api/v1/integrations/settings/tiktokshop/accounts'),
        actor,
        integrations,
        send,
      }),
    ).resolves.toBe(true)

    expect(integrations.listTikTokShopAccounts).toHaveBeenCalledWith(actor)
    expect(send).toHaveBeenCalledWith(200, accounts)
  })

  it('routes Shop product listing and updates through the integration service', async () => {
    const actor = { tenantId: 'tenant-a', userId: 'owner-a', role: 'owner' }
    const productList = {
      shopId: 'shop/1',
      products: [
        {
          id: 'sku-1',
          sku: 'SKU-1',
          name: 'Product 1',
          category: 'Mỹ phẩm',
          assigned: true,
          eligible: true,
        },
      ],
    }
    const updated = { shopId: 'shop/1', productIds: ['sku-1'] }
    const integrations = {
      listTikTokShopProducts: vi.fn(() => productList),
      setTikTokShopProducts: vi.fn(() => updated),
    }
    const send = vi.fn()
    const url = new URL(
      'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/shop%2F1/products',
    )

    await expect(
      handleRoute({
        request: { method: 'GET' },
        url,
        actor,
        integrations,
        send,
      }),
    ).resolves.toBe(true)
    expect(integrations.listTikTokShopProducts).toHaveBeenCalledWith(actor, 'shop/1')

    await expect(
      handleRoute({
        request: { method: 'PUT' },
        readJson: async () => ({ productIds: ['sku-1'] }),
        url,
        actor,
        integrations,
        send,
      }),
    ).resolves.toBe(true)
    expect(integrations.setTikTokShopProducts).toHaveBeenCalledWith(actor, 'shop/1', {
      productIds: ['sku-1'],
    })
    expect(send).toHaveBeenLastCalledWith(200, updated)
  })

  it('disconnects one path-decoded shop and leaves other account state to the service', async () => {
    const actor = { tenantId: 'tenant-a', userId: 'owner-a', role: 'owner' }
    const accounts = [{ shopId: 'shop-123', accountName: 'Connected Shop', connected: true }]
    const integrations = {
      removeTikTokShopAccount: vi.fn(() => accounts),
    }
    const send = vi.fn()

    await expect(
      handleRoute({
        request: { method: 'DELETE' },
        url: new URL(
          'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/shop%2D123',
        ),
        actor,
        integrations,
        send,
        fail: (status, code, message) => Object.assign(new Error(message), { status, code }),
      }),
    ).resolves.toBe(true)

    expect(integrations.removeTikTokShopAccount).toHaveBeenCalledWith(actor, 'shop-123')
    expect(send).toHaveBeenCalledWith(200, accounts)
  })

  it('updates one Shop category set from a decoded path and validated JSON body', async () => {
    const actor = { tenantId: 'tenant-a', userId: 'owner-a', role: 'owner' }
    const result = { shopId: 'shop-123', categories: ['Mỹ phẩm'] }
    const integrations = { setTikTokShopCategories: vi.fn(() => result) }
    const send = vi.fn()

    await expect(
      handleRoute({
        request: { method: 'PUT' },
        readJson: async () => ({ categories: ['Mỹ phẩm'] }),
        url: new URL(
          'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/shop%2D123/categories',
        ),
        actor,
        integrations,
        send,
      }),
    ).resolves.toBe(true)

    expect(integrations.setTikTokShopCategories).toHaveBeenCalledWith(actor, 'shop-123', {
      categories: ['Mỹ phẩm'],
    })
    expect(send).toHaveBeenCalledWith(200, result)
  })

  it('rejects invalid product, category, and assignment bodies before service calls', async () => {
    const actor = { tenantId: 'tenant-a', userId: 'owner-a', role: 'owner' }
    const integrations = {
      setTikTokShopProducts: vi.fn(),
      setTikTokShopCategories: vi.fn(),
      assignTikTokShop: vi.fn(),
    }
    const send = vi.fn()

    await expect(
      handleRoute({
        request: { method: 'PUT' },
        readJson: async () => ({ productIds: ['invalid id'] }),
        url: new URL(
          'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/shop-1/products',
        ),
        actor,
        integrations,
        send,
      }),
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_FIELDS' })

    await expect(
      handleRoute({
        request: { method: 'PUT' },
        readJson: async () => ({ categories: ['invalid\u0000category'] }),
        url: new URL(
          'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/shop-1/categories',
        ),
        actor,
        integrations,
        send,
      }),
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_FIELDS' })

    await expect(
      handleRoute({
        request: { method: 'POST' },
        readJson: async () => ({ userId: 42 }),
        url: new URL(
          'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/shop-1/assignments',
        ),
        actor,
        integrations,
        send,
      }),
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_FIELDS' })

    expect(integrations.setTikTokShopProducts).not.toHaveBeenCalled()
    expect(integrations.setTikTokShopCategories).not.toHaveBeenCalled()
    expect(integrations.assignTikTokShop).not.toHaveBeenCalled()
  })

  it('routes Shop assignment mutations through the service', async () => {
    const actor = { tenantId: 'tenant-a', userId: 'manager-a', role: 'manager' }
    const assigned = { assigned: true, shopId: 'shop-123', userId: 'member-a' }
    const removed = { removed: true, shopId: 'shop-123', userId: 'member-a' }
    const integrations = {
      listTikTokShopAssignmentOptions: vi.fn(() => [assigned]),
      assignTikTokShop: vi.fn(() => assigned),
      unassignTikTokShop: vi.fn(() => removed),
    }
    const send = vi.fn()
    const optionsUrl = new URL(
      'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/assignment-options',
    )

    await expect(
      handleRoute({
        request: { method: 'GET' },
        url: optionsUrl,
        actor,
        integrations,
        send,
      }),
    ).resolves.toBe(true)
    expect(integrations.listTikTokShopAssignmentOptions).toHaveBeenCalledWith(actor)

    await expect(
      handleRoute({
        request: { method: 'POST' },
        readJson: async () => ({ userId: 'member-a' }),
        url: new URL(
          'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/shop%2D123/assignments',
        ),
        actor,
        integrations,
        send,
      }),
    ).resolves.toBe(true)
    expect(integrations.assignTikTokShop).toHaveBeenCalledWith(actor, 'shop-123', {
      userId: 'member-a',
    })

    await expect(
      handleRoute({
        request: { method: 'DELETE' },
        url: new URL(
          'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/shop%2D123/assignments/member%2Da',
        ),
        actor,
        integrations,
        send,
      }),
    ).resolves.toBe(true)
    expect(integrations.unassignTikTokShop).toHaveBeenCalledWith(actor, 'shop-123', 'member-a')
    expect(send).toHaveBeenLastCalledWith(200, removed)
  })

  it('lists active tenant warehouses for TikTok Shop draft imports', async () => {
    const actor = { tenantId: 'tenant-a', userId: 'owner-a', role: 'owner' }
    const warehouses = [{ id: 'warehouse-a', name: 'Main warehouse' }]
    const integrations = { listTikTokShopOrderWarehouses: vi.fn(() => warehouses) }
    const send = vi.fn()

    await expect(
      handleRoute({
        request: { method: 'GET' },
        url: new URL(
          'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/order-warehouses',
        ),
        actor,
        integrations,
        send,
      }),
    ).resolves.toBe(true)
    expect(integrations.listTikTokShopOrderWarehouses).toHaveBeenCalledWith(actor)
    expect(send).toHaveBeenCalledWith(200, warehouses)
  })

  it('routes catalog sync and mapping requests to the selected Shop service', async () => {
    const actor = { tenantId: 'tenant-a', userId: 'owner-a', role: 'owner' }
    const catalog = { shopId: 'shop-1', variants: [] }
    const mappings = [
      { productId: 'remote-product', externalSkuId: 'variant-1', internalSkuId: 'sku-1' },
    ]
    const integrations = {
      syncTikTokShopProducts: vi.fn(async () => ({ shopId: 'shop-1', productCount: 1 })),
      getTikTokShopCatalog: vi.fn(() => catalog),
      setTikTokShopCatalogMappings: vi.fn(() => catalog),
    }
    const send = vi.fn()

    await expect(
      handleRoute({
        request: { method: 'POST' },
        url: new URL(
          'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/shop-1/catalog/sync',
        ),
        actor,
        integrations,
        send,
      }),
    ).resolves.toBe(true)
    expect(integrations.syncTikTokShopProducts).toHaveBeenCalledWith(actor, 'shop-1')

    await expect(
      handleRoute({
        request: { method: 'PUT' },
        readJson: async () => ({ mappings }),
        url: new URL(
          'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/shop-1/catalog/mappings',
        ),
        actor,
        integrations,
        send,
      }),
    ).resolves.toBe(true)
    expect(integrations.setTikTokShopCatalogMappings).toHaveBeenCalledWith(actor, 'shop-1', {
      mappings,
    })
    expect(send).toHaveBeenLastCalledWith(200, catalog)

    await expect(
      handleRoute({
        request: { method: 'PUT' },
        readJson: async () => ({ mappings, unexpected: true }),
        url: new URL(
          'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/shop-1/catalog/mappings',
        ),
        actor,
        integrations,
        send,
      }),
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_FIELDS' })
    expect(integrations.setTikTokShopCatalogMappings).toHaveBeenCalledTimes(1)
  })

  it('validates the warehouse before syncing orders and returns explicit import summaries', async () => {
    const actor = { tenantId: 'tenant-a', userId: 'owner-a', role: 'owner' }
    const saveNotice = vi.fn(() => ({ changes: 1 }))
    const db = {
      isTransaction: true,
      prepare: vi.fn(() => ({
        get: () => ({ id: 'warehouse-a' }),
        all: () => [{ id: actor.userId }],
        run: saveNotice,
      })),
    }
    const synced = {
      shopId: 'shop-1',
      fromTime: 1_700_000_000,
      lastSyncedAt: '2026-01-01T00:00:00.000Z',
      orders: [],
    }
    const integrations = { syncTikTokShopOrders: vi.fn(async () => synced) }
    const result = {
      shopId: 'shop-1',
      fromTime: synced.fromTime,
      lastSyncedAt: synced.lastSyncedAt,
      imported: [],
      importedCount: 0,
      alreadyImportedCount: 0,
      ignoredStatusCount: 0,
      skipped: [],
      skippedCount: 0,
    }
    const send = vi.fn()
    const args = {
      request: { method: 'POST' },
      readJson: async () => ({ warehouseId: 'warehouse-a' }),
      url: new URL(
        'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/shop-1/orders/sync',
      ),
      actor,
      db,
      business: {},
      integrations,
      send,
      fail: (status, code, message) => Object.assign(new Error(message), { status, code }),
    }

    await expect(handleRoute(args)).resolves.toBe(true)
    expect(integrations.syncTikTokShopOrders).toHaveBeenCalledWith(actor, 'shop-1')
    expect(saveNotice).toHaveBeenCalledOnce()
    expect(saveNotice.mock.calls[0]).toEqual(
      expect.arrayContaining(['inventory_activity', actor.tenantId, actor.userId]),
    )
    expect(send).toHaveBeenCalledWith(200, result)

    integrations.syncTikTokShopOrders.mockClear()
    await expect(
      handleRoute({
        ...args,
        request: { method: 'POST' },
        readJson: async () => ({ warehouseId: 'warehouse-a', extra: true }),
      }),
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_FIELDS' })
    expect(integrations.syncTikTokShopOrders).not.toHaveBeenCalled()
  })
})
