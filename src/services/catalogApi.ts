import { notifyAuthenticationExpired } from './authSession'
import { z } from 'zod'
import { categoryList, productList } from '../types/productCatalog'
import { APP_MODE } from './inboxService'
import { demoCatalog } from './demoCatalogStore'
import type { AppAccess } from '../lib/access'
export async function catalogRequest(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<unknown> {
  const base = (import.meta.env.VITE_INVENTORY_API_BASE_URL || '').replace(/\/$/, '')
  const res = await fetch(base + '/api/v1/catalog/' + path, {
    method,
    credentials: 'include',
    signal: AbortSignal.timeout(15000),
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const value: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401) notifyAuthenticationExpired()
    const error = z.object({ error: z.object({ message: z.string() }) }).safeParse(value)
    throw new Error(
      error.success ? error.data.error.message : 'API danh mục trả lỗi HTTP ' + res.status,
    )
  }
  return value
}
export async function readCatalog(access: AppAccess) {
  if (APP_MODE === 'demo') return demoCatalog().read(access)
  const [categories, products] = await Promise.all([
    catalogRequest('categories'),
    catalogRequest('products'),
  ])
  const categoryData = categoryList.safeParse(categories),
    productData = productList.safeParse(products)
  if (!categoryData.success || !productData.success)
    throw new Error('Dữ liệu danh mục hoặc SKU từ máy chủ không hợp lệ.')
  return { categories: categoryData.data.categories, products: productData.data.products }
}
const changed = 'smartsales:catalog-changed'
export function refreshCatalog() {
  window.dispatchEvent(new Event(changed))
}
export function catalogChanged() {
  refreshCatalog()
  if (APP_MODE === 'live' && typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(changed)
    channel.postMessage('refresh')
    channel.close()
  }
}
export function subscribeCatalog(refresh: () => void) {
  window.addEventListener(changed, refresh)
  const channel =
    APP_MODE === 'live' && typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel(changed)
      : null
  if (channel) channel.onmessage = refresh
  window.addEventListener('focus', refresh)
  return () => {
    window.removeEventListener(changed, refresh)
    window.removeEventListener('focus', refresh)
    channel?.close()
  }
}
