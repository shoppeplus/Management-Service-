import { notifyAuthenticationExpired } from './authSession'
import { z } from 'zod'
import { APP_MODE } from './inboxService'

const apiError = z.object({ error: z.object({ message: z.string() }) })
const shopSchema = z.object({ shopId: z.string(), shopName: z.string() })
const policySchema = z.object({
  shopId: z.string(),
  syncMode: z.enum(['mirror', 'warehouse_master']),
  defaultWarehouseId: z.string().nullable(),
  safetyBuffer: z.number().int(),
  allocationPercent: z.number().int(),
  updatedAt: z.string(),
})
const reconciliationSchema = z.object({
  shops: z.array(shopSchema),
  policies: z.array(policySchema),
  variants: z.array(
    z.object({
      shopId: z.string(),
      productId: z.string(),
      externalSkuId: z.string(),
      skuId: z.string(),
      sku: z.string(),
      name: z.string(),
      internalAvailable: z.number().int(),
      remoteQuantity: z.number().int().nullable(),
      publishableStock: z.number().int(),
      driftStatus: z.enum(['OVERSOLD_RISK', 'UNDER_PUBLISHED', 'IN_SYNC', 'NOT_SYNCED']),
      syncedAt: z.string().nullable(),
    }),
  ),
})
const previewSchema = z.object({
  shops: z.array(shopSchema),
  products: z.array(
    z.object({
      sku: z.string(),
      suggestedName: z.string(),
      quantity: z.number().int(),
      remotePriceVnd: z.number().int().nullable(),
      marketplaceSkus: z.array(
        z.object({ shopId: z.string(), productId: z.string(), externalSkuId: z.string() }),
      ),
    }),
  ),
})

export type MarketplaceReconciliation = z.infer<typeof reconciliationSchema>
export type MarketplaceBootstrapPreview = z.infer<typeof previewSchema>
export type MarketplaceBootstrapProduct = {
  sku: string
  name: string
  category: string
  subCategory: string
  cost: number | null
  price: number | null
}

const baseUrl = (import.meta.env.VITE_INVENTORY_API_BASE_URL || '').replace(/\/$/, '')

async function request(path: string, method = 'GET', body?: unknown) {
  const response = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  const value: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationExpired()
    const parsed = apiError.safeParse(value)
    throw new Error(
      parsed.success
        ? parsed.data.error.message
        : `API tồn kho sàn trả lỗi HTTP ${response.status}.`,
    )
  }
  return value
}

export async function loadMarketplaceReconciliation(): Promise<MarketplaceReconciliation> {
  if (APP_MODE === 'demo') throw new Error('Đối soát tồn sàn cần kết nối máy chủ kho.')
  return reconciliationSchema.parse(await request('/inventory/marketplace/reconciliation'))
}

export async function updateMarketplacePolicy(
  shopId: string,
  policy: {
    syncMode: 'mirror' | 'warehouse_master'
    defaultWarehouseId: string | null
    safetyBuffer: number
    allocationPercent: number
  },
) {
  if (APP_MODE === 'demo') throw new Error('Chính sách tồn sàn cần kết nối máy chủ kho.')
  await request(`/inventory/marketplace/policies/${encodeURIComponent(shopId)}`, 'PUT', policy)
}

export async function previewMarketplaceBootstrap(input: {
  mergeRule: 'primary_shop' | 'max' | 'sum'
  primaryShopId?: string
}): Promise<MarketplaceBootstrapPreview> {
  if (APP_MODE === 'demo') throw new Error('Dựng kho từ sàn cần kết nối máy chủ kho.')
  return previewSchema.parse(
    await request('/inventory/marketplace/bootstrap-preview', 'POST', input),
  )
}

export async function stageMarketplaceBootstrap(input: {
  warehouseId: string
  mergeRule: 'primary_shop' | 'max' | 'sum'
  primaryShopId?: string
  products: Array<MarketplaceBootstrapProduct & { reorderPoint: number; maxStock: number }>
}) {
  if (APP_MODE === 'demo') throw new Error('Dựng kho từ sàn cần kết nối máy chủ kho.')
  return z
    .object({ id: z.string(), status: z.string() })
    .parse(await request('/inventory/marketplace/bootstrap-stage', 'POST', input))
}

export async function stageMarketplaceReconciliation(shopId: string, warehouseId: string) {
  if (APP_MODE === 'demo') throw new Error('Cân bằng tồn sàn cần kết nối máy chủ kho.')
  return z.object({ id: z.string(), status: z.string() }).parse(
    await request('/inventory/marketplace/reconciliation/stage', 'POST', {
      shopId,
      warehouseId,
    }),
  )
}
