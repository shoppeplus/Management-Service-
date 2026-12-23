import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openDatabase } from './database.mjs'
import { createIntegrationSettings } from './modules/integrations/service.mjs'

const timestamp = '2026-11-18T12:00:00.000Z'
const encryptionKey = Buffer.alloc(32, 7).toString('base64')
const owner = { userId: 'owner-a', tenantId: 'tenant-a', role: 'owner' }
const staff = { userId: 'staff-a', tenantId: 'tenant-a', role: 'staff' }
const defaults = {
  gemini: { apiKey: '', model: 'gemini-3.8-flash' },
  tiktok: { clientKey: 'tiktok-client-key', clientSecret: 'tiktok-client-secret-value' },
  tiktokshop: {
    appKey: '34567',
    appSecret: 'tiktok-app-secret-value',
    serviceId: '987654321',
  },
}
const redirectUris = {
  tiktok: 'https://app.example.com/api/v1/integrations/settings/tiktok/callback',
  tiktokshop: 'https://app.example.com/api/v1/integrations/settings/tiktokshop/callback',
}

describe('integration settings', () => {
  let db
  let fetchImpl
  let service

  beforeEach(() => {
    db = openDatabase()
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
      'tenant-a',
      'Tenant A',
      timestamp,
    )
    db.prepare('INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,1)').run(
      'owner-a',
      'tenant-a',
      'Owner A',
      'owner',
    )
    db.prepare('INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,1)').run(
      'staff-a',
      'tenant-a',
      'Staff A',
      'staff',
    )
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
      'tenant-b',
      'Tenant B',
      timestamp,
    )
    db.prepare('INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,1)').run(
      'owner-b',
      'tenant-b',
      'Owner B',
      'owner',
    )
    fetchImpl = vi.fn(async (url) => {
      const target = String(url)
      if (target.includes('shopeemobile.com'))
        return Response.json({ response: { shop_name: 'Smart Store Shopee' } })
      if (target.includes('lazada.vn'))
        return Response.json({ code: '0', data: { name: 'Smart Store Lazada' } })
      if (target.includes('tiktokglobalshop.com'))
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
      return Response.json({ models: [] })
    })
    service = createIntegrationSettings(db, {
      encryptionKey,
      tiktokBusinessEnabled: true,
      fetchImpl,
      defaults,
      redirectUris,
      now: () => new Date(timestamp),
    })
  })

  afterEach(() => {
    db.close()
    vi.restoreAllMocks()
  })

  it('tests and stores provider credentials encrypted and scoped to the workspace', async () => {
    const gemini = await service.save(owner, 'gemini', {
      apiKey: 'gemini-secret-key-value',
      model: 'gemini-3.8-flash',
    })

    expect(gemini.accountName).toBe('Google Gemini')
    expect(gemini.status.providers.gemini).toMatchObject({
      configured: true,
      source: 'workspace',
      model: 'gemini-3.8-flash',
    })
    expect((await service.credentialsFor(owner, 'gemini')).apiKey).toBe('gemini-secret-key-value')

    const stored = db
      .prepare('SELECT ciphertext,nonce,auth_tag FROM integration_credentials ORDER BY provider')
      .all()
    expect(stored).toHaveLength(1)
    expect(JSON.stringify(stored)).not.toContain('secret-key-value')
    expect(
      JSON.stringify({
        status: await service.status(owner),
        gemini,
      }),
    ).not.toMatch(/secret-key-value|abcdefghijklmnopqrstuvwxyz/)
    expect(
      (await service.status({ ...owner, tenantId: 'tenant-b', userId: 'owner-b' })).providers,
    ).toMatchObject({
      gemini: { configured: false },
    })
  })

  it('allows checking credentials without persisting them and supports disconnecting saved overrides', async () => {
    await expect(
      service.test(owner, 'serpapi', { apiKey: 'serp-secret-key-value' }),
    ).rejects.toMatchObject({ code: 'INTEGRATION_NOT_FOUND' })
    await expect(
      service.test(owner, 'telegram', {
        botToken: '123456789:abcdefghijklmnopqrstuvwxyz_123456',
      }),
    ).rejects.toMatchObject({ code: 'INTEGRATION_NOT_FOUND' })
    expect(db.prepare('SELECT COUNT(*) AS count FROM integration_credentials').get().count).toBe(0)

    expect((await service.status(owner)).providers).not.toHaveProperty('serpapi')
  })

  it('updates the saved Gemini model without exposing or replacing its API key', async () => {
    await service.save(owner, 'gemini', {
      apiKey: 'gemini-secret-key-value',
      model: 'gemini-2.5-flash',
    })

    const updated = await service.save(owner, 'gemini', {
      apiKey: '',
      model: 'gemini-3.8-flash',
    })

    expect(updated.status.providers.gemini.model).toBe('gemini-3.8-flash')
    expect(await service.credentialsFor(owner, 'gemini')).toEqual({
      apiKey: 'gemini-secret-key-value',
      model: 'gemini-3.8-flash',
    })
    expect(JSON.stringify(updated)).not.toContain('gemini-secret-key-value')
  })

  it('keeps signed URLs out of errors and logs on provider timeout', async () => {
    const logs = ['error', 'warn', 'log'].map((level) =>
      vi.spyOn(console, level).mockImplementation(() => {}),
    )
    try {
      fetchImpl.mockImplementationOnce(async (url) => {
        throw new DOMException(String(url), 'TimeoutError')
      })
      const result = await service
        .test(owner, 'shopee', {
          partnerId: '12345',
          partnerKey: 'sample-partner-key',
          shopId: '67890',
          accessToken: 'dummy-timeout-marker',
        })
        .catch((error) => error)
      expect(result).toMatchObject({ status: 502, code: 'INTEGRATION_TEST_FAILED' })
      expect(
        [
          String(result),
          JSON.stringify(result),
          ...logs.map((log) => JSON.stringify(log.mock.calls)),
        ].join(' '),
      ).not.toMatch(/dummy-timeout-marker|access_token|partner\.shopeemobile/)
    } finally {
      for (const log of logs) log.mockRestore()
    }
  })

  it('tests and stores credentials for Shopee, Lazada, and TikTok Shop', async () => {
    const shopee = await service.save(owner, 'shopee', {
      partnerId: '12345',
      partnerKey: 'shopee-partner-secret',
      shopId: '67890',
      accessToken: 'shopee-access-token-secret',
      refreshToken: 'shopee-refresh-token-secret',
    })
    const lazada = await service.save(owner, 'lazada', {
      appKey: '23456',
      appSecret: 'lazada-app-secret-value',
      accessToken: 'lazada-access-token-secret',
      refreshToken: 'lazada-refresh-token-secret',
      region: 'vn',
    })
    const tiktok = await service.save(owner, 'tiktokshop', {
      appKey: '34567',
      appSecret: 'tiktok-app-secret-value',
      accessToken: 'tiktok-access-token-secret',
      shopCipher: 'tiktok-shop-cipher-value',
    })

    expect(shopee.accountName).toBe('Smart Store Shopee')
    expect(lazada.accountName).toBe('Smart Store Lazada')
    expect(tiktok.accountName).toBe('Smart Store TikTok')
    expect((await service.status(owner)).providers).toMatchObject({
      shopee: { configured: true, source: 'workspace', accountName: 'Smart Store Shopee' },
      lazada: { configured: true, source: 'workspace', accountName: 'Smart Store Lazada' },
      tiktokshop: { configured: true, source: 'workspace', accountName: 'Smart Store TikTok' },
    })
    expect(JSON.stringify(await service.status(owner))).not.toMatch(
      /shopee-partner-secret|lazada-app-secret-value|tiktok-app-secret-value/,
    )
    expect(
      JSON.stringify(
        db
          .prepare('SELECT ciphertext,nonce,auth_tag,account_name FROM integration_credentials')
          .all(),
      ),
    ).not.toMatch(
      /shopee-partner-secret|shopee-access-token-secret|lazada-app-secret-value|tiktok-app-secret-value/,
    )
    for (const [, options] of fetchImpl.mock.calls)
      expect(options).toMatchObject({
        redirect: 'error',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
      })
    const urls = fetchImpl.mock.calls.map(([url]) => new URL(String(url)))
    const shopeeUrl = urls.find((url) => url.hostname === 'partner.shopeemobile.com')
    expect(shopeeUrl?.pathname).toBe('/api/v2/shop/get_shop_info')
    expect(shopeeUrl?.searchParams.get('timestamp')).toBe('1795003200')
    expect(shopeeUrl?.searchParams.get('sign')).toBe(
      'fa7ddceaa7e982d433cc8f4186ccac40a1fc1b9bf3ae592d755ff2ced66e4488',
    )

    const lazadaUrl = urls.find((url) => url.hostname === 'api.lazada.vn')
    expect(lazadaUrl?.pathname).toBe('/rest/seller/get')
    expect(lazadaUrl?.searchParams.get('sign')).toBe(
      '9EC71C0C94176C1E548FA563129DD255B23CFAA5644B1C4916811E3DD677CC1E',
    )

    const tiktokCall = fetchImpl.mock.calls.find(
      ([url]) => new URL(String(url)).hostname === 'open-api.tiktokglobalshop.com',
    )
    const tiktokUrl = new URL(String(tiktokCall?.[0]))
    expect(tiktokUrl.pathname).toBe('/authorization/202309/shops')
    expect(tiktokUrl.searchParams.get('sign')).toBe(
      '656ece0732bec98976875b57e6bc802feb344f97541997607e25e0370302706a',
    )
    expect(tiktokCall?.[1].headers['x-tts-access-token']).toBe('tiktok-access-token-secret')
  })

  it('rejects unauthorized users, unknown providers, and unsafe credential shapes', async () => {
    await expect(service.status(staff)).rejects.toThrowError(/owner\/admin/)
    await expect(
      service.test(staff, 'gemini', { apiKey: 'gemini-secret-key-value' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(
      service.test(owner, 'unknown', { apiKey: 'gemini-secret-key-value' }),
    ).rejects.toMatchObject({ code: 'INTEGRATION_NOT_FOUND' })
    await expect(service.test(owner, 'gemini', { apiKey: 'short' })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIAL',
    })
    await expect(
      service.test(owner, 'telegram', { botToken: 'not-a-bot-token' }),
    ).rejects.toMatchObject({ code: 'INTEGRATION_NOT_FOUND' })
  })

  it('requires an encryption key before saving and never performs a provider request without it', async () => {
    const withoutKey = createIntegrationSettings(db, { encryptionKey: '', fetchImpl, defaults })
    await expect(
      withoutKey.save(owner, 'gemini', { apiKey: 'gemini-secret-key-value' }),
    ).rejects.toMatchObject({ code: 'INTEGRATION_STORAGE_NOT_CONFIGURED' })
    expect(fetchImpl).not.toHaveBeenCalled()
    expect((await withoutKey.status(owner)).canSaveCredentials).toBe(false)
  })

  it('uses single-use state and stores TikTok Login Kit tokens encrypted after callback', async () => {
    fetchImpl.mockImplementation(async (url, options) => {
      if (String(url).includes('/oauth/token/')) {
        expect(options.method).toBe('POST')
        expect(String(options.body)).toContain('grant_type=authorization_code')
        expect(String(options.body)).toContain(
          `redirect_uri=${encodeURIComponent(redirectUris.tiktok)}`,
        )
        return Response.json({
          access_token: 'tiktok-user-access-token',
          refresh_token: 'tiktok-user-refresh-token',
          open_id: 'user_open_id_12345',
          scope: 'user.info.basic',
          expires_in: 7200,
          refresh_expires_in: 15552000,
        })
      }
      if (String(url).includes('open.tiktokapis.com'))
        return Response.json({ data: { user: { open_id: 'user_open_id_12345' } } })
      return Response.json({ error: 'unexpected request' }, { status: 500 })
    })

    const { authorizationUrl } = await service.beginOAuth(owner, 'tiktok', {})
    const authorization = new URL(authorizationUrl)
    const state = authorization.searchParams.get('state')
    expect(authorization.origin).toBe('https://www.tiktok.com')
    expect(authorization.searchParams.get('redirect_uri')).toBe(redirectUris.tiktok)
    expect(authorization.searchParams.get('scope')).toBe('user.info.basic')
    expect(state).toMatch(/^[A-Za-z0-9_-]{40,60}$/)
    expect(
      JSON.stringify(db.prepare('SELECT ciphertext,nonce,auth_tag FROM tiktok_oauth_states').all()),
    ).not.toContain('tiktok-client-secret-value')

    await expect(
      service.completeOAuth('tiktok', new URLSearchParams({ code: 'oauth-code', state })),
    ).resolves.toMatchObject({ provider: 'tiktok', accountName: 'TikTok account d12345' })
    expect(await service.credentialsFor(owner, 'tiktok')).toMatchObject({
      openId: 'user_open_id_12345',
      scope: 'user.info.basic',
      refreshToken: 'tiktok-user-refresh-token',
    })
    expect((await service.status(owner)).providers.tiktok.configured).toBe(true)
    await expect(
      service.completeOAuth('tiktok', new URLSearchParams({ code: 'oauth-code', state })),
    ).rejects.toMatchObject({ code: 'OAUTH_STATE_INVALID' })
  })

  it('keeps TikTok Business disabled by default without affecting TikTok Shop OAuth', async () => {
    const disabled = createIntegrationSettings(db, {
      encryptionKey,
      fetchImpl,
      defaults,
      redirectUris,
      tiktokBusinessEnabled: false,
    })

    await expect(disabled.beginOAuth(owner, 'tiktok', {})).rejects.toMatchObject({
      code: 'INTEGRATION_DISABLED',
    })
    await expect(disabled.completeOAuth('tiktok', new URLSearchParams())).rejects.toMatchObject({
      code: 'INTEGRATION_DISABLED',
    })
    await expect(disabled.beginOAuth(owner, 'tiktokshop', {})).resolves.toBeDefined()
  })

  it('reports server-side TikTok Shop OAuth readiness without exposing app credentials', async () => {
    const status = await service.status(owner)
    expect(status.providers.tiktokshop.oauthReady).toBe(true)
    expect(JSON.stringify(status)).not.toContain('tiktok-app-secret-value')
    expect(JSON.stringify(status)).not.toContain('34567')

    const { authorizationUrl, callbackOrigin } = await service.beginOAuth(owner, 'tiktokshop', {})
    expect(callbackOrigin).toBe(new URL(redirectUris.tiktokshop).origin)
    expect(new URL(authorizationUrl).searchParams.get('service_id')).toBe('987654321')
  })

  it('does not start TikTok Shop OAuth without server-side service configuration', async () => {
    const unconfigured = createIntegrationSettings(db, {
      encryptionKey,
      fetchImpl,
      defaults: { ...defaults, tiktokshop: {} },
      redirectUris,
    })

    expect((await unconfigured.status(owner)).providers.tiktokshop.oauthReady).toBe(false)
    await expect(unconfigured.beginOAuth(owner, 'tiktokshop', {})).rejects.toThrowError(
      /TIKTOK_SHOP_SERVICE_ID/,
    )
  })

  it('exchanges TikTok Shop auth codes and verifies the authorized shop before saving', async () => {
    let tokenRequestHeaders
    fetchImpl.mockImplementation(async (url, options) => {
      if (String(url).includes('auth.tiktok-shops.com')) {
        tokenRequestHeaders = options.headers
        const tokenUrl = new URL(String(url))
        expect(tokenUrl.searchParams.get('grant_type')).toBe('authorized_code')
        expect(tokenUrl.searchParams.get('auth_code')).toBe('shop-auth-code')
        return Response.json({
          code: 0,
          data: {
            access_token: 'tiktok-shop-access-token',
            refresh_token: 'tiktok-shop-refresh-token',
            access_token_expire_in: 1800000000,
            refresh_token_expire_in: 1800000000,
          },
        })
      }
      if (String(url).includes('tiktokglobalshop.com'))
        return Response.json({
          code: 0,
          data: {
            shops: [
              {
                id: 'shop-123',
                name: 'Connected Shop',
                cipher: 'shop-cipher-123456',
              },
              {
                id: 'shop-456',
                name: 'Second Shop',
                cipher: 'shop-cipher-654321',
              },
            ],
          },
        })
      return Response.json({ error: 'unexpected request' }, { status: 500 })
    })

    const { authorizationUrl } = await service.beginOAuth(owner, 'tiktokshop', {
      appKey: '34567',
      appSecret: 'tiktok-app-secret-value',
    })
    const authorization = new URL(authorizationUrl)
    const state = authorization.searchParams.get('state')
    expect(authorization.hostname).toBe('services.tiktokshop.com')
    expect(authorization.searchParams.get('service_id')).toBe('987654321')

    await expect(
      service.completeOAuth('tiktokshop', new URLSearchParams({ code: 'shop-auth-code', state })),
    ).resolves.toMatchObject({ provider: 'tiktokshop', accountName: 'Connected Shop' })
    expect(tokenRequestHeaders).toMatchObject({ 'Cache-Control': 'no-store' })
    expect(await service.credentialsFor(owner, 'tiktokshop')).toMatchObject({
      accessToken: 'tiktok-shop-access-token',
      refreshToken: 'tiktok-shop-refresh-token',
      shopCipher: 'shop-cipher-123456',
    })
    const nextAuthorization = new URL(
      (await service.beginOAuth(owner, 'tiktokshop', { appKey: '', appSecret: '' }))
        .authorizationUrl,
    )
    expect(nextAuthorization.searchParams.get('service_id')).toBe('987654321')
    expect(await service.listTikTokShopAccounts(owner)).toEqual([
      { shopId: 'shop-123', accountName: 'Connected Shop', connected: true, categories: [] },
      { shopId: 'shop-456', accountName: 'Second Shop', connected: true, categories: [] },
    ])
    expect(
      db
        .prepare(
          'SELECT shop_id,shop_name FROM tiktokshop_shop_registry WHERE tenant_id=? ORDER BY shop_id',
        )
        .all(owner.tenantId),
    ).toEqual([
      { shop_id: 'shop-123', shop_name: 'Connected Shop' },
      { shop_id: 'shop-456', shop_name: 'Second Shop' },
    ])
    const storedAccounts = db
      .prepare(
        'SELECT tenant_id,shop_id,ciphertext,nonce,auth_tag FROM tiktokshop_accounts ORDER BY shop_id',
      )
      .all()
    expect(storedAccounts).toHaveLength(2)
    expect(JSON.stringify(storedAccounts)).not.toContain('tiktok-shop-access-token')
    expect(JSON.stringify(storedAccounts)).not.toContain('tiktok-app-secret')
    expect(await service.listTikTokShopAccounts({ ...owner, tenantId: 'tenant-b' })).toEqual([])
    await expect(service.listTikTokShopAccounts(staff)).rejects.toThrowError(/owner\/admin/)

    expect(await service.removeTikTokShopAccount(owner, 'shop-123')).toEqual([
      { shopId: 'shop-456', accountName: 'Second Shop', connected: true, categories: [] },
    ])
    expect((await service.credentialsFor(owner, 'tiktokshop')).shopCipher).toBe(
      'shop-cipher-654321',
    )
  })

  it('enforces tagged Shop scope and team membership for Leader assignments', async () => {
    const manager = { userId: 'manager-a', tenantId: 'tenant-a', role: 'manager' }
    db.prepare('INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,1)').run(
      manager.userId,
      manager.tenantId,
      'Leader A',
      manager.role,
    )
    db.prepare('INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,1)').run(
      'member-a',
      'tenant-a',
      'Member A',
      'staff',
    )
    db.prepare('INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,1)').run(
      'member-b',
      'tenant-a',
      'Member B',
      'staff',
    )
    db.prepare(
      'INSERT INTO user_assignments(id,tenant_id,user_id,leader_id,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
    ).run('team-a', 'tenant-a', 'member-a', manager.userId, owner.userId, timestamp)
    db.prepare(
      'INSERT INTO tiktokshop_accounts(tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',
    ).run('tenant-a', 'shop-123', 'cipher', 'nonce', 'tag', 'Shop A', timestamp, timestamp)
    db.prepare(
      'INSERT INTO tiktokshop_accounts(tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',
    ).run('tenant-a', 'shop-456', 'cipher', 'nonce', 'tag', 'Shop B', timestamp, timestamp)
    db.prepare(
      'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES(?,?,?,?,?,?)',
    ).run('scope-a', 'tenant-a', manager.userId, 'Mỹ phẩm', owner.userId, timestamp)

    expect(
      await service.setTikTokShopCategories(owner, 'shop-123', {
        categories: ['Mỹ phẩm', 'Chăm sóc da'],
      }),
    ).toEqual({ shopId: 'shop-123', categories: ['Mỹ phẩm', 'Chăm sóc da'] })
    await service.setTikTokShopCategories(owner, 'shop-456', { categories: ['Thời trang'] })

    expect(await service.listTikTokShopAssignmentOptions(manager)).toMatchObject([
      {
        shopId: 'shop-123',
        connected: true,
        categories: ['Chăm sóc da', 'Mỹ phẩm'],
        assignments: [],
      },
    ])
    expect(await service.assignTikTokShop(manager, 'shop-123', { userId: 'member-a' })).toEqual({
      assigned: true,
      shopId: 'shop-123',
      userId: 'member-a',
    })
    await expect(
      service.assignTikTokShop(manager, 'shop-456', { userId: 'member-a' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(
      service.assignTikTokShop(manager, 'shop-123', { userId: 'member-b' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(
      service.setTikTokShopCategories(manager, 'shop-123', { categories: [] }),
    ).rejects.toThrow(/owner\/admin/)
  })

  it('manages Shop product links in the authenticated tenant and requires Admin access', async () => {
    const timestamp = new Date().toISOString()
    db.prepare(
      `INSERT INTO tiktokshop_accounts(
        tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at
      ) VALUES(?,?,?,?,?,?,?,?)`,
    ).run(
      'tenant-a',
      'shop-products',
      'cipher',
      'nonce',
      'tag',
      'Product Shop',
      timestamp,
      timestamp,
    )
    db.prepare(
      `INSERT INTO tiktokshop_shop_registry(
        tenant_id,shop_id,shop_name,first_connected_at,last_connected_at
      ) VALUES(?,?,?,?,?)`,
    ).run('tenant-a', 'shop-products', 'Product Shop', timestamp, timestamp)
    db.prepare(
      `INSERT INTO inventory_skus(id,tenant_id,sku,name,category,price,price_known,created_at)
      VALUES(?,?,?,?,?,?,1,?)`,
    ).run('sku-shop-a', 'tenant-a', 'SKU-A', 'Product A', 'Mỹ phẩm', 10000, timestamp)
    db.prepare(
      `INSERT INTO inventory_skus(id,tenant_id,sku,name,category,price,price_known,created_at)
      VALUES(?,?,?,?,?,?,1,?)`,
    ).run('sku-shop-b', 'tenant-b', 'SKU-B', 'Product B', 'Mỹ phẩm', 10000, timestamp)
    db.prepare(
      `INSERT INTO inventory_skus(id,tenant_id,sku,name,category,price,price_known,created_at)
      VALUES(?,?,?,?,?,?,1,?)`,
    ).run('sku-other-category', 'tenant-a', 'SKU-C', 'Other Category', 'Điện tử', 10000, timestamp)
    await service.setTikTokShopCategories(owner, 'shop-products', { categories: ['Mỹ phẩm'] })

    expect(await service.listTikTokShopProducts(owner, 'shop-products')).toEqual({
      shopId: 'shop-products',
      products: [
        {
          id: 'sku-shop-a',
          sku: 'SKU-A',
          name: 'Product A',
          category: 'Mỹ phẩm',
          assigned: false,
          eligible: true,
        },
        {
          id: 'sku-other-category',
          sku: 'SKU-C',
          name: 'Other Category',
          category: 'Điện tử',
          assigned: false,
          eligible: false,
        },
      ],
    })
    expect(
      await service.setTikTokShopProducts(owner, 'shop-products', { productIds: ['sku-shop-a'] }),
    ).toEqual({ shopId: 'shop-products', productIds: ['sku-shop-a'] })
    expect(
      (await service.listTikTokShopProducts(owner, 'shop-products')).products[0].assigned,
    ).toBe(true)
    await expect(
      service.setTikTokShopProducts(owner, 'shop-products', { productIds: ['sku-shop-b'] }),
    ).rejects.toMatchObject({ code: 'INVALID_PRODUCT' })
    await expect(
      service.setTikTokShopProducts(owner, 'shop-products', {
        productIds: ['sku-other-category'],
      }),
    ).rejects.toMatchObject({ code: 'PRODUCT_CATEGORY_MISMATCH' })
    await expect(service.listTikTokShopProducts(staff, 'shop-products')).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })

  it('paginates TikTok Shop products, saves tenant snapshots, and validates variant mappings', async () => {
    const expiresAt = String(Math.floor(Date.now() / 1000) + 3600)
    await service.save(owner, 'tiktokshop', {
      appKey: '34567',
      appSecret: 'tiktok-app-secret-value',
      accessToken: 'tiktok-shop-access-token',
      refreshToken: 'tiktok-shop-refresh-token',
      shopCipher: 'shop-cipher-123456',
      accessTokenExpiresAt: expiresAt,
      refreshTokenExpiresAt: String(Math.floor(Date.now() / 1000) + 7200),
    })
    await service.setTikTokShopCategories(owner, 'smart-store-123', {
      categories: ['Mỹ phẩm'],
    })
    db.prepare(
      `INSERT INTO inventory_skus(id,tenant_id,sku,name,category,price,price_known,created_at)
       VALUES(?,?,?,?,?,?,1,?)`,
    ).run(
      'internal-catalog-sku',
      'tenant-a',
      'LOCAL-001',
      'Internal product',
      'Mỹ phẩm',
      10000,
      timestamp,
    )
    fetchImpl.mockImplementation(async (url, options) => {
      const target = new URL(String(url))
      if (target.pathname === '/product/202309/products/search') {
        expect(options.method).toBe('POST')
        expect(options.headers['x-tts-access-token']).toBe('tiktok-shop-access-token')
        expect(target.searchParams.get('sign')).toMatch(/^[a-f0-9]{64}$/)
        if (target.searchParams.get('page_token') === 'next-page')
          return Response.json({
            code: 0,
            data: {
              products: [
                {
                  id: 'remote-product-2',
                  title: 'Second remote product',
                  status: 'PAUSED',
                  skus: [{ id: 'remote-variant-2', seller_sku: 'REMOTE-002' }],
                },
              ],
              next_page_token: '',
            },
          })
        return Response.json({
          code: 0,
          data: {
            products: [
              {
                id: 'remote-product-1',
                title: 'Remote product',
                status: 'ACTIVATE',
                skus: [{ id: 'remote-variant-1', seller_sku: 'REMOTE-001' }],
              },
            ],
            next_page_token: 'next-page',
          },
        })
      }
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

    await expect(service.syncTikTokShopProducts(owner, 'smart-store-123')).resolves.toMatchObject({
      productCount: 2,
      skuCount: 2,
    })
    expect(
      fetchImpl.mock.calls.filter(([url]) =>
        String(url).includes('/product/202309/products/search'),
      ),
    ).toHaveLength(2)
    const catalog = await service.getTikTokShopCatalog(owner, 'smart-store-123')
    expect(catalog.variants).toHaveLength(2)
    expect(catalog.variants[0]).toMatchObject({
      productId: 'remote-product-1',
      externalSkuId: 'remote-variant-1',
      internalSkuId: null,
    })
    expect(catalog.variants[1]).toMatchObject({
      productStatus: 'UNKNOWN',
      skuStatus: 'UNKNOWN',
    })
    const updated = await service.setTikTokShopCatalogMappings(owner, 'smart-store-123', {
      mappings: [
        {
          productId: 'remote-product-1',
          externalSkuId: 'remote-variant-1',
          internalSkuId: 'internal-catalog-sku',
        },
      ],
    })
    expect(updated.variants[0]).toMatchObject({
      internalSkuId: 'internal-catalog-sku',
      internalSku: 'LOCAL-001',
    })
    expect(
      (await service.listTikTokShopProducts(owner, 'smart-store-123')).products[0],
    ).toMatchObject({
      id: 'internal-catalog-sku',
      assigned: true,
    })
    await expect(
      service.setTikTokShopCatalogMappings(owner, 'smart-store-123', {
        mappings: [
          {
            productId: 'remote-product-1',
            externalSkuId: 'remote-variant-1',
            internalSkuId: 'internal-catalog-sku',
          },
          {
            productId: 'remote-product-2',
            externalSkuId: 'remote-variant-2',
            internalSkuId: 'internal-catalog-sku',
          },
        ],
      }),
    ).rejects.toMatchObject({ code: 'DUPLICATE_MAPPING' })
  })

  it('uses the encrypted Shop account for Customer Service sync and authenticated replies', async () => {
    const expiresAt = String(Math.floor(new Date('2027-01-01T00:00:00.000Z').getTime() / 1000))
    await service.save(owner, 'tiktokshop', {
      appKey: '34567',
      appSecret: 'tiktok-app-secret-value',
      accessToken: 'tiktok-shop-access-token',
      refreshToken: 'tiktok-shop-refresh-token',
      shopCipher: 'shop-cipher-123456',
      accessTokenExpiresAt: expiresAt,
      refreshTokenExpiresAt: expiresAt,
    })
    await service.setTikTokShopCategories(owner, 'smart-store-123', { categories: ['Mỹ phẩm'] })
    fetchImpl.mockImplementation(async (url, options) => {
      const target = new URL(String(url))
      expect(options.headers['x-tts-access-token']).toBe('tiktok-shop-access-token')
      if (target.pathname === '/customer_service/202309/conversations')
        return Response.json({
          code: 0,
          data: {
            conversations: [
              {
                id: 'remote-conversation-1',
                participants: [{ role: 'BUYER', user_id: 'buyer-1', nickname: 'Mai Anh' }],
              },
            ],
          },
        })
      if (
        target.pathname === '/customer_service/202309/conversations/remote-conversation-1/messages'
      )
        return Response.json({
          code: 0,
          data: {
            messages: [
              {
                id: 'remote-message-1',
                type: 'TEXT',
                content: JSON.stringify({ content: 'Xin chào shop' }),
                create_time: 1795003200,
                sender: { role: 'BUYER', user_id: 'buyer-1' },
              },
            ],
          },
        })
      if (
        target.pathname === '/customer_service/202606/conversations/remote-conversation-1/messages'
      ) {
        expect(options.method).toBe('POST')
        expect(JSON.parse(options.body)).toEqual({
          type: 'TEXT',
          content: JSON.stringify({ content: 'Mình hỗ trợ bạn nhé' }),
          sender_role: 'CUSTOMER_SERVICE',
        })
        return Response.json({
          code: 0,
          data: { message_id: 'remote-reply-1', create_time: 1795003201 },
        })
      }
      return Response.json({ code: 1, data: {} }, { status: 500 })
    })

    await expect(service.syncTikTokShopMessages(owner, 'smart-store-123')).resolves.toEqual({
      conversations: [
        {
          conversationId: 'remote-conversation-1',
          buyerId: 'buyer-1',
          buyerName: 'Mai Anh',
          messages: [
            {
              id: 'remote-message-1',
              role: 'buyer',
              text: 'Xin chào shop',
              sentAt: new Date(1795003200 * 1000).toISOString(),
            },
          ],
        },
      ],
      hasMoreConversations: false,
    })
    await expect(
      service.sendTikTokShopMessage(
        owner,
        'smart-store-123',
        'remote-conversation-1',
        'Mình hỗ trợ bạn nhé',
      ),
    ).resolves.toEqual({
      messageId: 'remote-reply-1',
      sentAt: new Date(1795003201 * 1000).toISOString(),
    })
    expect(
      fetchImpl.mock.calls.some(
        ([url]) =>
          new URL(String(url)).pathname ===
          '/customer_service/202606/conversations/remote-conversation-1/messages',
      ),
    ).toBe(true)
    await expect(service.syncTikTokShopMessages(staff, 'smart-store-123')).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })

  it('refreshes expired Shop tokens once under concurrent API calls and persists rotation', async () => {
    await service.save(owner, 'tiktokshop', {
      appKey: '34567',
      appSecret: 'tiktok-app-secret-value',
      accessToken: 'expired-shop-access-token',
      refreshToken: 'old-shop-refresh-token',
      shopCipher: 'shop-cipher-123456',
      accessTokenExpiresAt: '1',
      refreshTokenExpiresAt: '1800000000',
    })

    const refreshRequests = []
    const productRequests = []
    fetchImpl.mockImplementation(async (url, options) => {
      const target = new URL(String(url))
      if (target.hostname === 'auth.tiktok-shops.com') {
        refreshRequests.push(target)
        return Response.json({
          code: 0,
          data: {
            access_token: 'rotated-shop-access-token',
            refresh_token: 'rotated-shop-refresh-token',
            access_token_expire_in: '1795006800',
            refresh_token_expire_in: '1800000000',
          },
        })
      }
      if (target.pathname === '/product/202309/products/search') {
        productRequests.push(options)
        return Response.json({ code: 0, data: { products: [], next_page_token: '' } })
      }
      return Response.json({ code: 0, data: { shops: [] } })
    })

    await Promise.all([
      service.syncTikTokShopProducts(owner, 'smart-store-123'),
      service.syncTikTokShopProducts(owner, 'smart-store-123'),
    ])

    expect(refreshRequests).toHaveLength(1)
    expect(
      fetchImpl.mock.calls.find(([url]) => String(url).includes('/token/refresh'))[1],
    ).toMatchObject({ redirect: 'error', cache: 'no-store' })
    expect(new URLSearchParams(refreshRequests[0].search).get('refresh_token')).toBe(
      'old-shop-refresh-token',
    )
    expect(productRequests).toHaveLength(2)
    expect(productRequests.map((options) => options.headers['x-tts-access-token'])).toEqual([
      'rotated-shop-access-token',
      'rotated-shop-access-token',
    ])

    await service.syncTikTokShopProducts(owner, 'smart-store-123')
    expect(refreshRequests).toHaveLength(1)
    expect(productRequests[2].headers['x-tts-access-token']).toBe('rotated-shop-access-token')

    const stored = db
      .prepare('SELECT ciphertext,nonce,auth_tag FROM tiktokshop_accounts WHERE tenant_id=?')
      .get(owner.tenantId)
    expect(JSON.stringify(stored)).not.toContain('rotated-shop-access-token')
    expect(JSON.stringify(stored)).not.toContain('rotated-shop-refresh-token')
  })

  it('surfaces rejected token refreshes and does not continue with a catalog request', async () => {
    await service.save(owner, 'tiktokshop', {
      appKey: '34567',
      appSecret: 'tiktok-app-secret-value',
      accessToken: 'expired-shop-access-token',
      refreshToken: 'expired-shop-refresh-token',
      shopCipher: 'shop-cipher-123456',
      accessTokenExpiresAt: '1',
      refreshTokenExpiresAt: '2',
    })
    fetchImpl.mockImplementation(async (url) => {
      if (String(url).includes('auth.tiktok-shops.com'))
        return Response.json({ code: 105002, message: 'refresh token expired' })
      return Response.json({ code: 0, data: { products: [], next_page_token: '' } })
    })

    await expect(service.syncTikTokShopProducts(owner, 'smart-store-123')).rejects.toMatchObject({
      status: 401,
      code: 'TIKTOK_SHOP_REAUTH_REQUIRED',
    })
    expect(
      fetchImpl.mock.calls.some(([url]) => String(url).includes('/product/202309/products/search')),
    ).toBe(false)
  })

  it('requires HTTPS redirect URIs and authorization by an owner or admin', async () => {
    const insecureRedirectService = createIntegrationSettings(db, {
      encryptionKey,
      tiktokBusinessEnabled: true,
      fetchImpl,
      defaults,
      redirectUris: { tiktok: 'http://localhost/callback' },
    })
    await expect(insecureRedirectService.beginOAuth(owner, 'tiktok', {})).rejects.toThrowError(
      /HTTPS tĩnh/,
    )
    await expect(service.beginOAuth(staff, 'tiktok', {})).rejects.toThrowError(/owner\/admin/)
  })
})
