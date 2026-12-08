import { notifyAuthenticationExpired } from './authSession'
import { IntegrationSettingsApiError, isRecord } from './integrationValidation'
export function createIntegrationRequest(baseUrl: string, fetchImpl: typeof fetch) {
  return async (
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
}
