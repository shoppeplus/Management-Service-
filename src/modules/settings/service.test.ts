import { describe, expect, it, vi } from 'vitest'
import { createIntegrationSettingsService, IntegrationSettingsApiError } from './service'

describe('Integration settings API', () => {
  it('accepts TikTok Shop server OAuth readiness status without credentials', async () => {
    const status = {
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: false, source: 'server', model: 'gemini-3.8-flash' },
        telegram: { configured: false, source: 'server' },
        shopee: { configured: false, source: 'server' },
        lazada: { configured: false, source: 'server' },
        tiktok: { configured: false, source: 'server' },
        tiktokshop: { configured: false, source: 'server', oauthReady: true },
      },
    }
    const service = createIntegrationSettingsService({
      fetchImpl: vi.fn(async () => Response.json(status)),
    })

    await expect(service.status()).resolves.toEqual(status)
  })

  it('starts TikTok Shop OAuth without sending app credentials to the browser API', async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json({
        authorizationUrl: 'https://services.tiktokshop.com/open/authorize?state=opaque',
        callbackOrigin: 'https://service.example',
      }),
    )
    const service = createIntegrationSettingsService({
      baseUrl: 'https://service.example',
      fetchImpl,
    })

    await expect(service.authorize('tiktokshop')).resolves.toEqual({
      authorizationUrl: 'https://services.tiktokshop.com/open/authorize?state=opaque',
      callbackOrigin: 'https://service.example',
    })
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://service.example/api/v1/integrations/settings/tiktokshop/authorize',
      expect.objectContaining({ method: 'POST', body: '{}' }),
    )
  })

  it('rejects an insecure OAuth callback origin', async () => {
    const service = createIntegrationSettingsService({
      baseUrl: 'https://service.example',
      fetchImpl: vi.fn(async () =>
        Response.json({
          authorizationUrl: 'https://services.tiktokshop.com/open/authorize?state=opaque',
          callbackOrigin: 'http://service.example',
        }),
      ),
    })

    await expect(service.authorize('tiktokshop')).rejects.toBeInstanceOf(
      IntegrationSettingsApiError,
    )
  })

  it('lists sanitized TikTok Shop account details without credentials', async () => {
    const accounts = [
      { shopId: 'shop-123', accountName: 'Connected Shop', connected: true, categories: [] },
    ]
    const fetchImpl = vi.fn(async () => Response.json(accounts))
    const service = createIntegrationSettingsService({
      baseUrl: 'https://service.example',
      fetchImpl,
    })

    await expect(service.listTikTokShopAccounts()).resolves.toEqual(accounts)
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://service.example/api/v1/integrations/settings/tiktokshop/accounts',
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    )
  })

  it('syncs real TikTok Shop conversations into Inbox and validates the server result', async () => {
    const result = {
      shopId: 'shop-123',
      importedConversations: 2,
      importedMessages: 5,
      skippedConversations: 1,
      hasMoreConversations: false,
    }
    const fetchImpl = vi.fn(async () => Response.json(result))
    const service = createIntegrationSettingsService({
      baseUrl: 'https://service.example',
      fetchImpl,
    })

    await expect(service.syncTikTokShopMessages('shop-123')).resolves.toEqual(result)
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://service.example/api/v1/integrations/settings/tiktokshop/accounts/shop-123/inbox/sync',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    )

    const malformedService = createIntegrationSettingsService({
      baseUrl: 'https://service.example',
      fetchImpl: vi.fn(async () => Response.json({ ...result, shopId: 'another-shop' })),
    })
    await expect(malformedService.syncTikTokShopMessages('shop-123')).rejects.toBeInstanceOf(
      IntegrationSettingsApiError,
    )
  })

  it('disconnects one shop using an encoded ID and rejects malformed account responses', async () => {
    const remaining = [
      { shopId: 'shop-2', accountName: 'Second Shop', connected: true, categories: [] },
    ]
    const fetchImpl = vi.fn(async () => Response.json(remaining))
    const service = createIntegrationSettingsService({
      baseUrl: 'https://service.example',
      fetchImpl,
    })

    await expect(service.removeTikTokShopAccount('shop/1')).resolves.toEqual(remaining)
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://service.example/api/v1/integrations/settings/tiktokshop/accounts/shop%2F1',
      expect.objectContaining({ method: 'DELETE', credentials: 'include' }),
    )

    const malformedService = createIntegrationSettingsService({
      baseUrl: 'https://service.example',
      fetchImpl: vi.fn(async () => Response.json([{ shopId: 'shop-2', connected: true }])),
    })
    await expect(malformedService.listTikTokShopAccounts()).rejects.toBeInstanceOf(
      IntegrationSettingsApiError,
    )
  })

  it('updates Shop categories and encodes Shop and user IDs in assignment requests', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ shopId: 'shop/1', categories: ['Mỹ phẩm'] }))
      .mockResolvedValueOnce(
        Response.json([
          {
            shopId: 'shop/1',
            accountName: 'Connected Shop',
            connected: true,
            categories: ['Mỹ phẩm'],
            assignments: [],
          },
        ]),
      )
      .mockResolvedValueOnce(
        Response.json({ assigned: true, shopId: 'shop/1', userId: 'member/1' }),
      )
      .mockResolvedValueOnce(Response.json({ removed: true, shopId: 'shop/1', userId: 'member/1' }))
    const service = createIntegrationSettingsService({
      baseUrl: 'https://service.example',
      fetchImpl,
    })

    await expect(service.setTikTokShopCategories('shop/1', ['Mỹ phẩm'])).resolves.toEqual({
      shopId: 'shop/1',
      categories: ['Mỹ phẩm'],
    })
    await expect(service.listTikTokShopAssignmentOptions()).resolves.toMatchObject([
      { shopId: 'shop/1', assignments: [] },
    ])
    await expect(service.assignTikTokShop('shop/1', 'member/1')).resolves.toMatchObject({
      assigned: true,
    })
    await expect(service.unassignTikTokShop('shop/1', 'member/1')).resolves.toMatchObject({
      removed: true,
    })
    expect(fetchImpl).toHaveBeenNthCalledWith(
      1,
      'https://service.example/api/v1/integrations/settings/tiktokshop/accounts/shop%2F1/categories',
      expect.objectContaining({ method: 'PUT' }),
    )
    expect(fetchImpl).toHaveBeenNthCalledWith(
      4,
      'https://service.example/api/v1/integrations/settings/tiktokshop/accounts/shop%2F1/assignments/member%2F1',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  it('lists and saves product links for an encoded Shop ID', async () => {
    const products = [
      {
        id: 'sku-1',
        sku: 'SKU-1',
        name: 'Product 1',
        category: 'Mỹ phẩm',
        assigned: true,
        eligible: true,
      },
    ]
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ shopId: 'shop/1', products }))
      .mockResolvedValueOnce(Response.json({ shopId: 'shop/1', productIds: ['sku-1'] }))
    const service = createIntegrationSettingsService({
      baseUrl: 'https://service.example',
      fetchImpl,
    })

    await expect(service.listTikTokShopProducts('shop/1')).resolves.toEqual({
      shopId: 'shop/1',
      products,
    })
    await expect(service.setTikTokShopProducts('shop/1', ['sku-1'])).resolves.toEqual({
      shopId: 'shop/1',
      productIds: ['sku-1'],
    })
    expect(fetchImpl).toHaveBeenNthCalledWith(
      1,
      'https://service.example/api/v1/integrations/settings/tiktokshop/accounts/shop%2F1/products',
      expect.objectContaining({ method: 'GET' }),
    )
    expect(fetchImpl).toHaveBeenNthCalledWith(
      2,
      'https://service.example/api/v1/integrations/settings/tiktokshop/accounts/shop%2F1/products',
      expect.objectContaining({ method: 'PUT', body: JSON.stringify({ productIds: ['sku-1'] }) }),
    )
  })

  it('syncs TikTok catalog data, persists variant mappings, and imports draft orders', async () => {
    const catalog = {
      shopId: 'shop/1',
      lastSyncedAt: '2026-01-01T00:00:00.000Z',
      variants: [
        {
          productId: 'remote-product',
          title: 'Remote product',
          productStatus: 'ACTIVATE',
          externalSkuId: 'remote-variant',
          sellerSku: 'REMOTE-SKU',
          skuStatus: 'NORMAL',
          internalSkuId: null,
          internalSku: null,
          internalName: null,
          internalCategory: null,
          eligible: true,
        },
      ],
      internalProducts: [
        {
          id: 'internal-sku',
          sku: 'LOCAL-SKU',
          name: 'Local product',
          category: 'Mỹ phẩm',
          assigned: false,
          eligible: true,
        },
      ],
    }
    const syncResult = {
      shopId: 'shop/1',
      fromTime: 1_700_000_000,
      lastSyncedAt: '2026-01-01T00:00:00.000Z',
      imported: [{ orderId: 'order-1', salesOrderId: 'sales-order-1' }],
      importedCount: 1,
      alreadyImportedCount: 2,
      ignoredStatusCount: 3,
      skipped: [{ orderId: 'order-2', reason: 'PRODUCT_MAPPING_REQUIRED' }],
      skippedCount: 1,
    }
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          shopId: 'shop/1',
          productCount: 1,
          skuCount: 1,
          lastSyncedAt: catalog.lastSyncedAt,
        }),
      )
      .mockResolvedValueOnce(Response.json(catalog))
      .mockResolvedValueOnce(Response.json(catalog))
      .mockResolvedValueOnce(Response.json([{ id: 'warehouse-1', name: 'Main warehouse' }]))
      .mockResolvedValueOnce(Response.json(syncResult))
    const service = createIntegrationSettingsService({
      baseUrl: 'https://service.example',
      fetchImpl,
    })

    await expect(service.syncTikTokShopCatalog('shop/1')).resolves.toMatchObject({
      productCount: 1,
      skuCount: 1,
    })
    await expect(service.getTikTokShopCatalog('shop/1')).resolves.toEqual(catalog)
    await expect(
      service.setTikTokShopCatalogMappings('shop/1', [
        {
          productId: 'remote-product',
          externalSkuId: 'remote-variant',
          internalSkuId: 'internal-sku',
        },
      ]),
    ).resolves.toEqual(catalog)
    await expect(service.listTikTokShopOrderWarehouses()).resolves.toEqual([
      { id: 'warehouse-1', name: 'Main warehouse' },
    ])
    await expect(service.syncTikTokShopOrders('shop/1', 'warehouse-1')).resolves.toEqual(syncResult)

    expect(fetchImpl).toHaveBeenNthCalledWith(
      1,
      'https://service.example/api/v1/integrations/settings/tiktokshop/accounts/shop%2F1/catalog/sync',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(fetchImpl).toHaveBeenNthCalledWith(
      3,
      'https://service.example/api/v1/integrations/settings/tiktokshop/accounts/shop%2F1/catalog/mappings',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({
          mappings: [
            {
              productId: 'remote-product',
              externalSkuId: 'remote-variant',
              internalSkuId: 'internal-sku',
            },
          ],
        }),
      }),
    )
    expect(fetchImpl).toHaveBeenNthCalledWith(
      5,
      'https://service.example/api/v1/integrations/settings/tiktokshop/accounts/shop%2F1/orders/sync',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ warehouseId: 'warehouse-1' }),
      }),
    )
  })
})
