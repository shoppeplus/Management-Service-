import { warrantyAgingResponse } from '../types/warrantyAging'
import { notifyAuthenticationExpired } from './authSession'
import type { WarrantyAgingResponse } from '../types/inventory'
import {
  isRecord,
  isAccountSession,
  isAccountUser,
  isLoginEvent,
  isAccountActivity,
  InventoryApiError,
  assertInventorySnapshot,
  type InventoryAccountSession,
  type InventoryAccountUser,
  type InventoryAccountActivity,
  type InventoryLoginEvent,
} from './inventoryValidation'
export {
  InventoryApiError,
  assertInventorySnapshot,
  type InventoryAccountSession,
  type InventoryAccountUser,
  type InventoryAccountActivity,
  type InventoryLoginEvent,
} from './inventoryValidation'

export function createInventoryService(baseUrl = '') {
  let actorScope: string | null = null
  let sessionGeneration = 0
  let verifiedSession: InventoryAccountSession | null = null
  function resetSession() {
    sessionGeneration++
    actorScope = null
    verifiedSession = null
  }
  const canonical = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(canonical)
      : isRecord(value)
        ? Object.fromEntries(
            Object.keys(value)
              .sort()
              .map((key) => [key, canonical(value[key])]),
          )
        : value
  const digest = async (value: unknown) =>
    Array.from(
      new Uint8Array(
        await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(JSON.stringify(canonical(value))),
        ),
      ),
    )
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
  const persistedKey = async (scope: string, body: unknown) => {
    try {
      const storageKey = `smartsales.inventory.retry.v1.${await digest([baseUrl, scope, body])}`
      const storage = globalThis.sessionStorage
      const saved = storage.getItem(storageKey)
      if (saved && !/^[a-zA-Z0-9-]{16,128}$/.test(saved)) throw new Error('Invalid retry record')
      const key = saved ?? crypto.randomUUID()
      storage.setItem(storageKey, key)
      return {
        key,
        clear: () => {
          storage.removeItem(storageKey)
        },
      }
    } catch {
      throw new InventoryApiError(
        0,
        'RETRY_STORAGE_UNAVAILABLE',
        'Không thể lưu mã chống trùng cho thao tác. Kiểm tra quyền sessionStorage trước khi ghi kho. / Unable to persist the retry key. Enable session storage before changing inventory.',
      )
    }
  }
  const request = async (path: string, method = 'GET', body?: unknown, key?: string) => {
    const generation = sessionGeneration
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/v1${path}`, {
        method,
        credentials: 'include',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(key ? { 'Idempotency-Key': key } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      })
      const contentType = response.headers.get('content-type')
      if (contentType?.toLowerCase().includes('text/html'))
        throw new InventoryApiError(
          response.status >= 500 ? 0 : response.status,
          'API_NOT_READY',
          'Máy chủ kho chưa sẵn sàng hoặc proxy chưa kết nối API. Chạy npm run server:inventory rồi tải lại trang. / Inventory API is unavailable or the proxy is misconfigured. Run npm run server:inventory and reload.',
        )
      let value: unknown
      try {
        value = await response.json()
      } catch {
        throw new InventoryApiError(
          502,
          'INVALID_RESPONSE',
          'API kho trả về JSON không hợp lệ. / Invalid inventory API JSON.',
        )
      }
      if (!response.ok) {
        if (response.status === 401 && generation === sessionGeneration) {
          resetSession()
        }
        if (response.status === 401) notifyAuthenticationExpired()
        const error = isRecord(value) && isRecord(value.error) ? value.error : {}
        throw new InventoryApiError(
          response.status,
          typeof error.code === 'string' ? error.code : 'API_ERROR',
          typeof error.message === 'string' ? error.message : `Inventory API: ${response.status}`,
        )
      }
      return value
    } catch (error) {
      if (error instanceof InventoryApiError) throw error
      throw new InventoryApiError(
        0,
        'CONNECTION_ERROR',
        'Không kết nối được máy chủ kho. Nếu thao tác đã gửi, hãy tải lại hoặc thử lại để xác minh. / Inventory server unavailable. Reload or retry to verify submitted changes.',
      )
    } finally {
      clearTimeout(timeout)
    }
  }
  return {
    async warrantyAging(
      filters: {
        warehouseId?: string
        category?: string
        level?: 'expired' | 'critical' | 'warning' | 'ok'
        limit?: number
      } = {},
    ): Promise<WarrantyAgingResponse> {
      const query = new URLSearchParams()
      if (filters.warehouseId) query.set('warehouseId', filters.warehouseId)
      if (filters.category) query.set('category', filters.category)
      if (filters.level) query.set('level', filters.level)
      if (filters.limit) query.set('limit', String(filters.limit))
      const suffix = query.size ? `?${query.toString()}` : ''
      const value = await request(`/inventory/warranty-aging${suffix}`)
      const result = warrantyAgingResponse.safeParse(value)
      if (!result.success)
        throw new InventoryApiError(
          502,
          'INVALID_WARRANTY_AGING',
          'Dữ liệu cảnh báo bảo hành không hợp lệ.',
        )
      return result.data
    },
    async load(
      filters: {
        ledgerLimit?: number
        beforeSequence?: number
        warehouseId?: string
        skuId?: string
      } = {},
    ) {
      const generation = sessionGeneration
      const query = new URLSearchParams()
      if (filters.ledgerLimit !== undefined) query.set('ledgerLimit', String(filters.ledgerLimit))
      if (filters.beforeSequence !== undefined)
        query.set('beforeSequence', String(filters.beforeSequence))
      if (filters.warehouseId) query.set('warehouseId', filters.warehouseId)
      if (filters.skuId) query.set('skuId', filters.skuId)
      const suffix = query.size ? `?${query.toString()}` : ''
      const data = await request(`/inventory/snapshot${suffix}`)
      assertInventorySnapshot(data)
      if (generation === sessionGeneration)
        actorScope = JSON.stringify([data.tenant.id, data.actor.userId])
      return data
    },
    async login(email: string, password: string) {
      resetSession()
      await request('/auth/login', 'POST', { email, password })
    },
    async register(input: { companyName: string; name: string; email: string; password: string }) {
      resetSession()
      await request('/auth/register', 'POST', input)
    },
    async checkSession(accessPermissions?: readonly string[]): Promise<InventoryAccountSession> {
      // Only the menu with the exact array supplied by the current gate can reuse its result.
      // Calls from the gate itself always verify the cookie with the server.
      if (verifiedSession && verifiedSession.permissions === accessPermissions)
        return verifiedSession
      const generation = sessionGeneration
      verifiedSession = null
      const value: unknown = await request('/auth/me')
      if (!isAccountSession(value))
        throw new InventoryApiError(
          502,
          'INVALID_ACCOUNT_SESSION',
          'Thông tin phiên đăng nhập không hợp lệ. / Invalid account session.',
        )
      if (generation === sessionGeneration) verifiedSession = value
      return value
    },
    async changePassword(currentPassword: string, newPassword: string) {
      verifiedSession = null
      return request('/auth/password', 'POST', { currentPassword, newPassword })
    },
    async listUsers(): Promise<InventoryAccountUser[]> {
      const value: unknown = await request('/auth/users')
      if (!isRecord(value) || !Array.isArray(value.users) || !value.users.every(isAccountUser))
        throw new InventoryApiError(
          502,
          'INVALID_ACCOUNT_USERS',
          'Danh sách tài khoản nhân viên không hợp lệ. / Invalid employee account list.',
        )
      return value.users
    },
    async listLoginEvents(): Promise<InventoryLoginEvent[]> {
      const value: unknown = await request('/auth/login-events')
      if (!isRecord(value) || !Array.isArray(value.events) || !value.events.every(isLoginEvent))
        throw new InventoryApiError(
          502,
          'INVALID_LOGIN_EVENTS',
          'Lịch sử đăng nhập không hợp lệ. / Invalid login history.',
        )
      return value.events
    },
    async listUserActivity(id: string): Promise<InventoryAccountActivity[]> {
      const value: unknown = await request(`/auth/users/${encodeURIComponent(id)}/activity`)
      if (
        !isRecord(value) ||
        !Array.isArray(value.events) ||
        !value.events.every(isAccountActivity)
      )
        throw new InventoryApiError(
          502,
          'INVALID_ACCOUNT_ACTIVITY',
          'Lịch sử hoạt động nhân viên không hợp lệ. / Invalid employee activity history.',
        )
      return value.events
    },
    async createUser(input: { name: string; email: string; password: string; role: string }) {
      return request('/auth/users', 'POST', input)
    },
    async resetUserPassword(id: string, password: string) {
      return request(`/auth/users/${encodeURIComponent(id)}/password`, 'POST', { password })
    },
    async permissionCatalog(): Promise<{
      permissions: string[]
      defaults: Record<string, string[]>
    }> {
      const value: unknown = await request('/auth/permissions')
      if (
        !isRecord(value) ||
        !Array.isArray(value.permissions) ||
        !value.permissions.every((permission) => typeof permission === 'string') ||
        !isRecord(value.defaults) ||
        !Object.values(value.defaults).every(
          (permissions) =>
            Array.isArray(permissions) &&
            permissions.every((permission) => typeof permission === 'string'),
        )
      )
        throw new InventoryApiError(
          502,
          'INVALID_PERMISSION_CATALOG',
          'Danh mục quyền không hợp lệ. / Invalid permission catalog.',
        )
      return value as { permissions: string[]; defaults: Record<string, string[]> }
    },
    async updateUserPermissions(
      id: string,
      overrides: { permission: string; granted: boolean | null }[],
    ) {
      return request(`/auth/users/${encodeURIComponent(id)}/permissions`, 'PATCH', { overrides })
    },
    async updateUser(
      id: string,
      input: { name?: string; email?: string; role?: string; active?: boolean },
    ) {
      return request(`/auth/users/${encodeURIComponent(id)}`, 'PATCH', input)
    },
    async logout() {
      resetSession()
      await request('/auth/session', 'DELETE')
    },
    async command(action: string, input: Record<string, unknown>) {
      if (!actorScope)
        throw new InventoryApiError(
          401,
          'SESSION_CONTEXT_REQUIRED',
          'Tải lại kho để xác minh doanh nghiệp trước khi thao tác. / Reload inventory to verify your business before making changes.',
        )
      const scope = actorScope
      const body = { action, input }
      const { key, clear } = await persistedKey(scope, body)
      if (actorScope !== scope)
        throw new InventoryApiError(
          401,
          'SESSION_CHANGED',
          'Phiên đăng nhập đã thay đổi. / The session changed.',
        )
      try {
        const data = await request('/inventory/commands', 'POST', body, key)
        assertInventorySnapshot(data)
        if (scope !== JSON.stringify([data.tenant.id, data.actor.userId]))
          throw new InventoryApiError(
            401,
            'SESSION_CHANGED',
            'Phiên đăng nhập đã thay đổi. / The session changed.',
          )
        clear()
        return data
      } catch (error) {
        if (
          error instanceof InventoryApiError &&
          error.status >= 400 &&
          error.status < 500 &&
          ![408, 429].includes(error.status)
        )
          clear()
        throw error
      }
    },
  }
}

export const inventoryService = createInventoryService(
  import.meta.env.VITE_INVENTORY_API_BASE_URL || '',
)
