import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
} from 'node:crypto'
import { DomainError, transaction } from '../../database.mjs'
import { hierarchyTierForRole, permissionsForUser } from '../../access-control.mjs'
import { isProductCategoryInScope } from '../business/category-scope.mjs'
import { createTikTokShopCustomerService } from './tiktokshop-customer-service.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

const providerNames = ['gemini', 'telegram', 'shopee', 'lazada', 'tiktok', 'tiktokshop']
const providers = new Set(providerNames)
const tikTokShopCatalogStatuses = new Set([
  'ACTIVATE',
  'DEACTIVATE',
  'SELLER_DEACTIVATED',
  'FREEZE',
  'DELETED',
  'DRAFT',
])
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const hasControls = (value) =>
  Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return (code < 32 && ![9, 10, 13].includes(code)) || code === 127
  })

const keyFromBase64 = (value) => {
  if (typeof value !== 'string') return null
  const key = Buffer.from(value, 'base64')
  return key.length === 32 && key.toString('base64') === value ? key : null
}

const cleanSecret = (value, label) => {
  if (
    typeof value !== 'string' ||
    value.trim().length < 8 ||
    value.length > 2000 ||
    hasControls(value)
  )
    fail(422, 'INVALID_CREDENTIAL', `${label} không hợp lệ.`)
  return value.trim()
}

const cleanId = (value, label) => {
  if (typeof value !== 'string' || !/^\d{1,30}$/.test(value.trim()))
    fail(422, 'INVALID_CREDENTIAL', `${label} không hợp lệ.`)
  return value.trim()
}

const cleanClientKey = (value, label) => {
  if (typeof value !== 'string' || !/^[A-Za-z0-9._-]{1,128}$/.test(value.trim()))
    fail(422, 'INVALID_CREDENTIAL', `${label} không hợp lệ.`)
  return value.trim()
}

const optionalSecret = (value, label) =>
  value === undefined || value === '' ? '' : cleanSecret(value, label)

const safeAccountName = (value, fallback) =>
  typeof value === 'string' && value.trim()
    ? Array.from(value)
        .filter((character) => {
          const code = character.charCodeAt(0)
          return (code >= 32 && code !== 127) || code === 9
        })
        .join('')
        .trim()
        .slice(0, 120)
    : fallback
const normalizeCategory = (value) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .trim()
    .toLowerCase()

const sign = (secret, value, uppercase = false) => {
  const digest = createHmac('sha256', secret).update(value).digest('hex')
  return uppercase ? digest.toUpperCase() : digest
}

export function createIntegrationSettings(
  db,
  {
    encryptionKey = process.env.INTEGRATION_ENCRYPTION_KEY,
    tiktokBusinessEnabled = process.env.TIKTOK_BUSINESS_ENABLED === 'true',
    fetchImpl = globalThis.fetch,
    defaults = {
      gemini: {
        apiKey: process.env.GEMINI_API_KEY || '',
        model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
      },
      telegram: { botToken: process.env.TELEGRAM_BOT_TOKEN || '' },
      shopee: {},
      lazada: {},
      tiktok: {
        clientKey: process.env.TIKTOK_CLIENT_KEY || '',
        clientSecret: process.env.TIKTOK_CLIENT_SECRET || '',
      },
      tiktokshop: {
        appKey: process.env.TIKTOK_SHOP_APP_KEY || '',
        appSecret: process.env.TIKTOK_SHOP_APP_SECRET || '',
        serviceId: process.env.TIKTOK_SHOP_SERVICE_ID || '',
      },
    },
    redirectUris = {
      tiktok: process.env.TIKTOK_REDIRECT_URI || '',
      tiktokshop: process.env.TIKTOK_SHOP_REDIRECT_URI || '',
    },
    now = () => new Date(),
  } = {},
) {
  const key = keyFromBase64(encryptionKey)
  const getRow = db.prepare(
    'SELECT ciphertext,nonce,auth_tag,account_name FROM integration_credentials WHERE tenant_id=? AND provider=?',
  )
  const upsert = db.prepare(
    `INSERT INTO integration_credentials(tenant_id,provider,ciphertext,nonce,auth_tag,account_name,created_at,updated_at)
     VALUES(?,?,?,?,?,?,?,?)
     ON CONFLICT(tenant_id,provider) DO UPDATE SET
       ciphertext=excluded.ciphertext,nonce=excluded.nonce,auth_tag=excluded.auth_tag,
       account_name=excluded.account_name,
       updated_at=excluded.updated_at`,
  )
  const removeRow = db.prepare(
    'DELETE FROM integration_credentials WHERE tenant_id=? AND provider=?',
  )
  const getTikTokShopAccount = db.prepare(
    'SELECT * FROM tiktokshop_accounts WHERE tenant_id=? AND shop_id=?',
  )
  const listTikTokShopAccountRows = db.prepare(
    'SELECT shop_id,account_name FROM tiktokshop_accounts WHERE tenant_id=? ORDER BY account_name,shop_id',
  )
  const upsertTikTokShopAccount = db.prepare(
    `INSERT INTO tiktokshop_accounts(
      tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at
    ) VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(tenant_id,shop_id) DO UPDATE SET
      ciphertext=excluded.ciphertext,nonce=excluded.nonce,auth_tag=excluded.auth_tag,
      account_name=excluded.account_name,updated_at=excluded.updated_at`,
  )
  const upsertTikTokShopRegistry = db.prepare(
    `INSERT INTO tiktokshop_shop_registry(
      tenant_id,shop_id,shop_name,first_connected_at,last_connected_at
    ) VALUES(?,?,?,?,?)
    ON CONFLICT(tenant_id,shop_id) DO UPDATE SET
      shop_name=excluded.shop_name,last_connected_at=excluded.last_connected_at`,
  )
  const deleteTikTokShopAccount = db.prepare(
    'DELETE FROM tiktokshop_accounts WHERE tenant_id=? AND shop_id=?',
  )
  const listTikTokShopCategories = db.prepare(
    'SELECT category FROM tiktokshop_account_categories WHERE tenant_id=? AND shop_id=? ORDER BY category COLLATE NOCASE',
  )
  const tikTokShopRefreshes = new Map()
  const insertOAuthState = db.prepare(
    `INSERT INTO tiktok_oauth_states(
      state_hash,tenant_id,user_id,provider,ciphertext,nonce,auth_tag,expires_at,created_at
    ) VALUES(?,?,?,?,?,?,?,?,?)`,
  )
  const getOAuthState = db.prepare(
    'SELECT * FROM tiktok_oauth_states WHERE state_hash=? AND provider=?',
  )
  const removeOAuthState = db.prepare('DELETE FROM tiktok_oauth_states WHERE state_hash=?')

  const requireAdmin = (actor) => {
    if (!actor?.tenantId || !actor?.userId || !['owner', 'admin'].includes(actor.role))
      fail(403, 'FORBIDDEN', 'Chỉ owner/admin có thể quản lý tích hợp.')
  }
  const requireInboxMessagePermission = (actor) => {
    const user =
      actor?.tenantId && actor?.userId
        ? db
            .prepare('SELECT id,role FROM users WHERE tenant_id=? AND id=? AND active=1')
            .get(actor.tenantId, actor.userId)
        : null
    if (!user || actor.role !== user.role)
      fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    if (!permissionsForUser(db, actor.tenantId, actor.userId, user.role).includes('inbox.message'))
      fail(403, 'FORBIDDEN', 'Bạn không có quyền gửi tin nhắn trong Inbox.')
  }
  const requireShopAssignmentAccess = (actor) => {
    if (!actor?.tenantId || !actor?.userId || !['owner', 'admin', 'manager'].includes(actor.role))
      fail(403, 'FORBIDDEN', 'Bạn không có quyền phân công TikTok Shop.')
  }
  const shopCategories = (tenantId, shopId) =>
    listTikTokShopCategories.all(tenantId, shopId).map((row) => row.category)
  const leaderCanAccessShop = (actor, shopId) => {
    const directlyAssigned = db
      .prepare(
        'SELECT 1 FROM tiktokshop_user_assignments WHERE tenant_id=? AND shop_id=? AND user_id=?',
      )
      .get(actor.tenantId, shopId, actor.userId)
    if (directlyAssigned) return true
    const shopTags = new Set(shopCategories(actor.tenantId, shopId).map(normalizeCategory))
    if (shopTags.size === 0) return false
    const userScopes = db
      .prepare('SELECT category FROM user_product_scopes WHERE tenant_id=? AND user_id=?')
      .all(actor.tenantId, actor.userId)
    return userScopes.some((row) => shopTags.has(normalizeCategory(row.category)))
  }
  const requireShopExists = (tenantId, shopId) => {
    if (!getTikTokShopAccount.get(tenantId, shopId))
      fail(404, 'TIKTOK_SHOP_NOT_FOUND', 'Không tìm thấy TikTok Shop đã kết nối.')
  }
  const requireAssignableUser = (actor, userId) => {
    const target = db
      .prepare('SELECT id,role,active FROM users WHERE tenant_id=? AND id=?')
      .get(actor.tenantId, userId)
    if (!target || target.active !== 1)
      fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên đang hoạt động.')
    const targetTier = hierarchyTierForRole(target.role)
    if (!['F1', 'F2'].includes(targetTier))
      fail(422, 'INVALID_ASSIGNMENT_TARGET', 'Chỉ có thể gán Shop cho Leader hoặc Member.')
    if (actor.role === 'manager') {
      if (targetTier !== 'F2')
        fail(403, 'FORBIDDEN', 'Leader chỉ được gán Shop cho Member thuộc nhóm mình.')
      const membership = db
        .prepare('SELECT 1 FROM user_assignments WHERE tenant_id=? AND user_id=? AND leader_id=?')
        .get(actor.tenantId, userId, actor.userId)
      if (!membership)
        fail(403, 'FORBIDDEN', 'Leader chỉ được gán Shop cho Member thuộc nhóm mình.')
    }
  }
  const providerName = (provider) => {
    if (!providers.has(provider))
      fail(404, 'INTEGRATION_NOT_FOUND', 'Nhà cung cấp không được hỗ trợ.')
    if (provider === 'tiktok' && !tiktokBusinessEnabled)
      fail(404, 'INTEGRATION_DISABLED', 'Tích hợp TikTok Business đang tạm ngưng.')
    return provider
  }
  const readStored = (actor, provider) => {
    const row = getRow.get(actor.tenantId, provider)
    if (!row) return null
    if (!key)
      fail(503, 'INTEGRATION_STORAGE_NOT_CONFIGURED', 'Máy chủ chưa cấu hình khóa mã hóa tích hợp.')
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(row.nonce, 'base64'))
      decipher.setAAD(Buffer.from(`${actor.tenantId}:${provider}`))
      decipher.setAuthTag(Buffer.from(row.auth_tag, 'base64'))
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(row.ciphertext, 'base64')),
        decipher.final(),
      ]).toString('utf8')
      const credentials = JSON.parse(plaintext)
      if (!isRecord(credentials)) throw new Error('Invalid credentials payload')
      return credentials
    } catch {
      fail(500, 'INTEGRATION_CREDENTIALS_UNREADABLE', 'Không thể giải mã cấu hình tích hợp đã lưu.')
    }
  }
  const credentialsFor = (actor, provider) =>
    readStored(actor, provider) ?? defaults[provider] ?? {}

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

  const encryptWithAad = (aad, value) => {
    if (!key)
      fail(
        503,
        'INTEGRATION_STORAGE_NOT_CONFIGURED',
        'Cấu hình INTEGRATION_ENCRYPTION_KEY trên máy chủ trước khi lưu API key.',
      )
    const nonce = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, nonce)
    cipher.setAAD(Buffer.from(aad))
    const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
    return {
      ciphertext: ciphertext.toString('base64'),
      nonce: nonce.toString('base64'),
      authTag: cipher.getAuthTag().toString('base64'),
    }
  }

  const encrypt = (tenantId, provider, credentials) =>
    encryptWithAad(`${tenantId}:${provider}`, credentials)

  const readTikTokShopAccountCredentials = (row) => {
    if (!key)
      fail(503, 'INTEGRATION_STORAGE_NOT_CONFIGURED', 'Máy chủ chưa cấu hình khóa mã hóa tích hợp.')
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(row.nonce, 'base64'))
      decipher.setAAD(Buffer.from(`${row.tenant_id}:tiktokshop:${row.shop_id}`))
      decipher.setAuthTag(Buffer.from(row.auth_tag, 'base64'))
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(row.ciphertext, 'base64')),
        decipher.final(),
      ]).toString('utf8')
      const credentials = JSON.parse(plaintext)
      if (!isRecord(credentials)) throw new Error('Invalid TikTok Shop credentials')
      return credentials
    } catch {
      fail(
        500,
        'INTEGRATION_CREDENTIALS_UNREADABLE',
        'Không thể giải mã cấu hình TikTok Shop đã lưu.',
      )
    }
  }

  const storeTikTokShopAccounts = (tenantId, credentials, accounts) => {
    const timestamp = now().toISOString()
    for (const account of accounts) {
      const accountCredentials = {
        ...credentials,
        shopId: account.shopId,
        shopCipher: account.shopCipher,
      }
      const encrypted = encryptWithAad(
        `${tenantId}:tiktokshop:${account.shopId}`,
        accountCredentials,
      )
      upsertTikTokShopRegistry.run(
        tenantId,
        account.shopId,
        account.accountName,
        timestamp,
        timestamp,
      )
      upsertTikTokShopAccount.run(
        tenantId,
        account.shopId,
        encrypted.ciphertext,
        encrypted.nonce,
        encrypted.authTag,
        account.accountName,
        timestamp,
        timestamp,
      )
    }
  }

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
      upsertTikTokShopAccount.run(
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
    if (allowInboxReply) requireInboxMessagePermission(actor)
    else requireAdmin(actor)
    const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
    requireShopExists(actor.tenantId, cleanShopId)
    if (typeof fetchImpl !== 'function')
      fail(503, 'TIKTOK_SHOP_API_UNAVAILABLE', 'Máy chủ chưa cấu hình kết nối TikTok Shop.')
    const row = getTikTokShopAccount.get(actor.tenantId, cleanShopId)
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

  const migrateLegacyTikTokShopAccount = (actor) => {
    const legacyRow = getRow.get(actor.tenantId, 'tiktokshop')
    if (!legacyRow) return
    const legacyCredentials = readStored(actor, 'tiktokshop')
    const shopId =
      legacyCredentials?.shopId ||
      (typeof legacyCredentials?.shopCipher === 'string' && legacyCredentials.shopCipher
        ? `legacy-${createHash('sha256')
            .update(legacyCredentials.shopCipher)
            .digest('hex')
            .slice(0, 32)}`
        : '')
    if (!shopId) return
    if (getTikTokShopAccount.get(actor.tenantId, shopId)) return
    const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
    const shopCipher = cleanClientKey(legacyCredentials.shopCipher, 'TikTok Shop cipher')
    transaction(db, () =>
      storeTikTokShopAccounts(actor.tenantId, legacyCredentials, [
        {
          shopId: cleanShopId,
          shopCipher,
          accountName: safeAccountName(legacyRow.account_name, `TikTok Shop ${cleanShopId}`),
        },
      ]),
    )
  }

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

  const readOAuthCredentials = (row) => {
    if (!key)
      fail(503, 'INTEGRATION_STORAGE_NOT_CONFIGURED', 'Máy chủ chưa cấu hình khóa mã hóa tích hợp.')
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(row.nonce, 'base64'))
      decipher.setAAD(Buffer.from(`${row.tenant_id}:oauth:${row.provider}:${row.state_hash}`))
      decipher.setAuthTag(Buffer.from(row.auth_tag, 'base64'))
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(row.ciphertext, 'base64')),
        decipher.final(),
      ]).toString('utf8')
      const credentials = JSON.parse(plaintext)
      if (!isRecord(credentials)) throw new Error('Invalid OAuth credentials')
      return credentials
    } catch {
      fail(500, 'OAUTH_STATE_UNREADABLE', 'Không thể xác minh yêu cầu OAuth đã bắt đầu.')
    }
  }

  const saveOAuthState = (actor, provider, credentials) => {
    const state = randomBytes(32).toString('base64url')
    const stateHash = createHash('sha256').update(state).digest('hex')
    const encrypted = encryptWithAad(
      `${actor.tenantId}:oauth:${provider}:${stateHash}`,
      credentials,
    )
    const createdAt = now()
    db.prepare('DELETE FROM tiktok_oauth_states WHERE expires_at<=?').run(createdAt.toISOString())
    insertOAuthState.run(
      stateHash,
      actor.tenantId,
      actor.userId,
      provider,
      encrypted.ciphertext,
      encrypted.nonce,
      encrypted.authTag,
      new Date(createdAt.getTime() + 10 * 60 * 1000).toISOString(),
      createdAt.toISOString(),
    )
    return state
  }

  const consumeOAuthState = (provider, state) => {
    if (typeof state !== 'string' || !/^[A-Za-z0-9_-]{40,60}$/.test(state))
      fail(400, 'OAUTH_STATE_INVALID', 'Yêu cầu OAuth không hợp lệ hoặc đã hết hạn.')
    const stateHash = createHash('sha256').update(state).digest('hex')
    const row = transaction(db, () => {
      const found = getOAuthState.get(stateHash, provider)
      if (found) removeOAuthState.run(stateHash)
      return found
    })
    if (!row || row.expires_at <= now().toISOString())
      fail(400, 'OAUTH_STATE_INVALID', 'Yêu cầu OAuth không hợp lệ hoặc đã hết hạn.')
    return { row, credentials: readOAuthCredentials(row) }
  }

  const readProviderJson = async (response, code) => {
    if (!response.ok) fail(502, code, 'Nhà cung cấp không chấp nhận yêu cầu OAuth.')
    try {
      return await response.json()
    } catch {
      fail(502, 'OAUTH_INVALID_RESPONSE', 'Nhà cung cấp trả về dữ liệu OAuth không hợp lệ.')
    }
  }

  const storeOAuthCredentials = (tenantId, provider, credentials, accountName) => {
    const encrypted = encrypt(tenantId, provider, credentials)
    const timestamp = now().toISOString()
    upsert.run(
      tenantId,
      provider,
      encrypted.ciphertext,
      encrypted.nonce,
      encrypted.authTag,
      accountName,
      timestamp,
      timestamp,
    )
  }

  const status = (actor) => {
    requireAdmin(actor)
    const saved = Object.fromEntries(
      providerNames.map((provider) => [provider, getRow.get(actor.tenantId, provider)]),
    )
    const geminiModel =
      saved.gemini && key
        ? credentialsFor(actor, 'gemini').model
        : defaults.gemini?.model || 'gemini-3.8-flash'
    const providerStatus = (provider, defaultConfigured = false) => ({
      configured: Boolean(
        saved[provider] ||
        defaultConfigured ||
        (provider === 'tiktokshop' &&
          db
            .prepare('SELECT 1 FROM tiktokshop_accounts WHERE tenant_id=? LIMIT 1')
            .get(actor.tenantId)),
      ),
      source: saved[provider] ? 'workspace' : 'server',
      accountName: saved[provider]?.account_name || null,
    })
    return {
      canSaveCredentials: Boolean(key),
      encryptionKeyConfigured: Boolean(key),
      providers: {
        gemini: {
          ...providerStatus('gemini', Boolean(defaults.gemini?.apiKey)),
          model: geminiModel,
        },
        telegram: providerStatus('telegram', Boolean(defaults.telegram?.botToken)),
        shopee: providerStatus('shopee'),
        lazada: providerStatus('lazada'),
        tiktok: providerStatus('tiktok'),
        tiktokshop: {
          ...providerStatus('tiktokshop'),
          oauthReady: isTikTokShopOAuthReady(Boolean(saved.tiktokshop)),
        },
      },
    }
  }

  const listTikTokShopProducts = (actor, shopId) => {
    requireAdmin(actor)
    const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
    requireShopExists(actor.tenantId, cleanShopId)
    const categories = new Set(shopCategories(actor.tenantId, cleanShopId).map(normalizeCategory))
    return {
      shopId: cleanShopId,
      products: db
        .prepare(
          `SELECT s.id,s.sku,s.name,s.category,s.active,s.price_known,
            EXISTS(
              SELECT 1 FROM tiktokshop_product_assignments a
              WHERE a.tenant_id=s.tenant_id AND a.shop_id=? AND a.sku_id=s.id
            ) AS assigned
          FROM inventory_skus s
          WHERE s.tenant_id=?
          ORDER BY s.category COLLATE NOCASE,s.name COLLATE NOCASE,s.id`,
        )
        .all(cleanShopId, actor.tenantId)
        .map((row) => ({
          id: row.id,
          sku: row.sku,
          name: row.name,
          category: row.category,
          assigned: Boolean(row.assigned),
          eligible:
            row.active === 1 &&
            row.price_known === 1 &&
            categories.size > 0 &&
            isProductCategoryInScope(row.category, categories),
        })),
    }
  }

  const getTikTokShopCatalog = (actor, shopId) => {
    requireAdmin(actor)
    const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
    requireShopExists(actor.tenantId, cleanShopId)
    return {
      shopId: cleanShopId,
      lastSyncedAt:
        db
          .prepare(
            `SELECT last_synced_at FROM tiktokshop_sync_state
             WHERE tenant_id=? AND shop_id=? AND resource='products'`,
          )
          .get(actor.tenantId, cleanShopId)?.last_synced_at ?? null,
      variants: db
        .prepare(
          `SELECT p.product_id AS productId,p.title,p.status AS productStatus,
            s.external_sku_id AS externalSkuId,s.seller_sku AS sellerSku,
            s.status AS skuStatus,s.internal_sku_id AS internalSkuId,
            i.sku AS internalSku,i.name AS internalName,i.category AS internalCategory,
            i.active,i.price_known
           FROM tiktokshop_catalog_products p
           JOIN tiktokshop_catalog_skus s
             ON s.tenant_id=p.tenant_id AND s.shop_id=p.shop_id AND s.product_id=p.product_id
           LEFT JOIN inventory_skus i
             ON i.tenant_id=s.tenant_id AND i.id=s.internal_sku_id
           WHERE p.tenant_id=? AND p.shop_id=?
           ORDER BY p.title COLLATE NOCASE,s.seller_sku COLLATE NOCASE,s.external_sku_id`,
        )
        .all(actor.tenantId, cleanShopId)
        .map((row) => ({
          productId: row.productId,
          title: row.title,
          productStatus: row.productStatus,
          externalSkuId: row.externalSkuId,
          sellerSku: row.sellerSku,
          skuStatus: row.skuStatus,
          internalSkuId: row.internalSkuId,
          internalSku: row.internalSku,
          internalName: row.internalName,
          internalCategory: row.internalCategory,
          eligible: row.internalSkuId === null || (row.active === 1 && row.price_known === 1),
        })),
      internalProducts: listTikTokShopProducts(actor, cleanShopId).products,
    }
  }

  return {
    status,
    credentialsFor,
    beginOAuth(actor, provider, input) {
      requireAdmin(actor)
      if (provider === 'tiktok' && !tiktokBusinessEnabled)
        fail(404, 'INTEGRATION_DISABLED', 'Tích hợp TikTok Business đang tạm ngưng.')
      if (!['tiktok', 'tiktokshop'].includes(provider))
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
      if (!['tiktok', 'tiktokshop'].includes(provider))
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
            headers: { Accept: 'application/json' },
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
    async test(actor, provider, input) {
      requireAdmin(actor)
      const name = providerName(provider)
      const credentials = normalizeInput(name, input)
      const { accountName } = await checkProvider(name, credentials)
      return { provider: name, accountName, tested: true }
    },
    async save(actor, provider, input) {
      requireAdmin(actor)
      const name = providerName(provider)
      if (!key)
        fail(
          503,
          'INTEGRATION_STORAGE_NOT_CONFIGURED',
          'Cấu hình INTEGRATION_ENCRYPTION_KEY trên máy chủ trước khi lưu API key.',
        )
      const savedGemini =
        name === 'gemini' &&
        isRecord(input) &&
        input.apiKey === '' &&
        typeof input.model === 'string'
          ? readStored(actor, 'gemini')
          : null
      const credentials = savedGemini
        ? normalizeInput('gemini', { apiKey: savedGemini.apiKey, model: input.model })
        : normalizeInput(name, input)
      const connection = await checkProvider(name, credentials)
      const encrypted = encrypt(actor.tenantId, name, credentials)
      const timestamp = now().toISOString()
      transaction(db, () => {
        upsert.run(
          actor.tenantId,
          name,
          encrypted.ciphertext,
          encrypted.nonce,
          encrypted.authTag,
          connection.accountName,
          timestamp,
          timestamp,
        )
        if (name === 'tiktokshop')
          storeTikTokShopAccounts(actor.tenantId, credentials, connection.shops)
      })
      return { provider: name, accountName: connection.accountName, status: status(actor) }
    },
    listTikTokShopAccounts(actor) {
      requireAdmin(actor)
      migrateLegacyTikTokShopAccount(actor)
      return listTikTokShopAccountRows.all(actor.tenantId).map((row) => ({
        shopId: row.shop_id,
        accountName: row.account_name,
        connected: true,
        categories: shopCategories(actor.tenantId, row.shop_id),
      }))
    },
    listTikTokShopProducts,
    setTikTokShopProducts(actor, shopId, input) {
      requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      requireShopExists(actor.tenantId, cleanShopId)
      if (
        !isRecord(input) ||
        Object.keys(input).some((key) => key !== 'productIds') ||
        !Array.isArray(input.productIds) ||
        input.productIds.length > 5000
      )
        fail(400, 'INVALID_FIELDS', 'Danh sách sản phẩm TikTok Shop không hợp lệ.')
      const productIds = input.productIds.map((id) => cleanClientKey(id, 'ID sản phẩm'))
      if (new Set(productIds).size !== productIds.length)
        fail(422, 'DUPLICATE_PRODUCT', 'Danh sách sản phẩm TikTok Shop không được lặp.')
      const products = productIds.length
        ? db
            .prepare(
              `SELECT id FROM inventory_skus
               WHERE tenant_id=? AND active=1 AND price_known=1
                 AND id IN (${productIds.map(() => '?').join(',')})`,
            )
            .all(actor.tenantId, ...productIds)
        : []
      if (products.length !== productIds.length)
        fail(422, 'INVALID_PRODUCT', 'Sản phẩm không tồn tại, chưa có giá hoặc đã ngừng hoạt động.')
      const categories = new Set(shopCategories(actor.tenantId, cleanShopId).map(normalizeCategory))
      if (
        products.length > 0 &&
        (categories.size === 0 ||
          db
            .prepare(
              `SELECT category FROM inventory_skus
               WHERE tenant_id=? AND id IN (${productIds.map(() => '?').join(',')})`,
            )
            .all(actor.tenantId, ...productIds)
            .some((product) => !isProductCategoryInScope(product.category, categories)))
      )
        fail(
          422,
          'PRODUCT_CATEGORY_MISMATCH',
          'Sản phẩm phải thuộc một danh mục đã gắn cho TikTok Shop.',
        )
      const timestamp = now().toISOString()
      transaction(db, () => {
        db.prepare(
          'DELETE FROM tiktokshop_product_assignments WHERE tenant_id=? AND shop_id=?',
        ).run(actor.tenantId, cleanShopId)
        const insert = db.prepare(
          `INSERT INTO tiktokshop_product_assignments(
            tenant_id,shop_id,sku_id,assigned_by,created_at
          ) VALUES(?,?,?,?,?)`,
        )
        for (const productId of productIds)
          insert.run(actor.tenantId, cleanShopId, productId, actor.userId, timestamp)
        db.prepare(
          `INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at)
          VALUES(?,?,?,?,?,?,?)`,
        ).run(
          randomUUID(),
          actor.tenantId,
          actor.userId,
          'tiktokshop.products.update',
          cleanShopId,
          JSON.stringify({ productIds }),
          timestamp,
        )
      })
      return { shopId: cleanShopId, productIds }
    },
    async syncTikTokShopMessages(actor, shopId) {
      requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      requireShopExists(actor.tenantId, cleanShopId)
      return tiktokShopCustomerService.sync(actor, cleanShopId)
    },
    async sendTikTokShopMessage(actor, shopId, conversationId, messageText) {
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      const cleanConversationId = cleanClientKey(conversationId, 'TikTok Shop conversation ID')
      requireShopExists(actor.tenantId, cleanShopId)
      return tiktokShopCustomerService.send(actor, cleanShopId, cleanConversationId, messageText)
    },
    async syncTikTokShopProducts(actor, shopId) {
      requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      requireShopExists(actor.tenantId, cleanShopId)
      const products = []
      const catalogProducts = []
      const pageTokens = new Set()
      let pageToken = ''
      for (let page = 0; page < 100; page += 1) {
        const data = await tiktokShopApi(actor, cleanShopId, '/product/202309/products/search', {
          method: 'POST',
          query: { page_size: '100', ...(pageToken ? { page_token: pageToken } : {}) },
          body: { status: 'ALL' },
        })
        if (!Array.isArray(data.products))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'Danh sách sản phẩm TikTok Shop không hợp lệ.')
        products.push(...data.products)
        const nextToken = typeof data.next_page_token === 'string' ? data.next_page_token : ''
        if (!nextToken) break
        if (pageTokens.has(nextToken))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về trang sản phẩm lặp.')
        if (page === 99)
          fail(502, 'TIKTOK_SHOP_PAGE_LIMIT', 'Danh mục Shop vượt giới hạn đồng bộ một lần.')
        pageTokens.add(nextToken)
        pageToken = nextToken
      }

      const timestamp = now().toISOString()
      const variants = []
      const cleanRemoteId = (value, label) =>
        cleanClientKey(
          typeof value === 'string' || typeof value === 'number' ? String(value) : '',
          label,
        )
      for (const product of products) {
        if (!isRecord(product))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về sản phẩm không hợp lệ.')
        const productId = cleanRemoteId(product.id, 'TikTok Shop product ID')
        const title =
          typeof product.title === 'string' && product.title.trim()
            ? safeAccountName(product.title, '').slice(0, 300)
            : ''
        if (!title)
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về sản phẩm thiếu tên.')
        const remoteStatus =
          typeof product.status === 'string' && product.status.trim()
            ? product.status.trim().toUpperCase()
            : ''
        const status = tikTokShopCatalogStatuses.has(remoteStatus) ? remoteStatus : 'UNKNOWN'
        const remoteUpdatedAt = Number(product.update_time)
        const skus = product.skus ?? []
        if (!Array.isArray(skus))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'Danh sách SKU TikTok Shop không hợp lệ.')
        for (const sku of skus) {
          if (!isRecord(sku))
            fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về SKU không hợp lệ.')
          const remoteSkuStatus =
            typeof sku.status === 'string' && sku.status.trim()
              ? sku.status.trim().toUpperCase()
              : ''
          variants.push({
            productId,
            externalSkuId: cleanRemoteId(sku.id, 'TikTok Shop SKU ID'),
            sellerSku:
              typeof sku.seller_sku === 'string'
                ? safeAccountName(sku.seller_sku, '').slice(0, 128)
                : '',
            status: tikTokShopCatalogStatuses.has(remoteSkuStatus) ? remoteSkuStatus : status,
          })
        }
        catalogProducts.push({
          productId,
          title,
          status,
          remoteUpdatedAt: Number.isSafeInteger(remoteUpdatedAt) ? remoteUpdatedAt : null,
        })
      }
      transaction(db, () => {
        const insertProduct = db.prepare(
          `INSERT INTO tiktokshop_catalog_products(
            tenant_id,shop_id,product_id,title,status,remote_updated_at,last_seen_at
          ) VALUES(?,?,?,?,?,?,?)
          ON CONFLICT(tenant_id,shop_id,product_id) DO UPDATE SET
            title=excluded.title,status=excluded.status,
            remote_updated_at=excluded.remote_updated_at,last_seen_at=excluded.last_seen_at`,
        )
        const insertSku = db.prepare(
          `INSERT INTO tiktokshop_catalog_skus(
            tenant_id,shop_id,product_id,external_sku_id,seller_sku,status,last_seen_at
          ) VALUES(?,?,?,?,?,?,?)
          ON CONFLICT(tenant_id,shop_id,product_id,external_sku_id) DO UPDATE SET
            seller_sku=excluded.seller_sku,status=excluded.status,
            last_seen_at=excluded.last_seen_at`,
        )
        for (const item of catalogProducts) {
          insertProduct.run(
            actor.tenantId,
            cleanShopId,
            item.productId,
            item.title,
            item.status,
            item.remoteUpdatedAt,
            timestamp,
          )
        }
        for (const variant of variants)
          insertSku.run(
            actor.tenantId,
            cleanShopId,
            variant.productId,
            variant.externalSkuId,
            variant.sellerSku,
            variant.status,
            timestamp,
          )
        db.prepare(
          `INSERT INTO tiktokshop_sync_state(tenant_id,shop_id,resource,last_synced_at,cursor_time)
           VALUES(?,?,'products',?,NULL)
           ON CONFLICT(tenant_id,shop_id,resource) DO UPDATE SET last_synced_at=excluded.last_synced_at`,
        ).run(actor.tenantId, cleanShopId, timestamp)
        db.prepare(
          `INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at)
           VALUES(?,?,?,?,?,?,?)`,
        ).run(
          randomUUID(),
          actor.tenantId,
          actor.userId,
          'tiktokshop.products.sync',
          cleanShopId,
          JSON.stringify({ productCount: products.length, skuCount: variants.length }),
          timestamp,
        )
      })
      return {
        shopId: cleanShopId,
        productCount: products.length,
        skuCount: variants.length,
        lastSyncedAt: timestamp,
      }
    },
    getTikTokShopCatalog,
    setTikTokShopCatalogMappings(actor, shopId, input) {
      requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      requireShopExists(actor.tenantId, cleanShopId)
      if (
        !isRecord(input) ||
        Object.keys(input).some((key) => key !== 'mappings') ||
        !Array.isArray(input.mappings) ||
        input.mappings.length > 5000
      )
        fail(400, 'INVALID_FIELDS', 'Danh sách liên kết sản phẩm TikTok Shop không hợp lệ.')
      const mappings = input.mappings.map((mapping) => {
        if (
          !isRecord(mapping) ||
          Object.keys(mapping).some(
            (key) => !['productId', 'externalSkuId', 'internalSkuId'].includes(key),
          )
        )
          fail(400, 'INVALID_FIELDS', 'Liên kết SKU TikTok Shop không hợp lệ.')
        return {
          productId: cleanClientKey(mapping.productId, 'TikTok Shop product ID'),
          externalSkuId: cleanClientKey(mapping.externalSkuId, 'TikTok Shop SKU ID'),
          internalSkuId:
            mapping.internalSkuId === null
              ? null
              : cleanClientKey(mapping.internalSkuId, 'SKU nội bộ'),
        }
      })
      const externalKeys = new Set()
      const internalIds = new Set()
      const categories = new Set(shopCategories(actor.tenantId, cleanShopId).map(normalizeCategory))
      for (const mapping of mappings) {
        const externalKey = `${mapping.productId}:${mapping.externalSkuId}`
        if (externalKeys.has(externalKey))
          fail(422, 'DUPLICATE_MAPPING', 'SKU TikTok Shop không được lặp trong danh sách.')
        externalKeys.add(externalKey)
      }
      for (const mapping of mappings) {
        if (
          !db
            .prepare(
              `SELECT 1 FROM tiktokshop_catalog_skus
             WHERE tenant_id=? AND shop_id=? AND product_id=? AND external_sku_id=?`,
            )
            .get(actor.tenantId, cleanShopId, mapping.productId, mapping.externalSkuId)
        )
          fail(404, 'TIKTOK_SHOP_SKU_NOT_FOUND', 'Không tìm thấy SKU đã đồng bộ từ TikTok Shop.')
        if (mapping.internalSkuId) {
          if (internalIds.has(mapping.internalSkuId))
            fail(422, 'DUPLICATE_MAPPING', 'Mỗi SKU nội bộ chỉ được map một lần cho mỗi Shop.')
          internalIds.add(mapping.internalSkuId)
          const conflictingMapping = db
            .prepare(
              `SELECT product_id,external_sku_id FROM tiktokshop_catalog_skus
               WHERE tenant_id=? AND shop_id=? AND internal_sku_id=?
                 AND NOT (product_id=? AND external_sku_id=?)`,
            )
            .get(
              actor.tenantId,
              cleanShopId,
              mapping.internalSkuId,
              mapping.productId,
              mapping.externalSkuId,
            )
          if (
            conflictingMapping &&
            !externalKeys.has(
              `${conflictingMapping.product_id}:${conflictingMapping.external_sku_id}`,
            )
          )
            fail(
              422,
              'SKU_ALREADY_MAPPED',
              'SKU nội bộ đã được liên kết với một biến thể TikTok Shop khác.',
            )
          const product = db
            .prepare(
              `SELECT id,category FROM inventory_skus
               WHERE tenant_id=? AND id=? AND active=1 AND price_known=1`,
            )
            .get(actor.tenantId, mapping.internalSkuId)
          if (
            !product ||
            categories.size === 0 ||
            !isProductCategoryInScope(product.category, categories)
          )
            fail(
              422,
              'INVALID_PRODUCT_MAPPING',
              'SKU nội bộ phải đang hoạt động, có giá và khớp tag danh mục của Shop.',
            )
        }
      }
      const timestamp = now().toISOString()
      transaction(db, () => {
        const update = db.prepare(
          `UPDATE tiktokshop_catalog_skus SET internal_sku_id=?
           WHERE tenant_id=? AND shop_id=? AND product_id=? AND external_sku_id=?`,
        )
        const assign = db.prepare(
          `INSERT INTO tiktokshop_product_assignments(
            tenant_id,shop_id,sku_id,assigned_by,created_at
          ) VALUES(?,?,?,?,?) ON CONFLICT(tenant_id,shop_id,sku_id) DO NOTHING`,
        )
        for (const mapping of mappings)
          update.run(null, actor.tenantId, cleanShopId, mapping.productId, mapping.externalSkuId)
        for (const mapping of mappings) {
          update.run(
            mapping.internalSkuId,
            actor.tenantId,
            cleanShopId,
            mapping.productId,
            mapping.externalSkuId,
          )
          if (mapping.internalSkuId)
            assign.run(actor.tenantId, cleanShopId, mapping.internalSkuId, actor.userId, timestamp)
        }
        db.prepare(
          `INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at)
           VALUES(?,?,?,?,?,?,?)`,
        ).run(
          randomUUID(),
          actor.tenantId,
          actor.userId,
          'tiktokshop.products.map',
          cleanShopId,
          JSON.stringify({ mappingCount: mappings.length }),
          timestamp,
        )
      })
      return getTikTokShopCatalog(actor, cleanShopId)
    },
    async syncTikTokShopOrders(actor, shopId) {
      requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      requireShopExists(actor.tenantId, cleanShopId)
      const endTime = Math.floor(now().getTime() / 1000)
      const startTime = endTime - 30 * 24 * 60 * 60
      const orderIds = new Set()
      const pageTokens = new Set()
      let pageToken = ''
      for (let page = 0; page < 100; page += 1) {
        const data = await tiktokShopApi(actor, cleanShopId, '/order/202309/orders/search', {
          method: 'POST',
          query: { page_size: '100', ...(pageToken ? { page_token: pageToken } : {}) },
          body: { create_time_ge: startTime, create_time_lt: endTime },
        })
        if (!Array.isArray(data.order_list))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'Danh sách đơn TikTok Shop không hợp lệ.')
        for (const order of data.order_list) {
          if (!isRecord(order))
            fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về đơn hàng không hợp lệ.')
          orderIds.add(cleanClientKey(String(order.order_id ?? ''), 'TikTok Shop order ID'))
        }
        const nextToken = typeof data.next_page_token === 'string' ? data.next_page_token : ''
        if (!nextToken) break
        if (pageTokens.has(nextToken))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về trang đơn hàng lặp.')
        if (page === 99)
          fail(502, 'TIKTOK_SHOP_PAGE_LIMIT', 'Đơn hàng vượt giới hạn đồng bộ một lần.')
        pageTokens.add(nextToken)
        pageToken = nextToken
      }

      const orders = []
      const ids = [...orderIds]
      for (let index = 0; index < ids.length; index += 50) {
        const data = await tiktokShopApi(actor, cleanShopId, '/order/202309/orders', {
          query: { ids: ids.slice(index, index + 50).join(',') },
        })
        const pageOrders = data.orders ?? data.order_list
        if (!Array.isArray(pageOrders))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'Chi tiết đơn TikTok Shop không hợp lệ.')
        orders.push(...pageOrders)
      }
      const timestamp = now().toISOString()
      transaction(db, () => {
        db.prepare(
          `INSERT INTO tiktokshop_sync_state(tenant_id,shop_id,resource,last_synced_at,cursor_time)
           VALUES(?,?,'orders',?,?)
           ON CONFLICT(tenant_id,shop_id,resource) DO UPDATE SET
             last_synced_at=excluded.last_synced_at,cursor_time=excluded.cursor_time`,
        ).run(actor.tenantId, cleanShopId, timestamp, endTime)
      })
      return {
        shopId: cleanShopId,
        orders,
        fromTime: startTime,
        lastSyncedAt: timestamp,
      }
    },
    listTikTokShopOrderWarehouses(actor) {
      requireAdmin(actor)
      return db
        .prepare(
          'SELECT id,name FROM warehouses WHERE tenant_id=? AND active=1 ORDER BY name COLLATE NOCASE,id',
        )
        .all(actor.tenantId)
        .map((row) => ({ id: row.id, name: row.name }))
    },
    setTikTokShopCategories(actor, shopId, input) {
      requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      requireShopExists(actor.tenantId, cleanShopId)
      if (
        !isRecord(input) ||
        Object.keys(input).some((key) => key !== 'categories') ||
        !Array.isArray(input.categories) ||
        input.categories.length > 50
      )
        fail(400, 'INVALID_FIELDS', 'Danh sách danh mục TikTok Shop không hợp lệ.')
      const categories = []
      const seen = new Set()
      for (const category of input.categories) {
        if (
          typeof category !== 'string' ||
          !category.trim() ||
          category.length > 120 ||
          hasControls(category)
        )
          fail(422, 'INVALID_CATEGORY', 'Tên danh mục TikTok Shop không hợp lệ.')
        const cleaned = category.trim()
        const normalized = normalizeCategory(cleaned)
        if (seen.has(normalized))
          fail(422, 'DUPLICATE_CATEGORY', 'Danh sách danh mục không được lặp.')
        seen.add(normalized)
        categories.push(cleaned)
      }
      const timestamp = now().toISOString()
      transaction(db, () => {
        db.prepare('DELETE FROM tiktokshop_account_categories WHERE tenant_id=? AND shop_id=?').run(
          actor.tenantId,
          cleanShopId,
        )
        const insert = db.prepare(
          `INSERT INTO tiktokshop_account_categories(
            tenant_id,shop_id,category,assigned_by,created_at
          ) VALUES(?,?,?,?,?)`,
        )
        for (const category of categories)
          insert.run(actor.tenantId, cleanShopId, category, actor.userId, timestamp)
        db.prepare(
          `INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at)
          VALUES(?,?,?,?,?,?,?)`,
        ).run(
          randomUUID(),
          actor.tenantId,
          actor.userId,
          'tiktokshop.categories.update',
          cleanShopId,
          JSON.stringify({ categories }),
          timestamp,
        )
      })
      return { shopId: cleanShopId, categories }
    },
    listTikTokShopAssignmentOptions(actor) {
      requireShopAssignmentAccess(actor)
      const isAdmin = ['owner', 'admin'].includes(actor.role)
      if (isAdmin) migrateLegacyTikTokShopAccount(actor)
      const accounts = listTikTokShopAccountRows.all(actor.tenantId)
      return accounts
        .map((row) => {
          const categories = shopCategories(actor.tenantId, row.shop_id)
          if (!isAdmin && !leaderCanAccessShop(actor, row.shop_id)) return null
          const assignments = db
            .prepare(
              `SELECT a.user_id AS userId,u.name AS userName,u.role
              FROM tiktokshop_user_assignments a
              JOIN users u ON u.tenant_id=a.tenant_id AND u.id=a.user_id
              WHERE a.tenant_id=? AND a.shop_id=? AND u.active=1
                AND (?=1 OR EXISTS (
                  SELECT 1 FROM user_assignments team
                  WHERE team.tenant_id=a.tenant_id
                    AND team.user_id=a.user_id AND team.leader_id=?
                ))
              ORDER BY u.name,u.id`,
            )
            .all(actor.tenantId, row.shop_id, isAdmin ? 1 : 0, actor.userId)
          return {
            shopId: row.shop_id,
            accountName: row.account_name,
            categories,
            assignments,
          }
        })
        .filter(Boolean)
    },
    assignTikTokShop(actor, shopId, input) {
      requireShopAssignmentAccess(actor)
      if (
        !isRecord(input) ||
        Object.keys(input).some((key) => key !== 'userId') ||
        typeof input.userId !== 'string'
      )
        fail(400, 'INVALID_FIELDS', 'Yêu cầu phân công TikTok Shop không hợp lệ.')
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      const cleanUserId = cleanClientKey(input.userId, 'User ID')
      requireShopExists(actor.tenantId, cleanShopId)
      requireAssignableUser(actor, cleanUserId)
      if (actor.role === 'manager' && !leaderCanAccessShop(actor, cleanShopId))
        fail(403, 'FORBIDDEN', 'Shop không nằm trong phạm vi danh mục được cấp cho Leader.')
      const timestamp = now().toISOString()
      transaction(db, () => {
        db.prepare(
          `INSERT INTO tiktokshop_user_assignments(
            tenant_id,shop_id,user_id,assigned_by,created_at
          ) VALUES(?,?,?,?,?) ON CONFLICT(tenant_id,shop_id,user_id) DO NOTHING`,
        ).run(actor.tenantId, cleanShopId, cleanUserId, actor.userId, timestamp)
        db.prepare(
          `INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at)
          VALUES(?,?,?,?,?,?,?)`,
        ).run(
          randomUUID(),
          actor.tenantId,
          actor.userId,
          'tiktokshop.assignment.add',
          cleanShopId,
          JSON.stringify({ userId: cleanUserId }),
          timestamp,
        )
      })
      return { assigned: true, shopId: cleanShopId, userId: cleanUserId }
    },
    unassignTikTokShop(actor, shopId, userId) {
      requireShopAssignmentAccess(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      const cleanUserId = cleanClientKey(userId, 'User ID')
      requireShopExists(actor.tenantId, cleanShopId)
      requireAssignableUser(actor, cleanUserId)
      if (actor.role === 'manager' && !leaderCanAccessShop(actor, cleanShopId))
        fail(403, 'FORBIDDEN', 'Shop không nằm trong phạm vi danh mục được cấp cho Leader.')
      const timestamp = now().toISOString()
      return transaction(db, () => {
        const result = db
          .prepare(
            'DELETE FROM tiktokshop_user_assignments WHERE tenant_id=? AND shop_id=? AND user_id=?',
          )
          .run(actor.tenantId, cleanShopId, cleanUserId)
        if (!result.changes)
          fail(404, 'TIKTOK_SHOP_ASSIGNMENT_NOT_FOUND', 'Không tìm thấy phân công Shop này.')
        db.prepare(
          `INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at)
          VALUES(?,?,?,?,?,?,?)`,
        ).run(
          randomUUID(),
          actor.tenantId,
          actor.userId,
          'tiktokshop.assignment.remove',
          cleanShopId,
          JSON.stringify({ userId: cleanUserId }),
          timestamp,
        )
        return { removed: true, shopId: cleanShopId, userId: cleanUserId }
      })
    },
    removeTikTokShopAccount(actor, shopId) {
      requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      const row = getTikTokShopAccount.get(actor.tenantId, cleanShopId)
      if (!row) fail(404, 'TIKTOK_SHOP_NOT_FOUND', 'Không tìm thấy TikTok Shop đã kết nối.')
      const removedCredentials = readTikTokShopAccountCredentials(row)
      transaction(db, () => {
        deleteTikTokShopAccount.run(actor.tenantId, cleanShopId)
        const defaultCredentials = readStored(actor, 'tiktokshop')
        if (defaultCredentials?.shopCipher === removedCredentials.shopCipher) {
          const next = db
            .prepare(
              'SELECT * FROM tiktokshop_accounts WHERE tenant_id=? ORDER BY account_name,shop_id LIMIT 1',
            )
            .get(actor.tenantId)
          if (next) {
            storeOAuthCredentials(
              actor.tenantId,
              'tiktokshop',
              readTikTokShopAccountCredentials(next),
              next.account_name,
            )
          } else {
            removeRow.run(actor.tenantId, 'tiktokshop')
          }
        }
      })
      return listTikTokShopAccountRows.all(actor.tenantId).map((account) => ({
        shopId: account.shop_id,
        accountName: account.account_name,
        connected: true,
        categories: shopCategories(actor.tenantId, account.shop_id),
      }))
    },
    remove(actor, provider) {
      requireAdmin(actor)
      const name = providerName(provider)
      transaction(db, () => {
        removeRow.run(actor.tenantId, name)
        if (name === 'tiktokshop')
          db.prepare('DELETE FROM tiktokshop_accounts WHERE tenant_id=?').run(actor.tenantId)
      })
      return status(actor)
    },
  }
}
