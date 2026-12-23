import { notifyAuthenticationExpired } from './authSession'

export interface FacebookPageConnection {
  pageId: string
  accountName: string
  webhookSubscribed: boolean
  createdAt: string
  updatedAt: string
}

interface FacebookOAuthStart {
  authorizationUrl: string
  callbackOrigin: string
  openerOrigin: string
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const isFacebookPage = (value: unknown): value is FacebookPageConnection =>
  isRecord(value) &&
  typeof value.pageId === 'string' &&
  /^\d{1,30}$/.test(value.pageId) &&
  typeof value.accountName === 'string' &&
  typeof value.webhookSubscribed === 'boolean' &&
  typeof value.createdAt === 'string' &&
  typeof value.updatedAt === 'string'

const defaultBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  (typeof window === 'undefined' ? '' : `${window.location.origin}/api/v1`)

export function createFacebookMessengerService({
  baseUrl = defaultBaseUrl,
  fetchImpl = globalThis.fetch,
}: {
  baseUrl?: string
  fetchImpl?: typeof fetch
} = {}) {
  const request = async (path: string, method = 'GET'): Promise<unknown> => {
    if (!baseUrl) throw new Error('Live Mode cần VITE_API_BASE_URL hợp lệ. Chưa kết nối backend.')
    let response: Response
    try {
      response = await fetchImpl(`${baseUrl.replace(/\/$/, '')}${path}`, {
        method,
        credentials: 'include',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      })
    } catch (error) {
      throw new Error(
        error instanceof Error && error.name === 'TimeoutError'
          ? 'Yêu cầu quá thời gian. Hãy thử lại.'
          : 'Không thể kết nối API. Kiểm tra backend và thử lại.',
      )
    }

    let result: unknown
    try {
      result = await response.json()
    } catch {
      throw new Error('API trả về JSON không hợp lệ. Vui lòng kiểm tra backend.')
    }
    if (!response.ok) {
      const error = isRecord(result) && isRecord(result.error) ? result.error : {}
      if (
        error.code === 'UNAUTHENTICATED' ||
        (response.status === 401 && error.code !== 'FACEBOOK_REAUTH_REQUIRED')
      )
        notifyAuthenticationExpired()
      throw new Error(
        typeof error.message === 'string'
          ? error.message
          : `API trả về lỗi ${response.status}. Thay đổi chưa được lưu.`,
      )
    }
    return result
  }

  const parsePages = (value: unknown): FacebookPageConnection[] => {
    if (!Array.isArray(value) || !value.every(isFacebookPage))
      throw new Error('Danh sách Facebook Page không hợp lệ.')
    return value.map((page) => ({ ...page }))
  }

  return {
    async beginOAuth(): Promise<FacebookOAuthStart> {
      const result = await request('/integrations/settings/facebook/authorize', 'POST')
      if (
        !isRecord(result) ||
        typeof result.authorizationUrl !== 'string' ||
        typeof result.callbackOrigin !== 'string' ||
        typeof result.openerOrigin !== 'string'
      ) {
        throw new Error('Liên kết xác thực Facebook không hợp lệ.')
      }
      let authorizationUrl: URL
      let callbackUrl: URL
      let openerUrl: URL
      try {
        authorizationUrl = new URL(result.authorizationUrl)
        callbackUrl = new URL(result.callbackOrigin)
        openerUrl = new URL(result.openerOrigin)
      } catch {
        throw new Error('Liên kết xác thực Facebook không hợp lệ.')
      }
      const localHttpOrigins =
        openerUrl.protocol === 'http:' &&
        ['localhost', '127.0.0.1', '[::1]'].includes(openerUrl.hostname)
      if (
        authorizationUrl.protocol !== 'https:' ||
        authorizationUrl.hostname !== 'www.facebook.com' ||
        authorizationUrl.username ||
        authorizationUrl.password ||
        callbackUrl.protocol !== 'https:' ||
        callbackUrl.origin !== result.callbackOrigin ||
        callbackUrl.username ||
        callbackUrl.password ||
        openerUrl.origin !== result.openerOrigin ||
        (openerUrl.protocol !== 'https:' && !localHttpOrigins) ||
        openerUrl.username ||
        openerUrl.password
      )
        throw new Error('Liên kết xác thực Facebook không hợp lệ.')
      return {
        authorizationUrl: authorizationUrl.href,
        callbackOrigin: callbackUrl.origin,
        openerOrigin: openerUrl.origin,
      }
    },
    async listPages(): Promise<FacebookPageConnection[]> {
      return parsePages(await request('/integrations/settings/facebook/pages'))
    },
    async syncPage(pageId: string): Promise<number> {
      if (!/^\d{1,30}$/.test(pageId)) throw new Error('Facebook Page ID không hợp lệ.')
      const result = await request(
        `/integrations/settings/facebook/pages/${encodeURIComponent(pageId)}/sync`,
        'POST',
      )
      if (
        !isRecord(result) ||
        result.pageId !== pageId ||
        typeof result.importedMessages !== 'number' ||
        !Number.isSafeInteger(result.importedMessages) ||
        result.importedMessages < 0
      )
        throw new Error('Kết quả đồng bộ Facebook không hợp lệ.')
      return result.importedMessages
    },
    async disconnectPage(pageId: string): Promise<FacebookPageConnection[]> {
      if (!/^\d{1,30}$/.test(pageId)) throw new Error('Facebook Page ID không hợp lệ.')
      return parsePages(
        await request(
          `/integrations/settings/facebook/pages/${encodeURIComponent(pageId)}`,
          'DELETE',
        ),
      )
    },
  }
}

export const facebookMessengerService = createFacebookMessengerService()
