import {
  cleanClientKey,
  cleanId,
  cleanSecret,
  fail,
  isRecord,
  optionalSecret,
  providers,
  safeAccountName,
  sign,
} from './integration-helpers.mjs'

export function createProviderChecker({ fetchImpl, defaults, now, tiktokBusinessEnabled }) {
  const providerName = (provider) => {
    if (!providers.has(provider))
      fail(404, 'INTEGRATION_NOT_FOUND', 'Nh? cung c?p kh?ng ???c h? tr?.')
    if (provider === 'tiktok' && !tiktokBusinessEnabled)
      fail(404, 'INTEGRATION_DISABLED', 'T?ch h?p TikTok Business ?ang t?m ng?ng.')
    return provider
  }
  const normalizeInput = (provider, input) => {
    if (!isRecord(input)) fail(400, 'INVALID_FIELDS', 'Thông tin kết nối không hợp lệ.')
    if (provider === 'gemini') {
      if (Object.keys(input).some((field) => !['apiKey', 'model'].includes(field)))
        fail(400, 'INVALID_FIELDS', 'Chỉ chấp nhận apiKey và model.')
      const model =
        input.model === undefined
          ? defaults.gemini?.model || 'gemini-3.8-flash'
          : typeof input.model === 'string' && /^[A-Za-z0-9._-]{1,100}$/.test(input.model.trim())
            ? input.model.trim()
            : null
      if (!model) fail(422, 'INVALID_CREDENTIAL', 'Tên mô hình Gemini không hợp lệ.')
      return { apiKey: cleanSecret(input.apiKey, 'Gemini API key'), model }
    }
    if (provider === 'shopee') {
      const fields = ['partnerId', 'partnerKey', 'shopId', 'accessToken', 'refreshToken']
      if (Object.keys(input).some((field) => !fields.includes(field)))
        fail(400, 'INVALID_FIELDS', 'Thông tin Shopee có trường không được hỗ trợ.')
      return {
        partnerId: cleanId(input.partnerId, 'Shopee Partner ID'),
        partnerKey: cleanSecret(input.partnerKey, 'Shopee Partner Key'),
        shopId: cleanId(input.shopId, 'Shopee Shop ID'),
        accessToken: cleanSecret(input.accessToken, 'Shopee access token'),
        refreshToken: optionalSecret(input.refreshToken, 'Shopee refresh token'),
      }
    }
    if (provider === 'lazada') {
      const fields = ['appKey', 'appSecret', 'accessToken', 'refreshToken', 'region']
      if (Object.keys(input).some((field) => !fields.includes(field)))
        fail(400, 'INVALID_FIELDS', 'Thông tin Lazada có trường không được hỗ trợ.')
      const region = input.region === undefined ? 'vn' : input.region
      if (!['vn', 'sg', 'my', 'id', 'th', 'ph'].includes(region))
        fail(422, 'INVALID_CREDENTIAL', 'Khu vực Lazada không hợp lệ.')
      return {
        appKey: cleanId(input.appKey, 'Lazada App Key'),
        appSecret: cleanSecret(input.appSecret, 'Lazada App Secret'),
        accessToken: cleanSecret(input.accessToken, 'Lazada access token'),
        refreshToken: optionalSecret(input.refreshToken, 'Lazada refresh token'),
        region,
      }
    }
    if (provider === 'tiktok') {
      const fields = [
        'clientKey',
        'clientSecret',
        'accessToken',
        'refreshToken',
        'openId',
        'scope',
        'accessTokenExpiresAt',
        'refreshTokenExpiresAt',
      ]
      if (Object.keys(input).some((field) => !fields.includes(field)))
        fail(400, 'INVALID_FIELDS', 'Thông tin TikTok có trường không được hỗ trợ.')
      return {
        clientKey: cleanClientKey(input.clientKey, 'TikTok Client Key'),
        clientSecret: cleanSecret(input.clientSecret, 'TikTok Client Secret'),
        accessToken: cleanSecret(input.accessToken, 'TikTok access token'),
        refreshToken: optionalSecret(input.refreshToken, 'TikTok refresh token'),
        openId: cleanClientKey(input.openId, 'TikTok open ID'),
        scope: typeof input.scope === 'string' ? input.scope.slice(0, 1000) : '',
        accessTokenExpiresAt:
          typeof input.accessTokenExpiresAt === 'string' ? input.accessTokenExpiresAt : '',
        refreshTokenExpiresAt:
          typeof input.refreshTokenExpiresAt === 'string' ? input.refreshTokenExpiresAt : '',
      }
    }
    if (provider === 'tiktokshop') {
      const fields = [
        'appKey',
        'appSecret',
        'accessToken',
        'refreshToken',
        'shopCipher',
        'accessTokenExpiresAt',
        'refreshTokenExpiresAt',
      ]
      if (Object.keys(input).some((field) => !fields.includes(field)))
        fail(400, 'INVALID_FIELDS', 'Thông tin TikTok Shop có trường không được hỗ trợ.')
      return {
        appKey: cleanClientKey(input.appKey, 'TikTok Shop App Key'),
        appSecret: cleanSecret(input.appSecret, 'TikTok Shop App Secret'),
        accessToken: cleanSecret(input.accessToken, 'TikTok Shop access token'),
        refreshToken: optionalSecret(input.refreshToken, 'TikTok Shop refresh token'),
        shopCipher: optionalSecret(input.shopCipher, 'TikTok Shop shop cipher'),
        accessTokenExpiresAt:
          typeof input.accessTokenExpiresAt === 'string' ? input.accessTokenExpiresAt : '',
        refreshTokenExpiresAt:
          typeof input.refreshTokenExpiresAt === 'string' ? input.refreshTokenExpiresAt : '',
      }
    }
    if (Object.keys(input).some((field) => field !== 'botToken'))
      fail(400, 'INVALID_FIELDS', 'Chỉ chấp nhận botToken.')
    const botToken = cleanSecret(input.botToken, 'Telegram bot token')
    if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(botToken))
      fail(422, 'INVALID_CREDENTIAL', 'Telegram bot token không đúng định dạng.')
    return { botToken }
  }

  const checkProvider = async (provider, credentials) => {
    if (typeof fetchImpl !== 'function')
      fail(503, 'INTEGRATION_TEST_UNAVAILABLE', 'Máy chủ không hỗ trợ kiểm tra kết nối.')
    const timeout = { signal: AbortSignal.timeout(10000) }
    let response
    try {
      if (provider === 'gemini') {
        response = await fetchImpl('https://generativelanguage.googleapis.com/v1beta/models', {
          headers: { Accept: 'application/json', 'x-goog-api-key': credentials.apiKey },
          ...timeout,
        })
      } else if (provider === 'telegram') {
        response = await fetchImpl(`https://api.telegram.org/bot${credentials.botToken}/getMe`, {
          headers: { Accept: 'application/json' },
          ...timeout,
        })
      } else if (provider === 'tiktok') {
        response = await fetchImpl(
          'https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name',
          {
            headers: {
              Accept: 'application/json',
              Authorization: `Bearer ${credentials.accessToken}`,
            },
            ...timeout,
          },
        )
      } else if (provider === 'shopee') {
        const path = '/api/v2/shop/get_shop_info'
        const timestamp = Math.floor(now().getTime() / 1000)
        const signature = sign(
          credentials.partnerKey,
          `${credentials.partnerId}${path}${timestamp}${credentials.accessToken}${credentials.shopId}`,
        )
        const url = new URL(`https://partner.shopeemobile.com${path}`)
        url.search = new URLSearchParams({
          partner_id: credentials.partnerId,
          timestamp: String(timestamp),
          access_token: credentials.accessToken,
          shop_id: credentials.shopId,
          sign: signature,
        }).toString()
        response = await fetchImpl(url, {
          headers: { Accept: 'application/json' },
          ...timeout,
        })
      } else if (provider === 'lazada') {
        const path = '/seller/get'
        const timestamp = String(now().getTime())
        const parameters = {
          app_key: credentials.appKey,
          timestamp,
          sign_method: 'hmac',
          access_token: credentials.accessToken,
        }
        const canonical = `${path}${Object.keys(parameters)
          .sort()
          .map((key) => `${key}${parameters[key]}`)
          .join('')}`
        const parametersWithSignature = {
          ...parameters,
          sign: sign(credentials.appSecret, canonical, true),
        }
        const hosts = {
          vn: 'api.lazada.vn',
          sg: 'api.lazada.sg',
          my: 'api.lazada.com.my',
          id: 'api.lazada.co.id',
          th: 'api.lazada.co.th',
          ph: 'api.lazada.com.ph',
        }
        const url = new URL(`https://${hosts[credentials.region]}/rest${path}`)
        url.search = new URLSearchParams(parametersWithSignature).toString()
        response = await fetchImpl(url, {
          headers: { Accept: 'application/json' },
          ...timeout,
        })
      } else {
        const path = '/authorization/202309/shops'
        const timestamp = String(Math.floor(now().getTime() / 1000))
        const parameters = { app_key: credentials.appKey, timestamp }
        const canonical = `${path}${Object.keys(parameters)
          .sort()
          .map((key) => `${key}${parameters[key]}`)
          .join('')}`
        const signature = sign(
          credentials.appSecret,
          `${credentials.appSecret}${canonical}${credentials.appSecret}`,
        )
        const url = new URL(`https://open-api.tiktokglobalshop.com${path}`)
        url.search = new URLSearchParams({ ...parameters, sign: signature }).toString()
        response = await fetchImpl(url, {
          headers: {
            Accept: 'application/json',
            'x-tts-access-token': credentials.accessToken,
            'x-tts-app-key': credentials.appKey,
            'x-tts-timestamp': timestamp,
            'x-tts-signature': signature,
          },
          ...timeout,
        })
      }
    } catch {
      fail(502, 'INTEGRATION_TEST_FAILED', 'Không thể kết nối nhà cung cấp. Hãy thử lại.')
    }
    if (!response.ok)
      fail(422, 'INTEGRATION_CREDENTIAL_REJECTED', 'Nhà cung cấp từ chối thông tin xác thực.')
    let result
    try {
      result = await response.json()
    } catch {
      fail(502, 'INTEGRATION_INVALID_RESPONSE', 'Nhà cung cấp trả về dữ liệu không hợp lệ.')
    }
    if (provider === 'gemini') {
      if (!Array.isArray(result?.models))
        fail(422, 'INTEGRATION_CREDENTIAL_REJECTED', 'Gemini không chấp nhận API key này.')
      return { accountName: 'Google Gemini' }
    }
    if (provider === 'telegram') {
      if (result?.ok !== true || result.result?.is_bot !== true)
        fail(422, 'INTEGRATION_CREDENTIAL_REJECTED', 'Token không phải bot Telegram hợp lệ.')
      return { accountName: `@${safeAccountName(result.result.username, 'Telegram bot')}` }
    }
    if (provider === 'tiktok') {
      if (typeof result?.data?.user?.open_id !== 'string')
        fail(422, 'INTEGRATION_CREDENTIAL_REJECTED', 'TikTok không chấp nhận quyền người dùng.')
      return {
        accountName: safeAccountName(
          result.data.user.display_name,
          `TikTok ${result.data.user.open_id.slice(-6)}`,
        ),
      }
    }
    if (provider === 'shopee') {
      if (!isRecord(result?.response) || result.error)
        fail(
          422,
          'INTEGRATION_CREDENTIAL_REJECTED',
          'Shopee không chấp nhận thông tin kết nối này.',
        )
      return {
        accountName: safeAccountName(
          result.response.shop_name,
          `Shopee shop ${credentials.shopId}`,
        ),
      }
    }
    if (provider === 'lazada') {
      if (!isRecord(result?.data) || (result.code && !['0', 0].includes(result.code)))
        fail(
          422,
          'INTEGRATION_CREDENTIAL_REJECTED',
          'Lazada không chấp nhận thông tin kết nối này.',
        )
      return {
        accountName: safeAccountName(
          result.data.name || result.data.shop_name || result.data.seller_name,
          'Lazada seller',
        ),
      }
    }
    const shops = result?.data?.shops
    if (
      !Array.isArray(shops) ||
      !shops.length ||
      (result.code !== undefined && !['0', 0].includes(result.code))
    )
      fail(422, 'INTEGRATION_CREDENTIAL_REJECTED', 'TikTok Shop không trả về shop được cấp quyền.')
    const accounts = shops.map((shop) => {
      const shopId =
        shop?.shop_id == null ? (shop?.id == null ? '' : String(shop.id)) : String(shop.shop_id)
      const shopCipher =
        typeof shop?.cipher === 'string'
          ? shop.cipher
          : typeof shop?.shop_cipher === 'string'
            ? shop.shop_cipher
            : ''
      if (!shopId || !shopCipher) {
        fail(502, 'INTEGRATION_INVALID_RESPONSE', 'TikTok Shop trả về thông tin shop không hợp lệ.')
      }
      return {
        shopId: cleanClientKey(shopId, 'TikTok Shop ID'),
        shopCipher: cleanClientKey(shopCipher, 'TikTok Shop cipher'),
        accountName: safeAccountName(
          shop.shop_name || shop.name || shopId,
          `TikTok Shop ${shopId}`,
        ),
      }
    })
    return {
      accountName: accounts[0].accountName,
      shopCipher: accounts[0].shopCipher,
      shops: accounts,
    }
  }

  return { providerName, normalizeInput, checkProvider }
}
