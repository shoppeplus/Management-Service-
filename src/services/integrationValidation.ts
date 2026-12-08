import type {
  ProviderCredentialStatus,
  IntegrationSettingsStatus,
  TikTokShopAccount,
  TikTokShopAssignment,
  TikTokShopAssignmentOption,
  TikTokShopProduct,
  TikTokShopCatalogVariant,
  TikTokShopCatalog,
} from '../types/integrationSettings'
export class IntegrationSettingsApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

export const isNonNegativeSafeInteger = (value: unknown): value is number =>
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

export const isTikTokShopProduct = (value: unknown): value is TikTokShopProduct =>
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

export const isTikTokShopImportedOrder = (
  value: unknown,
): value is { orderId: string; salesOrderId: string } =>
  isRecord(value) && typeof value.orderId === 'string' && typeof value.salesOrderId === 'string'

export const isTikTokShopSkippedOrder = (
  value: unknown,
): value is { orderId: string; reason: string } =>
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

export const isStatus = (value: unknown): value is IntegrationSettingsStatus => {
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

export const parseTikTokShopAccounts = (value: unknown): TikTokShopAccount[] => {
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

export const parseTikTokShopAssignmentOptions = (value: unknown): TikTokShopAssignmentOption[] => {
  if (!Array.isArray(value) || !value.every(isTikTokShopAssignmentOption))
    throw new IntegrationSettingsApiError(
      502,
      'INVALID_TIKTOK_SHOP_ASSIGNMENTS',
      'Danh sách phân công TikTok Shop không hợp lệ.',
    )
  return value
}

export const parseTikTokShopCatalog = (value: unknown, shopId: string): TikTokShopCatalog => {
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
