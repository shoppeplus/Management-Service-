import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openDatabase } from '../../database.mjs'
import { createIntegrationSettings } from './service.mjs'

const timestamp = '2026-11-18T12:00:00.000Z'
const owner = { userId: 'owner-a', tenantId: 'tenant-a', role: 'owner' }
const expiresAt = String(Math.floor(Date.now() / 1000) + 3600)
const encryptionKey = Buffer.alloc(32, 7).toString('base64')
const defaults = {
  gemini: { apiKey: '', model: 'gemini-3.8-flash' },
  tiktok: { clientKey: 'tiktok-client-key', clientSecret: 'tiktok-client-secret-value' },
  tiktokshop: { appKey: '34567', appSecret: 'tiktok-app-secret-value', serviceId: '987654321' },
}

describe('TikTok Shop stock sync', () => {
  let db
  let fetchImpl
  let service

  beforeEach(() => {
    db = openDatabase()
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
      owner.tenantId,
      'Tenant A',
      timestamp,
    )
    db.prepare('INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,1)').run(
      owner.userId,
      owner.tenantId,
      'Owner A',
      'owner',
    )
    fetchImpl = vi.fn(async (url) => {
      const target = new URL(String(url))
      if (target.pathname === '/product/202309/products/search')
        return Response.json({
          code: 0,
          data: {
            products: [
              {
                id: 'remote-product-1',
                title: 'Remote product',
                status: 'ACTIVATE',
                skus: [
                  {
                    id: 'remote-variant-1',
                    seller_sku: 'REMOTE-001',
                    inventory: [
                      { warehouse_id: 'remote-warehouse-1', quantity: 6 },
                      { warehouse_id: 'remote-warehouse-2', quantity: 4 },
                    ],
                    price: { currency: 'VND', sale_price: '185000' },
                  },
                ],
              },
            ],
            next_page_token: '',
          },
        })
      if (target.hostname === 'open-api.tiktokglobalshop.com')
        return Response.json({
          code: 0,
          data: {
            shops: [
              {
                shop_id: 'smart-store-123',
                shop_name: 'Smart Store TikTok',
                cipher: 'smart-cipher-123456',
              },
            ],
          },
        })
      return Response.json({ error: 'unexpected request' }, { status: 500 })
    })
    service = createIntegrationSettings(db, {
      encryptionKey,
      tiktokBusinessEnabled: true,
      fetchImpl,
      defaults,
      redirectUris: {
        tiktok: 'https://app.example.com/tiktok/callback',
        tiktokshop: 'https://app.example.com/tiktokshop/callback',
      },
      now: () => new Date(timestamp),
    })
  })

  afterEach(() => db.close())

  it('stores remote quantity, warehouse breakdown, and VND price during catalog sync', async () => {
    await service.save(owner, 'tiktokshop', {
      appKey: '34567',
      appSecret: 'tiktok-app-secret-value',
      accessToken: 'tiktok-shop-access-token',
      refreshToken: 'tiktok-shop-refresh-token',
      shopCipher: 'shop-cipher-123456',
      accessTokenExpiresAt: expiresAt,
      refreshTokenExpiresAt: String(Math.floor(Date.now() / 1000) + 7200),
    })

    await service.syncTikTokShopProducts(owner, 'smart-store-123')

    expect(
      db
        .prepare(
          `SELECT remote_quantity,remote_price_vnd,warehouse_breakdown_json
           FROM tiktokshop_sku_stocks WHERE tenant_id=? AND shop_id=?
           AND product_id=? AND external_sku_id=?`,
        )
        .get(owner.tenantId, 'smart-store-123', 'remote-product-1', 'remote-variant-1'),
    ).toEqual({
      remote_quantity: 10,
      remote_price_vnd: 185000,
      warehouse_breakdown_json:
        '[{"warehouseId":"remote-warehouse-1","quantity":6},{"warehouseId":"remote-warehouse-2","quantity":4}]',
    })
  })
})
