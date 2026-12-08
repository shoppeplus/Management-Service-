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
