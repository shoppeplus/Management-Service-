import type {
  IntegrationProvider,
  TikTokShopProductList,
  TikTokShopOrderWarehouse,
  TikTokShopOrderImportResult,
  TikTokShopInboxSyncResult,
  ProviderCredentials,
} from '../types/integrationSettings'
import {
  isRecord,
  isNonNegativeSafeInteger,
  isTikTokShopProduct,
  isTikTokShopImportedOrder,
  isTikTokShopSkippedOrder,
  isStatus,
  parseTikTokShopAccounts,
  parseTikTokShopAssignmentOptions,
  parseTikTokShopCatalog,
  IntegrationSettingsApiError,
} from './integrationValidation'
import { createIntegrationRequest } from './integrationRequest'
export type * from '../types/integrationSettings'
export { IntegrationSettingsApiError } from './integrationValidation'
export function createIntegrationSettingsService({
  baseUrl = import.meta.env.VITE_INVENTORY_API_BASE_URL || '',
  fetchImpl = globalThis.fetch,
}: {
  baseUrl?: string
  fetchImpl?: typeof fetch
} = {}) {
  const request = createIntegrationRequest(baseUrl, fetchImpl)
  const settingsPath = (provider?: IntegrationProvider) =>
    `/integrations/settings${provider ? `/${provider}` : ''}`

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
