import { transaction } from '../../database.mjs'
import { cleanClientKey, cleanSecret, fail, hasControls, isRecord } from './integration-helpers.mjs'
import { parseProviderName } from './schema.mjs'

export function createOAuthFlows({
  db,
  defaults,
  redirectUris,
  tiktokBusinessEnabled,
  fetchImpl,
  now,
  access,
  vault,
  providerChecker,
}) {
  const { requireAdmin } = access
  const {
    readStored,
    saveOAuthState,
    consumeOAuthState,
    readProviderJson,
    storeOAuthCredentials,
    storeTikTokShopAccounts,
  } = vault
  const { key } = vault
  const { checkProvider } = providerChecker
  const redirectUriFor = (provider) => {
    const redirectUri = redirectUris[provider]
    let parsed
    try {
      parsed = new URL(redirectUri)
    } catch {
      fail(503, 'OAUTH_REDIRECT_NOT_CONFIGURED', `Chưa cấu hình URL chuyển hướng ${provider}.`)
    }
    if (
      parsed.protocol !== 'https:' ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash
    )
      fail(503, 'OAUTH_REDIRECT_INVALID', `URL chuyển hướng ${provider} phải là HTTPS tĩnh.`)
    return parsed.href
  }

  const isSecureRedirectUriConfigured = (provider) => {
    try {
      const parsed = new URL(redirectUris[provider])
      return (
        parsed.protocol === 'https:' &&
        !parsed.username &&
        !parsed.password &&
        !parsed.search &&
        !parsed.hash
      )
    } catch {
      return false
    }
  }

  const isTikTokShopOAuthReady = (hasSavedCredentials) =>
    Boolean(
      key &&
      (hasSavedCredentials ||
        (typeof defaults.tiktokshop?.appKey === 'string' &&
          defaults.tiktokshop.appKey.trim() &&
          typeof defaults.tiktokshop?.appSecret === 'string' &&
          defaults.tiktokshop.appSecret.trim())) &&
      typeof defaults.tiktokshop?.serviceId === 'string' &&
      defaults.tiktokshop.serviceId.trim() &&
      isSecureRedirectUriConfigured('tiktokshop'),
    )

  return {
    isTikTokShopOAuthReady,
    beginOAuth(actor, provider, input) {
      requireAdmin(actor)
      if (provider === 'tiktok' && !tiktokBusinessEnabled)
        fail(404, 'INTEGRATION_DISABLED', 'Tích hợp TikTok Business đang tạm ngưng.')
      const validatedProvider = parseProviderName(providerChecker.providerName(provider))
      if (!['tiktok', 'tiktokshop'].includes(validatedProvider))
        fail(404, 'INTEGRATION_NOT_FOUND', 'Nhà cung cấp không được hỗ trợ.')
      if (!isRecord(input)) fail(400, 'INVALID_FIELDS', 'Thông tin OAuth không hợp lệ.')
      const redirectUri = redirectUriFor(provider)
      let credentials
      let authorizationUrl
      if (provider === 'tiktok') {
        if (
          Object.keys(input).some(
            (field) => !['clientKey', 'clientSecret', 'scope', 'portalMode'].includes(field),
          )
        )
          fail(400, 'INVALID_FIELDS', 'TikTok OAuth có trường không được hỗ trợ.')
        const portalMode = input.portalMode === 'business_api' ? 'business_api' : 'login_kit'
        const scope =
          typeof input.scope === 'string' && input.scope.trim()
            ? input.scope.trim()
            : 'user.info.basic'
        credentials = {
          clientKey: cleanClientKey(
            input.clientKey || defaults.tiktok?.clientKey,
            'TikTok Client Key',
          ),
          clientSecret: cleanSecret(
            input.clientSecret || defaults.tiktok?.clientSecret,
            'TikTok Client Secret',
          ),
          redirectUri,
          portalMode,
        }
        if (portalMode === 'business_api') {
          authorizationUrl = new URL('https://business-api.tiktok.com/portal/auth')
          authorizationUrl.search = new URLSearchParams({
            app_id: credentials.clientKey,
            redirect_uri: redirectUri,
            state: '',
          }).toString()
        } else {
          authorizationUrl = new URL('https://www.tiktok.com/v2/auth/authorize/')
          authorizationUrl.search = new URLSearchParams({
            client_key: credentials.clientKey,
            response_type: 'code',
            scope,
            redirect_uri: redirectUri,
            state: '',
          }).toString()
        }
      } else {
        if (Object.keys(input).some((field) => !['appKey', 'appSecret'].includes(field)))
          fail(400, 'INVALID_FIELDS', 'TikTok Shop OAuth chỉ nhận App Key và App Secret.')
        const existingCredentials = readStored(actor, 'tiktokshop')
        const appKey = input.appKey || existingCredentials?.appKey || defaults.tiktokshop?.appKey
        const appSecret =
          input.appSecret || existingCredentials?.appSecret || defaults.tiktokshop?.appSecret
        const serviceId = defaults.tiktokshop?.serviceId
        if (!serviceId)
          fail(
            503,
            'TIKTOK_SHOP_OAUTH_NOT_CONFIGURED',
            'Máy chủ chưa cấu hình TIKTOK_SHOP_SERVICE_ID.',
          )
        credentials = {
          appKey: cleanClientKey(appKey, 'TikTok Shop App Key'),
          appSecret: cleanSecret(appSecret, 'TikTok Shop App Secret'),
          redirectUri,
        }
        authorizationUrl = new URL('https://services.tiktokshop.com/open/authorize')
        authorizationUrl.search = new URLSearchParams({
          service_id: cleanClientKey(serviceId, 'TikTok Shop Service ID'),
          state: '',
        }).toString()
      }
      const state = saveOAuthState(actor, provider, credentials)
      authorizationUrl.searchParams.set('state', state)
      return {
        authorizationUrl: authorizationUrl.href,
        callbackOrigin: new URL(redirectUri).origin,
      }
    },
    async completeOAuth(provider, params) {
      if (provider === 'tiktok' && !tiktokBusinessEnabled)
        fail(404, 'INTEGRATION_DISABLED', 'Tích hợp TikTok Business đang tạm ngưng.')
      const validatedProvider = parseProviderName(providerChecker.providerName(provider))
      if (!['tiktok', 'tiktokshop'].includes(validatedProvider))
        fail(404, 'INTEGRATION_NOT_FOUND', 'Nhà cung cấp không được hỗ trợ.')
      for (const name of ['state', 'code', 'error'])
        if (params.getAll(name).length > 1)
          fail(400, 'OAUTH_CALLBACK_INVALID', 'Phản hồi OAuth có tham số lặp.')
      const { row, credentials } = consumeOAuthState(provider, params.get('state'))
      const initiator = db
        .prepare('SELECT role,active FROM users WHERE id=? AND tenant_id=?')
        .get(row.user_id, row.tenant_id)
      if (!initiator || initiator.active !== 1 || !['owner', 'admin'].includes(initiator.role))
        fail(403, 'FORBIDDEN', 'Người bắt đầu kết nối không còn quyền quản lý tích hợp.')
      if (params.get('error'))
        fail(400, 'OAUTH_DENIED', 'Bạn đã hủy hoặc TikTok từ chối yêu cầu kết nối.')
      const code = params.get('code') || params.get('auth_code')
      if (typeof code !== 'string' || !code.trim() || code.length > 4096 || hasControls(code))
        fail(400, 'OAUTH_CODE_INVALID', 'TikTok không trả về mã ủy quyền hợp lệ.')
      const redirectUri = credentials.redirectUri
      const timeout = { signal: AbortSignal.timeout(10000) }
      let accountName
      let savedCredentials
      let authorizedShops = []
      if (provider === 'tiktok') {
        if (credentials.portalMode === 'business_api') {
          let response
          try {
            response = await fetchImpl(
              'https://business-api.tiktok.com/open_api/v1.3/oauth2/access_token/',
              {
                method: 'POST',
                headers: {
                  Accept: 'application/json',
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  app_id: credentials.clientKey,
                  secret: credentials.clientSecret,
                  auth_code: code,
                }),
                ...timeout,
              },
            )
          } catch {
            fail(
              502,
              'OAUTH_EXCHANGE_FAILED',
              'Không thể đổi mã OAuth TikTok Business API. Hãy thử lại.',
            )
          }
          const bizJson = await readProviderJson(response, 'OAUTH_EXCHANGE_FAILED')
          const accessToken = bizJson?.data?.access_token
          if (typeof accessToken !== 'string' || !accessToken.trim()) {
            fail(
              502,
              'OAUTH_INVALID_RESPONSE',
              `TikTok Business API từ chối mã auth_code: ${bizJson?.message || 'Không có access_token'}`,
            )
          }
          const advertiserIds = Array.isArray(bizJson?.data?.advertiser_ids)
            ? bizJson.data.advertiser_ids.map(String)
            : []
          const openId = advertiserIds[0] || `biz_${Date.now()}`
          savedCredentials = {
            clientKey: credentials.clientKey,
            clientSecret: credentials.clientSecret,
            accessToken: cleanSecret(accessToken, 'TikTok access token'),
            refreshToken: '',
            openId: cleanClientKey(openId, 'TikTok open ID'),
            scope: Array.isArray(bizJson?.data?.scope) ? bizJson.data.scope.join(',') : '',
            accessTokenExpiresAt: '',
            refreshTokenExpiresAt: '',
          }
          accountName = `TikTok Business (${openId})`
        } else {
          const body = new URLSearchParams({
            client_key: credentials.clientKey,
            client_secret: credentials.clientSecret,
            code,
            grant_type: 'authorization_code',
            redirect_uri: redirectUri,
          })
          let response
          try {
            response = await fetchImpl('https://open.tiktokapis.com/v2/oauth/token/', {
              method: 'POST',
              headers: {
                Accept: 'application/json',
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body,
              ...timeout,
            })
          } catch {
            fail(
              502,
              'OAUTH_EXCHANGE_FAILED',
              'Không thể đổi mã OAuth TikTok. Hãy thử kết nối lại.',
            )
          }
          const token = await readProviderJson(response, 'OAUTH_EXCHANGE_FAILED')
          if (
            token?.error ||
            typeof token?.access_token !== 'string' ||
            typeof token?.refresh_token !== 'string' ||
            typeof token?.open_id !== 'string' ||
            !Number.isFinite(token?.expires_in) ||
            !Number.isFinite(token?.refresh_expires_in)
          )
            fail(502, 'OAUTH_INVALID_RESPONSE', 'TikTok trả về thông tin tài khoản không hợp lệ.')
          const openId = cleanClientKey(token.open_id, 'TikTok open ID')
          savedCredentials = {
            clientKey: credentials.clientKey,
            clientSecret: credentials.clientSecret,
            accessToken: cleanSecret(token.access_token, 'TikTok access token'),
            refreshToken: cleanSecret(token.refresh_token, 'TikTok refresh token'),
            openId,
            scope: typeof token.scope === 'string' ? token.scope.slice(0, 1000) : '',
            accessTokenExpiresAt: new Date(
              now().getTime() + Number(token.expires_in) * 1000,
            ).toISOString(),
            refreshTokenExpiresAt: new Date(
              now().getTime() + Number(token.refresh_expires_in) * 1000,
            ).toISOString(),
          }
          const accountSuffix = openId.replace(/[^A-Za-z0-9]/g, '').slice(-6)
          accountName = `TikTok account ${accountSuffix}`
        }
      } else {
        const tokenUrl = new URL('https://auth.tiktok-shops.com/api/v2/token/get')
        tokenUrl.search = new URLSearchParams({
          app_key: credentials.appKey,
          app_secret: credentials.appSecret,
          auth_code: code,
          grant_type: 'authorized_code',
        }).toString()
        let response
        try {
          response = await fetchImpl(tokenUrl, {
            headers: {
              Accept: 'application/json',
              'Cache-Control': 'no-store',
            },
            ...timeout,
          })
        } catch {
          fail(502, 'OAUTH_EXCHANGE_FAILED', 'Không thể đổi mã OAuth TikTok Shop. Hãy thử lại.')
        }
        const token = await readProviderJson(response, 'OAUTH_EXCHANGE_FAILED')
        if (
          !token?.data ||
          !['0', 0].includes(token.code) ||
          typeof token.data.access_token !== 'string' ||
          typeof token.data.refresh_token !== 'string'
        )
          fail(502, 'OAUTH_INVALID_RESPONSE', 'TikTok Shop trả về thông tin token không hợp lệ.')
        savedCredentials = {
          appKey: credentials.appKey,
          appSecret: credentials.appSecret,
          accessToken: cleanSecret(token.data.access_token, 'TikTok Shop access token'),
          refreshToken: cleanSecret(token.data.refresh_token, 'TikTok Shop refresh token'),
          shopCipher: '',
          accessTokenExpiresAt: String(token.data.access_token_expire_in ?? ''),
          refreshTokenExpiresAt: String(token.data.refresh_token_expire_in ?? ''),
        }
        const shop = await checkProvider('tiktokshop', savedCredentials)
        savedCredentials.shopCipher = shop.shopCipher
        savedCredentials.shopId = shop.shops[0].shopId
        accountName = shop.accountName
        authorizedShops = shop.shops
      }
      transaction(db, () => {
        storeOAuthCredentials(row.tenant_id, provider, savedCredentials, accountName)
        if (provider === 'tiktokshop')
          storeTikTokShopAccounts(row.tenant_id, savedCredentials, authorizedShops)
      })
      return {
        provider,
        accountName,
        openId: savedCredentials.openId || '',
        shopCipher: savedCredentials.shopCipher || '',
      }
    },
  }
}
