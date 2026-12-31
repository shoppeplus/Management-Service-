import { CHANNELS } from '../lib/inbox'
import {
  classifyCustomerTenure,
  DEFAULT_NEW_CUSTOMER_WINDOW_DAYS,
  MAX_NEW_CUSTOMER_WINDOW_DAYS,
  MIN_NEW_CUSTOMER_WINDOW_DAYS,
} from '../lib/customerClassification'
import { assertConnections } from '../lib/connections'
import type {
  Attachment,
  Conversation,
  Customer,
  CustomerInput,
  CustomerPotentialStatus,
  InboxData,
} from '../types/inbox'

export const DEMO_STORAGE_KEY = 'smartsales.inbox.demo.v1'
export const clone = <T>(value: T): T => structuredClone(value)
export const statuses = ['open', 'pending', 'resolved', 'closed']
export const priorities = ['low', 'normal', 'high', 'urgent']
export const channels: string[] = CHANNELS.map((channel) => channel.id)
const attachmentTypes = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
]
export type DemoStorage = Pick<Storage, 'getItem' | 'setItem'>

export const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const textFields = (value: Record<string, unknown>, fields: string[]) =>
  fields.every((key) => typeof value[key] === 'string')
export const dateString = (value: unknown) =>
  typeof value === 'string' && Number.isFinite(Date.parse(value))
export const nullableId = (value: unknown) =>
  value === null || (typeof value === 'string' && value.length > 0)
const uniqueIds = (items: { id: string }[]) =>
  new Set(items.map((item) => item.id)).size === items.length
const safeLink = (value: string) => /^https?:\/\//i.test(value)
export const potentialStatuses: CustomerPotentialStatus[] = [
  'unrated',
  'potential',
  'non_potential',
]

export function refreshCustomerClassification(data: InboxData, nowIso: string) {
  for (const customer of data.customers) {
    const firstInboundAt = data.conversations
      .filter((conversation) => conversation.customerId === customer.id)
      .flatMap((conversation) => conversation.messages)
      .filter((message) => message.type === 'incoming')
      .map((message) => message.sentAt)
      .sort((a, b) => Date.parse(a) - Date.parse(b))[0]
    customer.firstInboundAt = firstInboundAt ?? null
    Object.assign(
      customer,
      classifyCustomerTenure(customer.firstInboundAt, nowIso, data.newCustomerWindowDays),
    )
  }
}

function isAttachment(value: unknown): value is Attachment {
  if (
    !record(value) ||
    !textFields(value, ['id', 'name', 'type']) ||
    !value.id ||
    !value.name ||
    typeof value.size !== 'number' ||
    !Number.isInteger(value.size) ||
    value.size < 0 ||
    value.size > 1024 * 1024
  )
    return false
  const seedImage = value.type === 'image/svg+xml' && value.url === '/demo-delivery.svg'
  if (!seedImage && !attachmentTypes.includes(value.type as string)) return false
  if (value.url === undefined) return true
  if (typeof value.url !== 'string') return false
  return (
    seedImage ||
    safeLink(value.url) ||
    new RegExp(`^data:${value.type};base64,[A-Za-z0-9+/]*={0,2}$`).test(value.url)
  )
}

export function isCustomer(value: unknown): value is Customer {
  return (
    record(value) &&
    textFields(value, [
      'id',
      'name',
      'phone',
      'email',
      'company',
      'membership',
      'location',
      'avatarColor',
    ]) &&
    Boolean(value.id) &&
    Boolean(value.name) &&
    (value.avatarUrl === undefined ||
      (typeof value.avatarUrl === 'string' &&
        value.avatarUrl.length <= 2000 &&
        /^https:\/\//i.test(value.avatarUrl))) &&
    ['Standard', 'Silver', 'Gold', 'Platinum'].includes(value.membership as string) &&
    (value.firstInboundAt === null || dateString(value.firstInboundAt)) &&
    ['new', 'existing', 'unknown'].includes(value.tenure as string) &&
    (value.daysSinceFirstInbound === null ||
      (typeof value.daysSinceFirstInbound === 'number' &&
        Number.isSafeInteger(value.daysSinceFirstInbound) &&
        value.daysSinceFirstInbound >= 0)) &&
    ['unrated', 'potential', 'non_potential'].includes(value.potentialStatus as string) &&
    nullableId(value.potentialUpdatedBy) &&
    (value.potentialUpdatedAt === null || dateString(value.potentialUpdatedAt))
  )
}

export function upgradeStoredClassification(value: unknown, nowIso: string): unknown {
  if (!record(value) || !Array.isArray(value.customers) || !Array.isArray(value.conversations))
    return value
  const newCustomerWindowDays =
    value.newCustomerWindowDays === undefined
      ? DEFAULT_NEW_CUSTOMER_WINDOW_DAYS
      : value.newCustomerWindowDays
  const conversations = value.conversations as unknown[]
  const customers = value.customers.map((item) => {
    if (!record(item)) return item
    const inboundTimes: string[] = []
    for (const conversation of conversations) {
      if (
        !record(conversation) ||
        conversation.customerId !== item.id ||
        !Array.isArray(conversation.messages)
      )
        continue
      for (const message of conversation.messages) {
        if (
          record(message) &&
          message.type === 'incoming' &&
          typeof message.sentAt === 'string' &&
          dateString(message.sentAt)
        )
          inboundTimes.push(message.sentAt)
      }
    }
    const earliestInboundAt = inboundTimes.sort((a, b) => Date.parse(a) - Date.parse(b))[0]
    const firstInboundAt =
      item.firstInboundAt === undefined ? (earliestInboundAt ?? null) : item.firstInboundAt
    const validFirstInboundAt =
      firstInboundAt === null || dateString(firstInboundAt) ? firstInboundAt : null
    const canClassify =
      Number.isSafeInteger(newCustomerWindowDays) &&
      (newCustomerWindowDays as number) >= MIN_NEW_CUSTOMER_WINDOW_DAYS &&
      (newCustomerWindowDays as number) <= MAX_NEW_CUSTOMER_WINDOW_DAYS
    const classification =
      (item.tenure === undefined || item.daysSinceFirstInbound === undefined) && canClassify
        ? classifyCustomerTenure(
            validFirstInboundAt as string | null,
            nowIso,
            newCustomerWindowDays as number,
          )
        : null
    return {
      ...item,
      firstInboundAt,
      ...(item.tenure === undefined ? { tenure: classification?.tenure } : {}),
      ...(item.daysSinceFirstInbound === undefined
        ? { daysSinceFirstInbound: classification?.daysSinceFirstInbound }
        : {}),
      potentialStatus: item.potentialStatus === undefined ? 'unrated' : item.potentialStatus,
      potentialUpdatedBy: item.potentialUpdatedBy === undefined ? null : item.potentialUpdatedBy,
      potentialUpdatedAt: item.potentialUpdatedAt === undefined ? null : item.potentialUpdatedAt,
    }
  })
  return { ...value, newCustomerWindowDays, customers }
}

export function validateCustomerInput(input: CustomerInput) {
  const clean = { ...input }
  if (
    Object.keys(clean).some(
      (key) => !['name', 'phone', 'email', 'company', 'membership', 'location'].includes(key),
    )
  )
    throw new Error('Trường thông tin khách hàng không được hỗ trợ.')
  for (const key of ['name', 'phone', 'email', 'company', 'location'] as const) {
    if (typeof clean[key] !== 'string' || clean[key].length > 200)
      throw new Error('Thông tin khách hàng không hợp lệ hoặc quá dài.')
    clean[key] = clean[key].trim()
  }
  if (clean.name.length < 2) throw new Error('Họ tên phải có ít nhất 2 ký tự.')
  if (clean.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email))
    throw new Error('Địa chỉ email không hợp lệ.')
  if (
    clean.phone &&
    (!/^\+?[\d\s().-]{8,24}$/.test(clean.phone) || clean.phone.replace(/\D/g, '').length < 8)
  )
    throw new Error('Số điện thoại không hợp lệ.')
  if (!['Standard', 'Silver', 'Gold', 'Platinum'].includes(clean.membership))
    throw new Error('Hạng thành viên không hợp lệ.')
  return clean
}

export function isConversation(value: unknown): value is Conversation {
  return (
    record(value) &&
    textFields(value, ['id', 'customerId', 'subject']) &&
    Boolean(value.id) &&
    Boolean(value.customerId) &&
    channels.includes(value.channel as string) &&
    statuses.includes(value.status as string) &&
    priorities.includes(value.priority as string) &&
    nullableId(value.assigneeId) &&
    nullableId(value.teamId) &&
    typeof value.unread === 'number' &&
    Number.isInteger(value.unread) &&
    value.unread >= 0 &&
    dateString(value.lastMessageAt) &&
    dateString(value.dueAt) &&
    (value.sourceUrl === null ||
      (typeof value.sourceUrl === 'string' && safeLink(value.sourceUrl))) &&
    (value.connectionId === undefined ||
      (typeof value.connectionId === 'string' && Boolean(value.connectionId))) &&
    (value.externalId === undefined ||
      (typeof value.externalId === 'string' && Boolean(value.externalId))) &&
    (value.shopId === undefined || (typeof value.shopId === 'string' && Boolean(value.shopId))) &&
    typeof value.mentioned === 'boolean' &&
    typeof value.bot === 'boolean' &&
    Array.isArray(value.tags) &&
    value.tags.length <= 10 &&
    value.tags.every(
      (tag) => typeof tag === 'string' && tag.trim().length > 0 && tag.length <= 40,
    ) &&
    Array.isArray(value.messages) &&
    value.messages.every(
      (message) =>
        record(message) &&
        textFields(message, ['id', 'text']) &&
        Boolean(message.id) &&
        ['incoming', 'outgoing', 'note'].includes(message.type as string) &&
        ['sent', 'delivered', 'read'].includes(message.delivery as string) &&
        (message.deliveryStatus === undefined ||
          ['pending', 'sent', 'failed'].includes(message.deliveryStatus as string)) &&
        dateString(message.sentAt) &&
        (message.origin === undefined || ['human', 'ai'].includes(message.origin as string)) &&
        (message.authorName === undefined || typeof message.authorName === 'string') &&
        (message.attachments === undefined ||
          (Array.isArray(message.attachments) &&
            message.attachments.length <= 4 &&
            message.attachments.every(isAttachment))),
    ) &&
    uniqueIds(value.messages)
  )
}

export function assertInboxSnapshot(
  value: unknown,
  source: 'demo' | 'api' = 'demo',
): asserts value is InboxData {
  const invalid = () =>
    new Error(
      source === 'demo'
        ? 'Dữ liệu Demo đã lưu không hợp lệ. Hãy đặt lại dữ liệu Demo để tiếp tục.'
        : 'API trả về dữ liệu Inbox không đúng cấu trúc. Vui lòng kiểm tra backend.',
    )
  if (
    !record(value) ||
    !Array.isArray(value.customers) ||
    !value.customers.every(isCustomer) ||
    !Number.isSafeInteger(value.newCustomerWindowDays) ||
    (value.newCustomerWindowDays as number) < MIN_NEW_CUSTOMER_WINDOW_DAYS ||
    (value.newCustomerWindowDays as number) > MAX_NEW_CUSTOMER_WINDOW_DAYS ||
    !uniqueIds(value.customers) ||
    !Array.isArray(value.agents) ||
    !value.agents.every(
      (agent) =>
        record(agent) &&
        textFields(agent, ['id', 'name', 'initials', 'color']) &&
        Boolean(agent.id),
    ) ||
    !uniqueIds(value.agents) ||
    !Array.isArray(value.teams) ||
    !value.teams.every(
      (team) => record(team) && textFields(team, ['id', 'name']) && Boolean(team.id),
    ) ||
    !uniqueIds(value.teams) ||
    !Array.isArray(value.conversations) ||
    !value.conversations.every(isConversation) ||
    !uniqueIds(value.conversations) ||
    (value.cursor !== undefined && typeof value.cursor !== 'string')
  )
    throw invalid()
  if (value.connections !== undefined) assertConnections(value.connections, source === 'demo')
  const { customers, agents, teams, conversations } = value
  if (
    conversations.some(
      (conversation) =>
        !customers.some((customer) => customer.id === conversation.customerId) ||
        (conversation.connectionId !== undefined &&
          Array.isArray(value.connections) &&
          !value.connections.some(
            (connection: { id: string }) => connection.id === conversation.connectionId,
          )) ||
        (conversation.assigneeId !== null &&
          !agents.some((agent) => agent.id === conversation.assigneeId)) ||
        (conversation.teamId !== null && !teams.some((team) => team.id === conversation.teamId)),
    )
  )
    throw invalid()
}

export function validateAttachments(attachments: Attachment[] = []) {
  if (!Array.isArray(attachments) || attachments.length > 4)
    throw new Error('Mỗi tin nhắn chỉ được đính kèm tối đa 4 tệp.')
  for (const attachment of attachments) {
    if (!isAttachment(attachment))
      throw new Error('Chọn ảnh PNG/JPEG/WebP/GIF, PDF hoặc TXT hợp lệ; mỗi tệp tối đa 1 MB.')
    if (attachment.url && safeLink(attachment.url)) {
      throw new Error('Demo chỉ lưu tệp được chọn tại trình duyệt, không tải tệp từ URL bên ngoài.')
    }
  }
}
