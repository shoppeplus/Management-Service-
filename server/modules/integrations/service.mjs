import { createIntegrationAccess } from './integrations-access.mjs'
import { createCryptoVault } from './crypto-vault.mjs'
import { fail } from './integration-helpers.mjs'
import { createProviderChecker } from './provider-check.mjs'
import { createOAuthFlows } from './oauth-flows.mjs'
import { createTikTokShopApi } from './tiktokshop-api.mjs'
import { createTikTokShopCatalogOrders } from './tiktokshop-catalog-orders.mjs'
import { createTikTokShopAssignments } from './tiktokshop-assignments.mjs'
import { createIntegrationSettingsOperations } from './provider-settings.mjs'

export function createIntegrationSettings(db, options = {}) {
  const {
    encryptionKey = process.env.INTEGRATION_ENCRYPTION_KEY,
    tiktokBusinessEnabled = process.env.TIKTOK_BUSINESS_ENABLED === 'true',
    fetchImpl: transport = globalThis.fetch,
    defaults = {
      gemini: {
        apiKey: process.env.GEMINI_API_KEY || '',
        model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
      },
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
  } = options

  // Signed GET endpoints require query credentials. Do not forward or log the URL.
  const fetchImpl =
    typeof transport !== 'function'
      ? undefined
      : async (url, init) => {
          try {
            return await transport(url, {
              ...init,
              redirect: 'error',
              cache: 'no-store',
              referrerPolicy: 'no-referrer',
            })
          } catch {
            throw new Error('Provider transport failed')
          }
        }

  let access
  const vault = createCryptoVault(db, {
    encryptionKey,
    defaults,
    now,
    requireAdmin: (actor) => access.requireAdmin(actor),
    shopCategories: (tenantId, shopId) => access.shopCategories(tenantId, shopId),
  })
  access = createIntegrationAccess(db, fail, vault.getTikTokShopAccount)
  const providerChecker = createProviderChecker({ fetchImpl, defaults, now, tiktokBusinessEnabled })
  const oauth = createOAuthFlows({
    db,
    defaults,
    redirectUris,
    tiktokBusinessEnabled,
    fetchImpl,
    now,
    access,
    vault,
    providerChecker,
  })
  const shopApi = createTikTokShopApi({ fetchImpl, now, access, vault })
  const catalogOrders = createTikTokShopCatalogOrders({
    db,
    now,
    access,
    tiktokShopApi: shopApi.tiktokShopApi,
  })
  const assignments = createTikTokShopAssignments({
    db,
    now,
    access,
    vault,
    getTikTokShopCatalog: catalogOrders.getTikTokShopCatalog,
  })
  const settings = createIntegrationSettingsOperations({
    db,
    defaults,
    now,
    access,
    vault,
    providerChecker,
    oauth,
  })

  return {
    status: settings.status,
    credentialsFor: vault.credentialsFor,
    beginOAuth: oauth.beginOAuth,
    completeOAuth: oauth.completeOAuth,
    test: settings.test,
    save: settings.save,
    listTikTokShopAccounts: vault.listTikTokShopAccounts,
    listTikTokShopProducts: catalogOrders.listTikTokShopProducts,
    setTikTokShopProducts: assignments.setTikTokShopProducts,
    syncTikTokShopMessages: shopApi.syncTikTokShopMessages,
    sendTikTokShopMessage: shopApi.sendTikTokShopMessage,
    syncTikTokShopProducts: catalogOrders.syncTikTokShopProducts,
    getTikTokShopCatalog: catalogOrders.getTikTokShopCatalog,
    setTikTokShopCatalogMappings: assignments.setTikTokShopCatalogMappings,
    syncTikTokShopOrders: catalogOrders.syncTikTokShopOrders,
    listTikTokShopOrderWarehouses: catalogOrders.listTikTokShopOrderWarehouses,
    setTikTokShopCategories: assignments.setTikTokShopCategories,
    listTikTokShopAssignmentOptions: assignments.listTikTokShopAssignmentOptions,
    assignTikTokShop: assignments.assignTikTokShop,
    unassignTikTokShop: assignments.unassignTikTokShop,
    removeTikTokShopAccount: vault.removeTikTokShopAccount,
    remove: settings.remove,
  }
}
