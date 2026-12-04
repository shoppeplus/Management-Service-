import { notifyAuthenticationExpired } from '../../services/authSession'

export type IntegrationProvider =
  'gemini' | 'telegram' | 'shopee' | 'lazada' | 'tiktok' | 'tiktokshop'

export interface ProviderCredentialStatus {
  configured: boolean
  source: 'workspace' | 'server'
  model?: string
  accountName?: string | null
  oauthReady?: boolean
}

export interface IntegrationSettingsStatus {
  canSaveCredentials: boolean
  encryptionKeyConfigured: boolean
  providers: Record<IntegrationProvider, ProviderCredentialStatus>
}

export interface TikTokShopAccount {
  shopId: string
  accountName: string
  connected: true
  categories: string[]
}

export interface TikTokShopAssignment {
  userId: string
  userName: string
  role: string
}

export interface TikTokShopAssignmentOption extends TikTokShopAccount {
  assignments: TikTokShopAssignment[]
}

export interface TikTokShopProduct {
  id: string
  sku: string
  name: string
  category: string
  assigned: boolean
  eligible: boolean
}

export interface TikTokShopProductList {
  shopId: string
  products: TikTokShopProduct[]
}

export interface TikTokShopCatalogVariant {
  productId: string
  title: string
  productStatus: string
  externalSkuId: string
  sellerSku: string
  skuStatus: string
  internalSkuId: string | null
  internalSku: string | null
  internalName: string | null
  internalCategory: string | null
  eligible: boolean
}

export interface TikTokShopCatalog {
  shopId: string
  lastSyncedAt: string | null
  variants: TikTokShopCatalogVariant[]
  internalProducts: TikTokShopProduct[]
}

export interface TikTokShopOrderWarehouse {
  id: string
  name: string
}

export interface TikTokShopOrderImportResult {
  shopId: string
  fromTime: number
  lastSyncedAt: string
  imported: Array<{ orderId: string; salesOrderId: string }>
  importedCount: number
  alreadyImportedCount: number
  ignoredStatusCount: number
  skipped: Array<{ orderId: string; reason: string }>
  skippedCount: number
}

export interface TikTokShopInboxSyncResult {
  shopId: string
  importedConversations: number
  importedMessages: number
  skippedConversations: number
  hasMoreConversations: boolean
}

export type ProviderCredentials =
  | { apiKey: string; model?: string }
  | { apiKey: string }
  | { botToken: string }
  | {
      partnerId: string
      partnerKey: string
      shopId: string
      accessToken: string
      refreshToken?: string
    }
  | {
      appKey: string
      appSecret: string
      accessToken: string
      refreshToken?: string
      region?: string
      shopCipher?: string
    }
  | {
      clientKey: string
      clientSecret: string
      accessToken: string
      refreshToken?: string
      openId: string
      scope?: string
      accessTokenExpiresAt?: string
      refreshTokenExpiresAt?: string
    }

export class IntegrationSettingsApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const isNonNegativeSafeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

const isTikTokShopAccount = (value: unknown): value is TikTokShopAccount =>
  isRecord(value) &&
  typeof value.shopId === 'string' &&
  typeof value.accountName === 'string' &&
  value.connected === true &&
  (value.categories === undefined ||
    (Array.isArray(value.categories) && value.categories.every((item) => typeof item === 'string')))

const isTikTokShopAssignment = (value: unknown): value is TikTokShopAssignment =>
  isRecord(value) &&
  typeof value.userId === 'string' &&
  typeof value.userName === 'string' &&
  typeof value.role === 'string'

const isTikTokShopAssignmentOption = (value: unknown): value is TikTokShopAssignmentOption =>
  isRecord(value) &&
  typeof value.shopId === 'string' &&
  typeof value.accountName === 'string' &&
  value.connected === true &&
  Array.isArray(value.categories) &&
  value.categories.every((category) => typeof category === 'string') &&
  Array.isArray(value.assignments) &&
  value.assignments.every(isTikTokShopAssignment)

const isTikTokShopProduct = (value: unknown): value is TikTokShopProduct =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.sku === 'string' &&
  typeof value.name === 'string' &&
  typeof value.category === 'string' &&
  typeof value.assigned === 'boolean' &&
  typeof value.eligible === 'boolean'

const isTikTokShopCatalogVariant = (value: unknown): value is TikTokShopCatalogVariant =>
  isRecord(value) &&
  typeof value.productId === 'string' &&
  typeof value.title === 'string' &&
  typeof value.productStatus === 'string' &&
  typeof value.externalSkuId === 'string' &&
  typeof value.sellerSku === 'string' &&
  typeof value.skuStatus === 'string' &&
  (value.internalSkuId === null || typeof value.internalSkuId === 'string') &&
  (value.internalSku === null || typeof value.internalSku === 'string') &&
  (value.internalName === null || typeof value.internalName === 'string') &&
  (value.internalCategory === null || typeof value.internalCategory === 'string') &&
  typeof value.eligible === 'boolean'

const isTikTokShopImportedOrder = (
  value: unknown,
): value is { orderId: string; salesOrderId: string } =>
  isRecord(value) && typeof value.orderId === 'string' && typeof value.salesOrderId === 'string'

const isTikTokShopSkippedOrder = (value: unknown): value is { orderId: string; reason: string } =>
  isRecord(value) && typeof value.orderId === 'string' && typeof value.reason === 'string'

const isProviderStatus = (value: unknown): value is ProviderCredentialStatus =>
  isRecord(value) &&
  typeof value.configured === 'boolean' &&
  ['workspace', 'server'].includes(String(value.source)) &&
  (value.model === undefined || typeof value.model === 'string') &&
  (value.oauthReady === undefined || typeof value.oauthReady === 'boolean') &&
  (value.accountName === undefined ||
    value.accountName === null ||
    typeof value.accountName === 'string')

const isStatus = (value: unknown): value is IntegrationSettingsStatus => {
  if (
    !isRecord(value) ||
    typeof value.canSaveCredentials !== 'boolean' ||
    typeof value.encryptionKeyConfigured !== 'boolean'
  )
    return false
  const providers = value.providers
  return (
    isRecord(providers) &&
    (['gemini', 'telegram', 'shopee', 'lazada', 'tiktok', 'tiktokshop'] as const).every(
      (provider) => isProviderStatus(providers[provider]),
    )
  )
}

export function createIntegrationSettingsService({
  baseUrl = import.meta.env.VITE_INVENTORY_API_BASE_URL || '',
  fetchImpl = globalThis.fetch,
}: {
  baseUrl?: string
  fetchImpl?: typeof fetch
} = {}) {
  const request = async (
    path: string,
    { method = 'GET', body }: { method?: string; body?: unknown } = {},
  ): Promise<unknown> => {
    let response: Response
    try {
      response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/api/v1${path}`, {
        method,
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(15000),
      })
    } catch (error) {
      throw new IntegrationSettingsApiError(
        0,
        'CONNECTION_ERROR',
        error instanceof Error && error.name === 'TimeoutError'
          ? 'Yêu cầu quá thời gian. Hãy thử lại.'
          : 'Không kết nối được máy chủ tích hợp.',
      )
    }

    let value: unknown
    try {
      value = await response.json()
    } catch {
      throw new IntegrationSettingsApiError(
        502,
        'INVALID_RESPONSE',
        'Máy chủ tích hợp trả về dữ liệu không hợp lệ.',
      )
    }
    if (!response.ok) {
      if (response.status === 401) notifyAuthenticationExpired()
      const error = isRecord(value) && isRecord(value.error) ? value.error : {}
      throw new IntegrationSettingsApiError(
        response.status,
        typeof error.code === 'string' ? error.code : 'API_ERROR',
        typeof error.message === 'string' ? error.message : 'Không thể xử lý yêu cầu.',
      )
    }
    return value
  }

  const settingsPath = (provider?: IntegrationProvider) =>
    `/integrations/settings${provider ? `/${provider}` : ''}`

  const parseTikTokShopAccounts = (value: unknown): TikTokShopAccount[] => {
    if (!Array.isArray(value) || !value.every(isTikTokShopAccount))
      throw new IntegrationSettingsApiError(
        502,
        'INVALID_TIKTOK_SHOPS',
        'Danh sách TikTok Shop không hợp lệ.',
      )
    return value.map((account) => ({
      ...account,
      categories: account.categories ?? [],
    }))
  }

  const parseTikTokShopAssignmentOptions = (value: unknown): TikTokShopAssignmentOption[] => {
    if (!Array.isArray(value) || !value.every(isTikTokShopAssignmentOption))
      throw new IntegrationSettingsApiError(
        502,
        'INVALID_TIKTOK_SHOP_ASSIGNMENTS',
        'Danh sách phân công TikTok Shop không hợp lệ.',
      )
    return value
  }

  const parseTikTokShopCatalog = (value: unknown, shopId: string): TikTokShopCatalog => {
    if (
      !isRecord(value) ||
      value.shopId !== shopId ||
      !(value.lastSyncedAt === null || typeof value.lastSyncedAt === 'string') ||
      !Array.isArray(value.variants) ||
      !value.variants.every(isTikTokShopCatalogVariant) ||
      !Array.isArray(value.internalProducts) ||
      !value.internalProducts.every(isTikTokShopProduct)
    )
      throw new IntegrationSettingsApiError(
        502,
        'INVALID_TIKTOK_SHOP_CATALOG',
        'Danh mục sản phẩm TikTok Shop không hợp lệ.',
      )
    return {
      shopId,
      lastSyncedAt: value.lastSyncedAt,
      variants: value.variants,
      internalProducts: value.internalProducts,
    }
  }

  return {
    async status() {
      const value = await request(settingsPath())
      if (!isStatus(value))
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_STATUS',
          'Trạng thái tích hợp không hợp lệ.',
        )
      return value
    },
    async test(provider: IntegrationProvider, credentials: ProviderCredentials) {
      const value = await request(`${settingsPath(provider)}/test`, {
        method: 'POST',
        body: credentials,
      })
      if (
        !isRecord(value) ||
        value.provider !== provider ||
        value.tested !== true ||
        typeof value.accountName !== 'string'
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_TEST_RESULT',
          'Kết quả kiểm tra kết nối không hợp lệ.',
        )
      return { accountName: value.accountName }
    },
    async save(provider: IntegrationProvider, credentials: ProviderCredentials) {
      const value = await request(settingsPath(provider), {
        method: 'PUT',
        body: credentials,
      })
      if (
        !isRecord(value) ||
        value.provider !== provider ||
        typeof value.accountName !== 'string' ||
        !isStatus(value.status)
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_SAVE_RESULT',
          'Máy chủ không xác nhận đã lưu cấu hình.',
        )
      return { accountName: value.accountName, status: value.status }
    },
    async remove(provider: IntegrationProvider) {
      const value = await request(settingsPath(provider), { method: 'DELETE' })
      if (!isStatus(value))
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_REMOVE_RESULT',
          'Máy chủ không xác nhận đã ngắt cấu hình.',
        )
      return value
    },
    async authorize(provider: 'tiktok' | 'tiktokshop', credentials: Record<string, string> = {}) {
      const value = await request(`${settingsPath(provider)}/authorize`, {
        method: 'POST',
        body: credentials,
      })
      if (
        !isRecord(value) ||
        typeof value.authorizationUrl !== 'string' ||
        typeof value.callbackOrigin !== 'string'
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_AUTHORIZATION_RESULT',
          'Máy chủ không trả về liên kết OAuth hợp lệ.',
        )
      let authorizationUrl: URL
      let callbackOrigin: URL
      try {
        authorizationUrl = new URL(value.authorizationUrl)
        callbackOrigin = new URL(value.callbackOrigin)
      } catch {
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_AUTHORIZATION_RESULT',
          'Máy chủ không trả về liên kết OAuth hợp lệ.',
        )
      }
      if (
        callbackOrigin.protocol !== 'https:' ||
        callbackOrigin.username ||
        callbackOrigin.password ||
        callbackOrigin.pathname !== '/' ||
        callbackOrigin.search ||
        callbackOrigin.hash ||
        callbackOrigin.origin !== value.callbackOrigin
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_AUTHORIZATION_RESULT',
          'Máy chủ không trả về nguồn callback OAuth an toàn.',
        )
      if (
        authorizationUrl.protocol !== 'https:' ||
        authorizationUrl.username ||
        authorizationUrl.password ||
        authorizationUrl.origin !==
          (provider === 'tiktok' ? 'https://www.tiktok.com' : 'https://services.tiktokshop.com')
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_AUTHORIZATION_RESULT',
          'Máy chủ không trả về liên kết OAuth an toàn.',
        )
      return {
        authorizationUrl: authorizationUrl.href,
        callbackOrigin: callbackOrigin.origin,
      }
    },
    async listTikTokShopAccounts() {
      return parseTikTokShopAccounts(await request(`${settingsPath('tiktokshop')}/accounts`))
    },
    async removeTikTokShopAccount(shopId: string) {
      return parseTikTokShopAccounts(
        await request(`${settingsPath('tiktokshop')}/accounts/${encodeURIComponent(shopId)}`, {
          method: 'DELETE',
        }),
      )
    },
    async setTikTokShopCategories(shopId: string, categories: string[]) {
      const value = await request(
        `${settingsPath('tiktokshop')}/accounts/${encodeURIComponent(shopId)}/categories`,
        { method: 'PUT', body: { categories } },
      )
      if (
        !isRecord(value) ||
        value.shopId !== shopId ||
        !Array.isArray(value.categories) ||
        !value.categories.every((category) => typeof category === 'string')
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_TIKTOK_SHOP_CATEGORIES',
          'Máy chủ không xác nhận danh mục TikTok Shop.',
        )
      return { shopId: value.shopId, categories: value.categories }
    },
    async listTikTokShopProducts(shopId: string): Promise<TikTokShopProductList> {
      const value = await request(
        `${settingsPath('tiktokshop')}/accounts/${encodeURIComponent(shopId)}/products`,
      )
      if (
        !isRecord(value) ||
        value.shopId !== shopId ||
        !Array.isArray(value.products) ||
        !value.products.every(isTikTokShopProduct)
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_TIKTOK_SHOP_PRODUCTS',
          'Danh sách sản phẩm TikTok Shop không hợp lệ.',
        )
      return { shopId, products: value.products }
    },
    async setTikTokShopProducts(shopId: string, productIds: string[]) {
      const value = await request(
        `${settingsPath('tiktokshop')}/accounts/${encodeURIComponent(shopId)}/products`,
        { method: 'PUT', body: { productIds } },
      )
      if (
        !isRecord(value) ||
        value.shopId !== shopId ||
        !Array.isArray(value.productIds) ||
        !value.productIds.every((productId) => typeof productId === 'string') ||
        value.productIds.length !== productIds.length ||
        value.productIds.some((productId, index) => productId !== productIds[index])
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_TIKTOK_SHOP_PRODUCTS',
          'Máy chủ không xác nhận danh sách sản phẩm TikTok Shop.',
        )
      return { shopId, productIds: value.productIds }
    },
    async syncTikTokShopCatalog(shopId: string) {
      const value = await request(
        `${settingsPath('tiktokshop')}/accounts/${encodeURIComponent(shopId)}/catalog/sync`,
        { method: 'POST' },
      )
      if (
        !isRecord(value) ||
        value.shopId !== shopId ||
        typeof value.productCount !== 'number' ||
        typeof value.skuCount !== 'number' ||
        typeof value.lastSyncedAt !== 'string'
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_TIKTOK_SHOP_SYNC',
          'Máy chủ không xác nhận đã đồng bộ catalog TikTok Shop.',
        )
      return {
        shopId,
        productCount: value.productCount,
        skuCount: value.skuCount,
        lastSyncedAt: value.lastSyncedAt,
      }
    },
    async getTikTokShopCatalog(shopId: string) {
      return parseTikTokShopCatalog(
        await request(
          `${settingsPath('tiktokshop')}/accounts/${encodeURIComponent(shopId)}/catalog`,
        ),
        shopId,
      )
    },
    async setTikTokShopCatalogMappings(
      shopId: string,
      mappings: Array<{ productId: string; externalSkuId: string; internalSkuId: string | null }>,
    ) {
      return parseTikTokShopCatalog(
        await request(
          `${settingsPath('tiktokshop')}/accounts/${encodeURIComponent(shopId)}/catalog/mappings`,
          { method: 'PUT', body: { mappings } },
        ),
        shopId,
      )
    },
    async listTikTokShopOrderWarehouses(): Promise<TikTokShopOrderWarehouse[]> {
      const value = await request(`${settingsPath('tiktokshop')}/accounts/order-warehouses`)
      if (
        !Array.isArray(value) ||
        !value.every(
          (warehouse) =>
            isRecord(warehouse) &&
            typeof warehouse.id === 'string' &&
            typeof warehouse.name === 'string',
        )
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_TIKTOK_SHOP_WAREHOUSES',
          'Danh sách kho nhập đơn TikTok Shop không hợp lệ.',
        )
      return value
    },
    async syncTikTokShopOrders(
      shopId: string,
      warehouseId: string,
    ): Promise<TikTokShopOrderImportResult> {
      const value = await request(
        `${settingsPath('tiktokshop')}/accounts/${encodeURIComponent(shopId)}/orders/sync`,
        { method: 'POST', body: { warehouseId } },
      )
      if (
        !isRecord(value) ||
        value.shopId !== shopId ||
        typeof value.fromTime !== 'number' ||
        typeof value.lastSyncedAt !== 'string' ||
        !Array.isArray(value.imported) ||
        !value.imported.every(isTikTokShopImportedOrder) ||
        !Array.isArray(value.skipped) ||
        !value.skipped.every(isTikTokShopSkippedOrder) ||
        !isNonNegativeSafeInteger(value.importedCount) ||
        !isNonNegativeSafeInteger(value.alreadyImportedCount) ||
        !isNonNegativeSafeInteger(value.ignoredStatusCount) ||
        !isNonNegativeSafeInteger(value.skippedCount)
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_TIKTOK_SHOP_ORDER_SYNC',
          'Kết quả nhập đơn TikTok Shop không hợp lệ.',
        )
      return {
        shopId,
        fromTime: value.fromTime,
        lastSyncedAt: value.lastSyncedAt,
        imported: value.imported,
        importedCount: value.importedCount,
        alreadyImportedCount: value.alreadyImportedCount,
        ignoredStatusCount: value.ignoredStatusCount,
        skipped: value.skipped,
        skippedCount: value.skippedCount,
      }
    },
    async syncTikTokShopMessages(shopId: string): Promise<TikTokShopInboxSyncResult> {
      const value = await request(
        `${settingsPath('tiktokshop')}/accounts/${encodeURIComponent(shopId)}/inbox/sync`,
        { method: 'POST' },
      )
      if (
        !isRecord(value) ||
        typeof value.shopId !== 'string' ||
        value.shopId !== shopId ||
        !isNonNegativeSafeInteger(value.importedConversations) ||
        !isNonNegativeSafeInteger(value.importedMessages) ||
        !isNonNegativeSafeInteger(value.skippedConversations) ||
        typeof value.hasMoreConversations !== 'boolean'
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_TIKTOK_SHOP_INBOX_SYNC',
          'Kết quả đồng bộ tin nhắn TikTok Shop không hợp lệ.',
        )
      return {
        shopId,
        importedConversations: value.importedConversations,
        importedMessages: value.importedMessages,
        skippedConversations: value.skippedConversations,
        hasMoreConversations: value.hasMoreConversations,
      }
    },
    async listTikTokShopAssignmentOptions() {
      return parseTikTokShopAssignmentOptions(
        await request(`${settingsPath('tiktokshop')}/accounts/assignment-options`),
      )
    },
    async assignTikTokShop(shopId: string, userId: string) {
      const value = await request(
        `${settingsPath('tiktokshop')}/accounts/${encodeURIComponent(shopId)}/assignments`,
        { method: 'POST', body: { userId } },
      )
      if (
        !isRecord(value) ||
        value.assigned !== true ||
        value.shopId !== shopId ||
        value.userId !== userId
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_TIKTOK_SHOP_ASSIGNMENT',
          'Máy chủ không xác nhận phân công TikTok Shop.',
        )
      return value
    },
    async unassignTikTokShop(shopId: string, userId: string) {
      const value = await request(
        `${settingsPath('tiktokshop')}/accounts/${encodeURIComponent(shopId)}/assignments/${encodeURIComponent(userId)}`,
        { method: 'DELETE' },
      )
      if (
        !isRecord(value) ||
        value.removed !== true ||
        value.shopId !== shopId ||
        value.userId !== userId
      )
        throw new IntegrationSettingsApiError(
          502,
          'INVALID_TIKTOK_SHOP_ASSIGNMENT',
          'Máy chủ không xác nhận gỡ phân công TikTok Shop.',
        )
      return value
    },
  }
}

export const integrationSettingsService = createIntegrationSettingsService()
