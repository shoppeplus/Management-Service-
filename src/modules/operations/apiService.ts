import {
  assertInboxSnapshot,
  createApiInboxService,
  inboxService as defaultInboxService,
} from '../../services/inboxService'
import { notifyAuthenticationExpired } from '../../services/authSession'
import type { InboxData, InboxService } from '../../types/inbox'
import { assertOperationsData, isRecord } from './validation'
import { reject } from '../../lib/operationErrors'
import { translateMessage } from '../../i18n'
import type { OperationsSnapshot, OperationsService } from './types'

async function rejectResponse(response: Response, vi: string, enSource: string, enNote = '') {
  if (response.status === 401) notifyAuthenticationExpired()
  let reason = ''
  try {
    const body: unknown = await response.json()
    if (isRecord(body) && isRecord(body.error) && typeof body.error.message === 'string')
      reason = body.error.message.trim()
  } catch {
    // Giữ mã HTTP khi server không trả JSON.
  }
  return reason
    ? reject(reason, `${enSource} returned ${response.status}: ${translateMessage(reason, 'en')}`)
    : reject(vi, `${enSource} returned ${response.status}.${enNote}`)
}

export function createApiOperationsService(
  baseUrl: string,
  inbox: InboxService = defaultInboxService,
): OperationsService & { loadSnapshot(): Promise<OperationsSnapshot> } {
  const request = async (
    path: string,
    method = 'GET',
    body?: unknown,
    prefetchedInbox?: InboxData | Promise<InboxData>,
  ) => {
    try {
      if (!['http:', 'https:'].includes(new URL(baseUrl).protocol)) throw new Error()
    } catch {
      reject(
        'Chế độ trực tiếp cần VITE_API_BASE_URL hợp lệ.',
        'Live Mode requires a valid VITE_API_BASE_URL.',
      )
    }
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/operations${path}`, {
        method,
        credentials: 'include',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      })
      if (!response.ok)
        await rejectResponse(
          response,
          `API vận hành trả về lỗi ${response.status}. Thay đổi chưa được xác nhận.`,
          'Operations API',
          ' Changes have not been confirmed.',
        )
      let data: unknown
      try {
        data = await response.json()
      } catch {
        reject('API vận hành trả về JSON không hợp lệ.', 'Operations API returned invalid JSON.')
      }
      assertOperationsData(data, await (prefetchedInbox ?? inbox.load()), 'api')
      return data
    } catch (error) {
      if (error instanceof TypeError || (error instanceof Error && error.name === 'AbortError'))
        reject(
          'Không thể kết nối API vận hành. Kiểm tra backend và tải lại dữ liệu.',
          'Unable to connect to the operations API. Check the backend and reload data.',
        )
      throw error
    } finally {
      clearTimeout(timeout)
    }
  }
  const classification = createApiInboxService(baseUrl)
  const encoded = encodeURIComponent
  return {
    async loadSnapshot() {
      const pending = inbox.load()
      const [references, operations] = await Promise.all([
        pending,
        request('', 'GET', undefined, pending),
      ])
      return { inbox: references, operations }
    },
    load: (prefetchedInbox) => request('', 'GET', undefined, prefetchedInbox),
    async updateCustomerPotential(customerId, status) {
      const saved = await classification.updateCustomerPotential(customerId, status)
      if (saved.potentialStatus !== status)
        return reject(
          'API trả về đánh giá tiềm năng khác với lựa chọn. Hãy tải lại trang để kiểm tra.',
          'The returned rating differs from your selection. Reload the page to check it.',
        )
      try {
        return await request('')
      } catch {
        return reject(
          'Đã lưu đánh giá tiềm năng. Hãy tải lại trang để cập nhật dữ liệu.',
          'The customer rating was saved. Reload the page to refresh the data.',
        )
      }
    },
    async updateNewCustomerWindowDays(days) {
      await classification.updateNewCustomerWindowDays(days)
      try {
        return await request('')
      } catch {
        return reject(
          'Đã lưu ngưỡng phân loại khách mới. Hãy tải lại trang để cập nhật dữ liệu.',
          'The new-customer window was saved. Reload the page to refresh the data.',
        )
      }
    },
    updateCustomerProfile: (customerId, patch) =>
      request(`/customers/${encoded(customerId)}/profile`, 'PATCH', patch),
    addCustomerNote: (customerId, text) =>
      request(`/customers/${encoded(customerId)}/notes`, 'POST', { text }),
    createOrder: (input) => request('/orders', 'POST', input),
    changeOrderStatus: (orderId, status) =>
      request(`/orders/${encoded(orderId)}/status`, 'POST', { status }),
    changePaymentStatus: (orderId, status) =>
      request(`/orders/${encoded(orderId)}/payment`, 'POST', { status }),
    createShipment: (input) => request('/shipments', 'POST', input),
    advanceShipment: (shipmentId, status, description, actualDeliveredAt) =>
      request(`/shipments/${encoded(shipmentId)}/events`, 'POST', {
        status,
        description,
        actualDeliveredAt,
      }),
    createTicket: (input) => request('/tickets', 'POST', input),
    updateTicket: (ticketId, patch) => request(`/tickets/${encoded(ticketId)}`, 'PATCH', patch),
    addTicketComment: (ticketId, text) =>
      request(`/tickets/${encoded(ticketId)}/comments`, 'POST', { text }),
    async reset() {
      return reject(
        'Không cho phép khôi phục dữ liệu ở chế độ trực tiếp.',
        'Resetting data is not allowed in Live Mode.',
      )
    },
  }
}

export function createApiTeamOperationsSnapshotLoader(baseUrl: string) {
  return async (): Promise<OperationsSnapshot> => {
    try {
      if (!['http:', 'https:'].includes(new URL(baseUrl).protocol)) throw new Error()
    } catch {
      reject(
        'Chế độ trực tiếp cần VITE_API_BASE_URL hợp lệ.',
        'Live Mode requires a valid VITE_API_BASE_URL.',
      )
    }
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/team-operations`, {
        credentials: 'include',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      })
      if (!response.ok)
        await rejectResponse(
          response,
          `API dữ liệu nhóm trả về lỗi ${response.status}.`,
          'Team operations API',
        )
      let result: unknown
      try {
        result = await response.json()
      } catch {
        reject(
          'API dữ liệu nhóm trả về JSON không hợp lệ.',
          'Team operations API returned invalid JSON.',
        )
      }
      if (!result || typeof result !== 'object' || Array.isArray(result))
        reject(
          'API dữ liệu nhóm trả về sai cấu trúc.',
          'Team operations API returned an invalid shape.',
        )
      const snapshot = result as Record<string, unknown>
      assertInboxSnapshot(snapshot.inbox, 'api')
      assertOperationsData(snapshot.operations, snapshot.inbox, 'api')
      return { inbox: snapshot.inbox, operations: snapshot.operations }
    } catch (error) {
      if (error instanceof TypeError || (error instanceof Error && error.name === 'AbortError'))
        reject(
          'Không thể kết nối API dữ liệu nhóm. Kiểm tra backend và tải lại dữ liệu.',
          'Unable to connect to the team operations API. Check the backend and reload data.',
        )
      throw error
    } finally {
      clearTimeout(timeout)
    }
  }
}
