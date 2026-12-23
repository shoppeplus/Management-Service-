import { createTikTokShopCustomerService } from './tiktokshop-customer-service.mjs'
import { cleanClientKey, cleanSecret, fail, isRecord, sign } from './integration-helpers.mjs'

export function createTikTokShopApi({ fetchImpl, now, access, vault }) {
  const { requireAdmin, requireInboxMessagePermission, requireShopExists } = access
  const {
    getTikTokShopAccount,
    readTikTokShopAccountCredentials,
    encryptWithAad,
    upsertTikTokShopAccount,
  } = vault
  const tikTokShopRefreshes = new Map()
  const refreshTikTokShopAccount = async (tenantId, shopId, row, credentials) => {
    const expiresAt = Number(credentials.accessTokenExpiresAt)
    if (!Number.isFinite(expiresAt) || expiresAt > Math.floor(now().getTime() / 1000) + 300)
      return credentials
    if (!credentials.refreshToken)
      fail(
        401,
        'TIKTOK_SHOP_REAUTH_REQUIRED',
        'TikTok Shop hết hạn đăng nhập. Ngắt kết nối rồi ủy quyền lại Shop.',
      )
    const key = `${tenantId}:${shopId}`
    const existing = tikTokShopRefreshes.get(key)
    if (existing) return existing
    const refreshing = (async () => {
      const url = new URL('https://auth.tiktok-shops.com/api/v2/token/refresh')
      url.search = new URLSearchParams({
        app_key: credentials.appKey,
        app_secret: credentials.appSecret,
        refresh_token: credentials.refreshToken,
        grant_type: 'refresh_token',
      }).toString()
      let response
      try {
        response = await fetchImpl(url, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(10000),
        })
      } catch {
        fail(502, 'TIKTOK_SHOP_TOKEN_REFRESH_FAILED', 'Không thể gia hạn phiên TikTok Shop.')
      }
      let result
      try {
        result = await response.json()
      } catch {
        fail(
          502,
          'TIKTOK_SHOP_TOKEN_REFRESH_FAILED',
          'TikTok Shop trả về dữ liệu token không hợp lệ.',
        )
      }
      if (
        !response.ok ||
        !result?.data ||
        !['0', 0].includes(result.code) ||
        typeof result.data.access_token !== 'string' ||
        typeof result.data.refresh_token !== 'string'
      )
        fail(
          401,
          'TIKTOK_SHOP_REAUTH_REQUIRED',
          'TikTok Shop từ chối gia hạn phiên. Ngắt kết nối rồi ủy quyền lại Shop.',
        )
      const refreshed = {
        ...credentials,
        accessToken: cleanSecret(result.data.access_token, 'TikTok Shop access token'),
        refreshToken: cleanSecret(result.data.refresh_token, 'TikTok Shop refresh token'),
        accessTokenExpiresAt: String(result.data.access_token_expire_in ?? ''),
        refreshTokenExpiresAt: String(result.data.refresh_token_expire_in ?? ''),
      }
      const encrypted = encryptWithAad(`${tenantId}:tiktokshop:${shopId}`, refreshed)
      const timestamp = now().toISOString()
      await upsertTikTokShopAccount.run(
        tenantId,
        shopId,
        encrypted.ciphertext,
        encrypted.nonce,
        encrypted.authTag,
        row.account_name,
        row.created_at,
        timestamp,
      )
      return refreshed
    })()
    tikTokShopRefreshes.set(key, refreshing)
    try {
      return await refreshing
    } finally {
      tikTokShopRefreshes.delete(key)
    }
  }

  const tiktokShopApi = async (
    actor,
    shopId,
    path,
    { method = 'GET', query = {}, body, allowInboxReply = false } = {},
  ) => {
    if (allowInboxReply) await requireInboxMessagePermission(actor)
    else await requireAdmin(actor)
    const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
    await requireShopExists(actor.tenantId, cleanShopId)
    if (typeof fetchImpl !== 'function')
      fail(503, 'TIKTOK_SHOP_API_UNAVAILABLE', 'Máy chủ chưa cấu hình kết nối TikTok Shop.')
    const row = await getTikTokShopAccount.get(actor.tenantId, cleanShopId)
    const credentials = await refreshTikTokShopAccount(
      actor.tenantId,
      cleanShopId,
      row,
      readTikTokShopAccountCredentials(row),
    )
    const timestamp = String(Math.floor(now().getTime() / 1000))
    const parameters = {
      app_key: credentials.appKey,
      shop_cipher: credentials.shopCipher,
      timestamp,
      ...query,
    }
    const parameterString = Object.keys(parameters)
      .sort()
      .map((key) => `${key}${parameters[key]}`)
      .join('')
    const bodyText = body === undefined ? '' : JSON.stringify(body)
    const signature = sign(
      credentials.appSecret,
      `${credentials.appSecret}${path}${parameterString}${bodyText}${credentials.appSecret}`,
    )
    const url = new URL(`https://open-api.tiktokglobalshop.com${path}`)
    url.search = new URLSearchParams({ ...parameters, sign: signature }).toString()
    let response
    try {
      response = await fetchImpl(url, {
        method,
        headers: {
          Accept: 'application/json',
          'x-tts-access-token': credentials.accessToken,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: bodyText }),
        signal: AbortSignal.timeout(15000),
      })
    } catch {
      fail(502, 'TIKTOK_SHOP_API_FAILED', 'Không thể kết nối TikTok Shop. Hãy thử đồng bộ lại.')
    }
    let result
    try {
      result = await response.json()
    } catch {
      fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về dữ liệu không hợp lệ.')
    }
    if (!response.ok || !['0', 0].includes(result?.code))
      fail(
        response.status === 401 ? 401 : response.status === 429 ? 429 : 502,
        response.status === 401 ? 'TIKTOK_SHOP_REAUTH_REQUIRED' : 'TIKTOK_SHOP_API_FAILED',
        response.status === 401
          ? 'TikTok Shop từ chối phiên đăng nhập. Ngắt kết nối rồi ủy quyền lại Shop.'
          : 'TikTok Shop từ chối yêu cầu đồng bộ. Kiểm tra quyền API và thử lại.',
      )
    if (!isRecord(result.data))
      fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về dữ liệu không hợp lệ.')
    return result.data
  }

  const tiktokShopCustomerService = createTikTokShopCustomerService({
    api: (actor, shopId, path, options) => tiktokShopApi(actor, shopId, path, options),
    replyApi: (actor, shopId, path, options) =>
      tiktokShopApi(actor, shopId, path, { ...options, allowInboxReply: true }),
    now,
  })

  const inboxOperations = {
    async syncTikTokShopMessages(actor, shopId) {
      await requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      await requireShopExists(actor.tenantId, cleanShopId)
      return tiktokShopCustomerService.sync(actor, cleanShopId)
    },
    async sendTikTokShopMessage(actor, shopId, conversationId, messageText) {
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      const cleanConversationId = cleanClientKey(conversationId, 'TikTok Shop conversation ID')
      await requireShopExists(actor.tenantId, cleanShopId)
      return tiktokShopCustomerService.send(actor, cleanShopId, cleanConversationId, messageText)
    },
  }
  return { tiktokShopApi, ...inboxOperations }
}
