import { createDemoData } from '../data/demo'
import { channelDemoConversation, demoConnections } from '../data/channelDemo'
import { CURRENT_AGENT_ID } from '../lib/inbox'
import {
  MAX_NEW_CUSTOMER_WINDOW_DAYS,
  MIN_NEW_CUSTOMER_WINDOW_DAYS,
} from '../lib/customerClassification'
import type {
  ConversationPatch,
  Customer,
  CustomerInput,
  CustomerPatch,
  InboxData,
  InboxService,
  SendMessageInput,
} from '../types/inbox'
import {
  clone,
  DEMO_STORAGE_KEY,
  priorities,
  potentialStatuses,
  refreshCustomerClassification,
  statuses,
  upgradeStoredClassification,
  assertInboxSnapshot,
  validateAttachments,
  validateCustomerInput,
} from './inboxValidation'
import type { DemoStorage } from './inboxValidation'
export function createDemoInboxService(
  options: { storage?: DemoStorage; now?: () => Date } = {},
): InboxService {
  let data: InboxData | undefined
  let sequence = 0
  const isTestEnv = import.meta.env.MODE === 'test' || import.meta.env.VITEST === true
  const activeStorageKey = isTestEnv ? DEMO_STORAGE_KEY : 'smartsales.inbox.demo.tiktok.v4'
  const now = options.now ?? (() => new Date())
  const getData = () => {
    if (data) return data
    let stored: string | null = null
    try {
      stored = options.storage?.getItem(activeStorageKey) ?? null
    } catch {
      throw new Error('Không thể đọc dữ liệu Demo trong trình duyệt. Kiểm tra quyền lưu trữ.')
    }
    if (stored) {
      let parsed: unknown
      try {
        parsed = JSON.parse(stored)
      } catch {
        throw new Error('Dữ liệu Demo đã lưu bị lỗi. Hãy đặt lại dữ liệu Demo để tiếp tục.')
      }
      parsed = upgradeStoredClassification(parsed, now().toISOString())
      assertInboxSnapshot(parsed)
      data = clone(parsed)
      refreshCustomerClassification(data, now().toISOString())
      assertInboxSnapshot(data)
    } else {
      data = createDemoData()
      refreshCustomerClassification(data, now().toISOString())
    }
    return data
  }
  const commit = (next: InboxData) => {
    try {
      options.storage?.setItem(activeStorageKey, JSON.stringify(next))
    } catch {
      throw new Error(
        'Không thể lưu thay đổi Demo. Bộ nhớ trình duyệt có thể đã đầy; hãy bỏ bớt tệp đính kèm.',
      )
    }
    data = next
  }
  const findConversation = (next: InboxData, id: string) => {
    const conversation = next.conversations.find((item) => item.id === id)
    if (!conversation) throw new Error('Không tìm thấy hội thoại.')
    return conversation
  }
  return {
    async load() {
      const current = getData()
      refreshCustomerClassification(current, now().toISOString())
      assertInboxSnapshot(current)
      return clone(current)
    },
    async poll() {
      return this.load()
    },
    async listConnections() {
      const saved = getData().connections ?? []
      return clone(
        demoConnections().map(
          (connection) => saved.find((item) => item.id === connection.id) ?? connection,
        ),
      )
    },
    async syncConnection(connectionId, requestId) {
      if (!requestId.trim()) throw new Error('Thiếu mã yêu cầu đồng bộ. / Missing sync request ID.')
      const next = clone(getData())
      const connection = (next.connections ?? demoConnections()).find(
        (item) => item.id === connectionId,
      )
      if (!connection || connection.status !== 'demo')
        throw new Error('Không tìm thấy kết nối Demo. / Demo connection not found.')
      const sentAt = now().toISOString()
      const sample = channelDemoConversation(connection.channel, sentAt)
      const existing = next.conversations.find((item) => item.id === sample.id)
      const importedMessages = existing ? 0 : sample.messages.length
      if (!existing) next.conversations.push(sample)
      if (!existing) refreshCustomerClassification(next, sentAt)
      const updated = { ...connection, lastSyncedAt: sentAt }
      next.connections = demoConnections().map((item) =>
        item.id === connectionId
          ? updated
          : (next.connections?.find((saved) => saved.id === item.id) ?? item),
      )
      assertInboxSnapshot(next)
      commit(next)
      return clone({ connection: updated, inbox: next, importedMessages })
    },
    async beginChannelConnection() {
      throw new Error(
        'Chuyển sang Live Mode để liên kết tài khoản thật. / Use Live Mode to connect an account.',
      )
    },
    async createCustomer(input) {
      const next = clone(getData())
      const clean = validateCustomerInput(input)
      const normalizedPhone = (phone: string) => phone.replace(/\D/g, '').replace(/^84/, '0')
      if (
        next.customers.some(
          (customer) =>
            (clean.email && customer.email.toLowerCase() === clean.email.toLowerCase()) ||
            (clean.phone && normalizedPhone(customer.phone) === normalizedPhone(clean.phone)),
        )
      ) {
        throw new Error('Khách hàng có email hoặc số điện thoại này đã tồn tại.')
      }
      const highest = Math.max(
        0,
        ...next.customers.map((customer) =>
          /^CUS-\d+$/.test(customer.id) ? Number(customer.id.slice(4)) : 0,
        ),
      )
      const customer: Customer = {
        ...clean,
        id: `CUS-${String(highest + 1).padStart(3, '0')}`,
        avatarColor: '#e3ddf0',
        firstInboundAt: null,
        tenure: 'unknown',
        daysSinceFirstInbound: null,
        potentialStatus: 'unrated',
        potentialUpdatedBy: null,
        potentialUpdatedAt: null,
      }
      next.customers.push(customer)
      commit(next)
      return clone(customer)
    },
    async updateConversation(id, patch: ConversationPatch) {
      const next = clone(getData())
      const conversation = findConversation(next, id)
      const allowed = ['status', 'priority', 'assigneeId', 'teamId', 'unread', 'tags', 'dueAt']
      if (Object.keys(patch).some((key) => !allowed.includes(key)))
        throw new Error('Trường hội thoại không được hỗ trợ.')
      if (patch.status !== undefined && !statuses.includes(patch.status))
        throw new Error('Trạng thái hội thoại không hợp lệ.')
      if (patch.priority !== undefined && !priorities.includes(patch.priority))
        throw new Error('Mức ưu tiên không hợp lệ.')
      if (
        patch.assigneeId !== undefined &&
        patch.assigneeId !== null &&
        !next.agents.some((agent) => agent.id === patch.assigneeId)
      )
        throw new Error('Nhân viên được chọn không tồn tại.')
      if (
        patch.teamId !== undefined &&
        patch.teamId !== null &&
        !next.teams.some((team) => team.id === patch.teamId)
      )
        throw new Error('Nhóm được chọn không tồn tại.')
      if (patch.unread !== undefined && (!Number.isInteger(patch.unread) || patch.unread < 0))
        throw new Error('Số tin chưa đọc không hợp lệ.')
      if (patch.dueAt !== undefined && !Number.isFinite(Date.parse(patch.dueAt)))
        throw new Error('Thời hạn xử lý không hợp lệ.')
      if (patch.tags !== undefined) {
        if (
          !Array.isArray(patch.tags) ||
          patch.tags.length > 10 ||
          patch.tags.some((tag) => typeof tag !== 'string' || !tag.trim() || tag.trim().length > 40)
        )
          throw new Error('Tối đa 10 nhãn, mỗi nhãn từ 1 đến 40 ký tự.')
        patch = { ...patch, tags: [...new Set(patch.tags.map((tag) => tag.trim()))] }
      }
      Object.assign(conversation, patch)
      commit(next)
      return clone(conversation)
    },
    async updateCustomer(id, patch: CustomerPatch) {
      const next = clone(getData())
      const customer = next.customers.find((item) => item.id === id)
      if (!customer) throw new Error('Không tìm thấy khách hàng.')
      if (
        Object.keys(patch).some(
          (key) => !['name', 'phone', 'email', 'company', 'membership', 'location'].includes(key),
        )
      )
        throw new Error('Trường thông tin khách hàng không được hỗ trợ.')
      const currentInput: CustomerInput = {
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        company: customer.company,
        membership: customer.membership,
        location: customer.location,
      }
      const updated: Customer = {
        ...validateCustomerInput({ ...currentInput, ...patch }),
        id: customer.id,
        avatarColor: customer.avatarColor,
        firstInboundAt: customer.firstInboundAt,
        tenure: customer.tenure,
        daysSinceFirstInbound: customer.daysSinceFirstInbound,
        potentialStatus: customer.potentialStatus,
        potentialUpdatedBy: customer.potentialUpdatedBy,
        potentialUpdatedAt: customer.potentialUpdatedAt,
      }
      const normalizedPhone = (phone: string) => phone.replace(/\D/g, '').replace(/^84/, '0')
      if (
        next.customers.some(
          (item) =>
            item.id !== id &&
            ((updated.email && item.email.toLowerCase() === updated.email.toLowerCase()) ||
              (updated.phone && normalizedPhone(item.phone) === normalizedPhone(updated.phone))),
        )
      )
        throw new Error('Khách hàng có email hoặc số điện thoại này đã tồn tại.')
      Object.assign(customer, updated)
      commit(next)
      return clone(customer)
    },
    async updateCustomerPotential(id, status) {
      if (!potentialStatuses.includes(status)) throw new Error('Trạng thái tiềm năng không hợp lệ.')
      const next = clone(getData())
      const customer = next.customers.find((item) => item.id === id)
      if (!customer) throw new Error('Không tìm thấy khách hàng.')
      customer.potentialStatus = status
      customer.potentialUpdatedBy = CURRENT_AGENT_ID
      customer.potentialUpdatedAt = now().toISOString()
      commit(next)
      const {
        firstInboundAt,
        tenure,
        daysSinceFirstInbound,
        potentialStatus,
        potentialUpdatedBy,
        potentialUpdatedAt,
      } = customer
      return clone({
        firstInboundAt,
        tenure,
        daysSinceFirstInbound,
        potentialStatus,
        potentialUpdatedBy,
        potentialUpdatedAt,
      })
    },
    async updateNewCustomerWindowDays(days) {
      if (
        !Number.isSafeInteger(days) ||
        days < MIN_NEW_CUSTOMER_WINDOW_DAYS ||
        days > MAX_NEW_CUSTOMER_WINDOW_DAYS
      )
        throw new Error('Ngưỡng khách mới phải từ 1 đến 365 ngày.')
      const next = clone(getData())
      next.newCustomerWindowDays = days
      refreshCustomerClassification(next, now().toISOString())
      assertInboxSnapshot(next)
      commit(next)
      return days
    },
    async sendMessage(id, input: SendMessageInput) {
      const next = clone(getData())
      const conversation = findConversation(next, id)
      if (!['outgoing', 'note'].includes(input.type)) throw new Error('Loại tin nhắn không hợp lệ.')
      if (conversation.status === 'closed' && input.type === 'outgoing')
        throw new Error('Hãy mở lại hội thoại trước khi gửi tin nhắn.')
      if (typeof input.text !== 'string') throw new Error('Nội dung tin nhắn không hợp lệ.')
      const text = input.text.trim()
      if (!text && !input.attachments?.length)
        throw new Error('Nhập nội dung hoặc đính kèm tệp trước khi gửi.')
      if (text.length > 10000)
        throw new Error('Nội dung tin nhắn không được vượt quá 10.000 ký tự.')
      validateAttachments(input.attachments)
      const sentAt = now().toISOString()
      const messageId = `message-${Date.parse(sentAt)}-${conversation.messages.length}-${++sequence}`
      conversation.messages.push({
        id: messageId,
        type: input.type,
        text,
        sentAt,
        delivery: 'sent',
        authorName: 'Linh Nguyen',
        ...(input.attachments?.length ? { attachments: clone(input.attachments) } : {}),
      })
      conversation.lastMessageAt = sentAt
      conversation.unread = 0
      if (input.type === 'outgoing' && conversation.status === 'resolved')
        conversation.status = 'open'
      commit(next)
      return clone(conversation)
    },
    async resetConversations() {
      const current = getData()
      const seed = createDemoData()
      const seedIds = new Set(seed.conversations.map((conversation) => conversation.id))
      const next = {
        ...clone(current),
        conversations: [
          ...seed.conversations,
          ...clone(current.conversations.filter((conversation) => !seedIds.has(conversation.id))),
        ],
      }
      refreshCustomerClassification(next, now().toISOString())
      assertInboxSnapshot(next)
      commit(next)
      return clone(next)
    },
    async reset() {
      const next = createDemoData()
      refreshCustomerClassification(next, now().toISOString())
      assertInboxSnapshot(next)
      commit(next)
      return clone(next)
    },
  }
}
