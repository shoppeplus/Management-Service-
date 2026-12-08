import { assertConnections, isChannelConnection } from '../lib/connections'
import {
  MAX_NEW_CUSTOMER_WINDOW_DAYS,
  MIN_NEW_CUSTOMER_WINDOW_DAYS,
} from '../lib/customerClassification'
import type {
  ChannelSyncResult,
  Conversation,
  Customer,
  CustomerPotentialStatus,
  InboxService,
} from '../types/inbox'
import { notifyAuthenticationExpired } from './authSession'
import {
  assertInboxSnapshot,
  channels,
  dateString,
  isConversation,
  isCustomer,
  nullableId,
  potentialStatuses,
  record,
} from './inboxValidation'
export function createApiInboxService(baseUrl: string): InboxService {
  const validUrl = (() => {
    try {
      return ['http:', 'https:'].includes(new URL(baseUrl).protocol)
    } catch {
      return false
    }
  })()
  let references:
    | {
        customers: Set<string>
        agents: Set<string>
        teams: Set<string>
        channels: Map<string, string>
      }
    | undefined
  const validateConversation = (result: unknown, id: string): Conversation => {
    if (
      !isConversation(result) ||
      result.id !== id ||
      (references &&
        (!references.customers.has(result.customerId) ||
          (result.assigneeId !== null && !references.agents.has(result.assigneeId)) ||
          (result.teamId !== null && !references.teams.has(result.teamId))))
    ) {
      throw new Error('API trả về hội thoại không hợp lệ. Hãy tải lại dữ liệu để đồng bộ.')
    }
    return result
  }
  async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    if (!validUrl) throw new Error('Live Mode cần VITE_API_BASE_URL hợp lệ. Chưa kết nối backend.')
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, {
        method,
        credentials: 'include',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      })
      if (!response.ok) {
        if (response.status === 401) notifyAuthenticationExpired()
        let message = `API trả về lỗi ${response.status}. Thay đổi chưa được lưu.`
        try {
          const result: unknown = await response.json()
          if (record(result) && record(result.error) && typeof result.error.message === 'string') {
            const apiMessage = result.error.message.trim()
            if (apiMessage) message = apiMessage
          }
        } catch {
          // Keep the explicit HTTP status when the server does not return JSON.
        }
        throw new Error(message)
      }
      let result: unknown
      try {
        result = await response.json()
      } catch {
        throw new Error('API trả về JSON không hợp lệ. Vui lòng kiểm tra backend.')
      }
      return result as T
    } catch (error) {
      if (error instanceof TypeError || (error instanceof Error && error.name === 'AbortError'))
        throw new Error('Không thể kết nối API. Kiểm tra backend và thử lại.')
      throw error
    } finally {
      clearTimeout(timeout)
    }
  }
  const acceptSnapshot = (result: unknown) => {
    assertInboxSnapshot(result, 'api')
    references = {
      customers: new Set(result.customers.map((item) => item.id)),
      agents: new Set(result.agents.map((item) => item.id)),
      teams: new Set(result.teams.map((item) => item.id)),
      channels: new Map(result.conversations.map((item) => [item.id, item.channel])),
    }
    return result
  }
  return {
    async load() {
      return acceptSnapshot(await request<unknown>('/inbox'))
    },
    async poll(knownCursor) {
      const result = await request<unknown>('/inbox?knownCursor=' + encodeURIComponent(knownCursor))
      if (record(result) && result.unchanged === true) {
        if (typeof result.cursor !== 'string' || result.cursor !== knownCursor)
          throw new Error('API returned an invalid inbox watermark.')
        return { unchanged: true, cursor: result.cursor }
      }
      return acceptSnapshot(result)
    },
    async listConnections() {
      const result = await request<unknown>('/integrations/channels')
      assertConnections(result)
      return result
    },
    async syncConnection(id, requestId) {
      const result = await request<ChannelSyncResult>(
        `/integrations/channels/${encodeURIComponent(id)}/sync`,
        'POST',
        { requestId },
      )
      if (
        !record(result) ||
        !isChannelConnection(result.connection) ||
        result.connection.id !== id ||
        !Number.isSafeInteger(result.importedMessages) ||
        result.importedMessages < 0
      )
        throw new Error('Kết quả đồng bộ không hợp lệ. / Invalid sync response.')
      assertInboxSnapshot(result.inbox, 'api')
      references = {
        customers: new Set(result.inbox.customers.map((item) => item.id)),
        agents: new Set(result.inbox.agents.map((item) => item.id)),
        teams: new Set(result.inbox.teams.map((item) => item.id)),
        channels: new Map(result.inbox.conversations.map((item) => [item.id, item.channel])),
      }
      return result
    },
    async beginChannelConnection(channel) {
      if (!channels.includes(channel)) throw new Error('Kênh không hợp lệ. / Invalid channel.')
      const result = await request<unknown>(`/integrations/channels/${channel}/authorize`, 'POST')
      if (record(result) && typeof result.authorizationUrl === 'string') {
        try {
          const url = new URL(result.authorizationUrl)
          if (url.protocol === 'https:' && !url.username && !url.password) return url.href
        } catch {
          /* Rejected below. */
        }
      }
      throw new Error('Liên kết xác thực không hợp lệ. / Invalid authorization URL.')
    },
    async createCustomer(input) {
      const result = await request<unknown>('/customers', 'POST', input)
      if (!isCustomer(result) || references?.customers.has(result.id))
        throw new Error('API trả về khách hàng không hợp lệ. Hãy tải lại dữ liệu để đồng bộ.')
      references?.customers.add(result.id)
      return result
    },
    async updateConversation(id, patch) {
      const result = await request<unknown>(
        `/conversations/${encodeURIComponent(id)}`,
        'PATCH',
        patch,
      )
      return validateConversation(result, id)
    },
    async updateCustomer(id, patch) {
      const result = await request<unknown>(`/customers/${encodeURIComponent(id)}`, 'PATCH', patch)
      if (!isCustomer(result) || result.id !== id)
        throw new Error('API trả về khách hàng không hợp lệ. Hãy tải lại dữ liệu để đồng bộ.')
      return result
    },
    async updateCustomerPotential(id, status) {
      if (!potentialStatuses.includes(status)) throw new Error('Trạng thái tiềm năng không hợp lệ.')
      const result = await request<unknown>(
        `/operations/customers/${encodeURIComponent(id)}/potential`,
        'PATCH',
        { potentialStatus: status },
      )
      if (
        !record(result) ||
        !(result.firstInboundAt === null || dateString(result.firstInboundAt)) ||
        !['new', 'existing', 'unknown'].includes(result.tenure as string) ||
        !(
          result.daysSinceFirstInbound === null ||
          (Number.isSafeInteger(result.daysSinceFirstInbound) &&
            (result.daysSinceFirstInbound as number) >= 0)
        ) ||
        !potentialStatuses.includes(result.potentialStatus as CustomerPotentialStatus) ||
        !nullableId(result.potentialUpdatedBy) ||
        !(result.potentialUpdatedAt === null || dateString(result.potentialUpdatedAt))
      )
        throw new Error('API trả về phân loại khách hàng không hợp lệ. Hãy tải lại dữ liệu.')
      return result as Pick<
        Customer,
        | 'firstInboundAt'
        | 'tenure'
        | 'daysSinceFirstInbound'
        | 'potentialStatus'
        | 'potentialUpdatedBy'
        | 'potentialUpdatedAt'
      >
    },
    async updateNewCustomerWindowDays(days) {
      if (
        !Number.isSafeInteger(days) ||
        days < MIN_NEW_CUSTOMER_WINDOW_DAYS ||
        days > MAX_NEW_CUSTOMER_WINDOW_DAYS
      )
        throw new Error('Ngưỡng khách mới phải từ 1 đến 365 ngày.')
      const result = await request<unknown>(
        '/operations/customer-classification-settings',
        'PATCH',
        { newCustomerWindowDays: days },
      )
      if (!record(result) || result.newCustomerWindowDays !== days)
        throw new Error('API trả về ngưỡng phân loại khách hàng không hợp lệ.')
      return days
    },
    async sendMessage(id, input) {
      const isTikTokShopReply =
        input.type === 'outgoing' && references?.channels.get(id) === 'tiktok'
      const isFacebookMessengerReply =
        input.type === 'outgoing' && references?.channels.get(id) === 'messenger'
      const result = await request<unknown>(
        isFacebookMessengerReply
          ? `/integrations/settings/facebook/conversations/${encodeURIComponent(id)}/messages`
          : `/conversations/${encodeURIComponent(id)}${isTikTokShopReply ? '/tiktokshop-messages' : '/messages'}`,
        'POST',
        isTikTokShopReply ? { text: input.text } : input,
      )
      return validateConversation(result, id)
    },
    async resetConversations() {
      throw new Error('Không cho phép đặt lại dữ liệu trong Live Mode.')
    },
    async reset() {
      throw new Error('Không cho phép đặt lại dữ liệu trong Live Mode.')
    },
  }
}
