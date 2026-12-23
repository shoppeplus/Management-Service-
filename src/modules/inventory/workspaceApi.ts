import { z } from 'zod'
import { notifyAuthenticationExpired } from '../../services/authSession'
import { assertInventorySnapshot, InventoryApiError } from '../../services/inventory'
import type { InventorySnapshot } from './types'

const count = z.int().nonnegative()
const info = z.object({
  view: z.string(),
  issues: z
    .array(z.object({ id: z.string(), number: z.string(), reference: z.string() }))
    .optional(),
  summary: z
    .object({ onHand: z.int(), reserved: z.int(), available: z.int(), low: count })
    .optional(),
  expired: count.optional(),
  categories: z.array(z.string()).optional(),
  available: z.int().optional(),
  page: z.int().positive().optional(),
  pages: z.int().positive().optional(),
  total: count.optional(),
  counts: z
    .object({
      all: count,
      draft: count,
      confirmed: count,
      shipped: count,
      documents: count,
      purchases: count,
      expired: count,
    })
    .optional(),
})
export type WorkspaceData = InventorySnapshot & { workspace?: z.infer<typeof info> }
export type WorkspaceRequest = { query: string; scope?: InventorySnapshot }
const base = (import.meta.env.VITE_INVENTORY_API_BASE_URL || '').replace(/\/$/, '')
const identity = (data: InventorySnapshot) => JSON.stringify([data.tenant.id, data.actor.userId])

// The view and page must not change the retry identity of a pending command.
async function retry(scope: InventorySnapshot, body: unknown) {
  const canonical = JSON.stringify([base, identity(scope), body], (_, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  )
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical))
  const name =
    'smartsales.inventory.retry.v1.' +
    Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  try {
    const key = sessionStorage.getItem(name) ?? crypto.randomUUID()
    if (!/^[a-zA-Z0-9-]{16,128}$/.test(key)) throw new Error()
    sessionStorage.setItem(name, key)
    return { key, clear: () => sessionStorage.removeItem(name) }
  } catch {
    throw new InventoryApiError(
      0,
      'RETRY_STORAGE_UNAVAILABLE',
      'Không thể lưu mã chống trùng. Kiểm tra sessionStorage trước khi ghi kho.',
    )
  }
}
export async function workspaceRequest(
  { query, scope }: WorkspaceRequest,
  body?: { action: string; input: Record<string, unknown> },
): Promise<WorkspaceData> {
  if (body && !scope)
    throw new InventoryApiError(401, 'SESSION_CONTEXT_REQUIRED', 'Tải lại kho trước khi thao tác.')
  const pending = body && scope ? await retry(scope, body) : null
  let response: Response
  try {
    response = await fetch(base + '/api/v1/inventory/workspace?' + query, {
      credentials: 'include',
      signal: AbortSignal.timeout(15000),
      method: body ? 'POST' : 'GET',
      headers: pending
        ? { 'Content-Type': 'application/json', 'Idempotency-Key': pending.key }
        : {},
      body: JSON.stringify(body),
    })
  } catch {
    throw new InventoryApiError(
      0,
      'CONNECTION_ERROR',
      'Không kết nối được máy chủ kho. Tải lại để kiểm tra thao tác.',
    )
  }
  const value: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationExpired()
    if (response.status >= 400 && response.status < 500 && ![408, 429].includes(response.status))
      pending?.clear()
    const detail = z
      .object({ error: z.object({ code: z.string(), message: z.string() }) })
      .safeParse(value).data?.error
    throw new InventoryApiError(
      response.status,
      detail?.code ?? 'API_ERROR',
      detail?.message ?? 'Không tải được dữ liệu kho.',
    )
  }
  assertInventorySnapshot(value)
  if (scope && identity(value) !== identity(scope))
    throw new InventoryApiError(401, 'SESSION_CHANGED', 'Phiên đăng nhập đã thay đổi.')
  const workspace = info.safeParse((value as WorkspaceData).workspace).data
  if (!workspace || workspace.view !== new URLSearchParams(query).get('view'))
    throw new InventoryApiError(502, 'INVALID_RESPONSE', 'Dữ liệu màn hình kho không hợp lệ.')
  pending?.clear()
  return { ...value, workspace }
}
