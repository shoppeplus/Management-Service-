import type { InboxData } from '../../types/inbox'
import type { OperationsData } from './types'
import { reject } from '../../lib/operationErrors'
import {
  MAX_NEW_CUSTOMER_WINDOW_DAYS,
  MIN_NEW_CUSTOMER_WINDOW_DAYS,
} from '../../lib/customerClassification'
import { isValidImageUrl, isValidRecipientPhone } from './productValidation'

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const str = (value: unknown, min = 0, max = 10000): value is string =>
  typeof value === 'string' && value.trim().length >= min && value.length <= max
const date = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value))
const money = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const oneOf = (value: unknown, values: string[]): value is string =>
  typeof value === 'string' && values.includes(value)
const list = (value: unknown): value is Record<string, unknown>[] =>
  Array.isArray(value) && value.every(isRecord)
const idsUnique = (values: Record<string, unknown>[]) =>
  new Set(values.map((value) => value.id)).size === values.length
const priorities = ['low', 'normal', 'high', 'urgent']
const orderStates = [
  'draft',
  'confirmed',
  'packing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
]
const shipmentStates = ['ready', 'in_transit', 'delivered', 'exception', 'returned', 'cancelled']
const ticketStates = ['open', 'in_progress', 'waiting', 'resolved', 'closed']
const sources = [
  'shopee',
  'lazada',
  'tiktok',
  'zalo',
  'whatsapp',
  'instagram',
  'messenger',
  'telegram',
  'livechat',
  'email',
  'referral',
  'manual',
]

export function assertOperationsData(
  value: unknown,
  inbox: InboxData,
  source: 'demo' | 'api' = 'demo',
): asserts value is OperationsData {
  const invalid: () => never = () =>
    source === 'api'
      ? reject(
          'Dữ liệu vận hành từ API không hợp lệ hoặc sai phiên bản. Hãy tải lại trang hoặc liên hệ quản trị viên.',
          'Operations API data is invalid or uses an unsupported version. Reload the page or contact your administrator.',
        )
      : reject(
          'Dữ liệu vận hành không hợp lệ hoặc sai phiên bản. Hãy khôi phục dữ liệu Demo.',
          'Operations data is invalid or uses an unsupported version. Restore Demo data.',
        )
  if (
    !isRecord(value) ||
    value.schemaVersion !== 1 ||
    !Number.isSafeInteger(value.newCustomerWindowDays) ||
    (value.newCustomerWindowDays as number) < MIN_NEW_CUSTOMER_WINDOW_DAYS ||
    (value.newCustomerWindowDays as number) > MAX_NEW_CUSTOMER_WINDOW_DAYS ||
    !list(value.customerProfiles) ||
    !list(value.products) ||
    !list(value.orders) ||
    !list(value.shipments) ||
    !list(value.tickets) ||
    !list(value.auditEvents)
  )
    invalid()
  const { products, orders, shipments, tickets, auditEvents, customerProfiles } = value
  const data = { products, orders, shipments, tickets, auditEvents, customerProfiles }
  const ticketCustomerIds = new Set(
    data.tickets
      .filter(
        (ticket) =>
          isRecord(ticket) && isRecord(ticket.customer) && ticket.customer.id === ticket.customerId,
      )
      .map((ticket) => ticket.customerId),
  )
  const customerIds = new Set([...inbox.customers.map((item) => item.id), ...ticketCustomerIds])
  const agentIds = new Set(inbox.agents.map((item) => item.id))
  const validAgent = (id: unknown) => id === null || (typeof id === 'string' && agentIds.has(id))
  if (
    !idsUnique(data.products) ||
    !idsUnique(data.orders) ||
    !idsUnique(data.shipments) ||
    !idsUnique(data.tickets) ||
    !idsUnique(data.auditEvents) ||
    new Set(data.customerProfiles.map((item) => item.customerId)).size !==
      data.customerProfiles.length
  )
    invalid()
  for (const profile of data.customerProfiles) {
    if (
      !str(profile.customerId, 1) ||
      !customerIds.has(profile.customerId) ||
      !(profile.firstInboundAt === null || date(profile.firstInboundAt)) ||
      !oneOf(profile.tenure, ['new', 'existing', 'unknown']) ||
      !(
        profile.daysSinceFirstInbound === null ||
        (Number.isSafeInteger(profile.daysSinceFirstInbound) &&
          (profile.daysSinceFirstInbound as number) >= 0)
      ) ||
      !oneOf(profile.potentialStatus, ['unrated', 'potential', 'non_potential']) ||
      !(profile.potentialUpdatedBy === null || str(profile.potentialUpdatedBy, 1)) ||
      !(profile.potentialUpdatedAt === null || date(profile.potentialUpdatedAt)) ||
      (profile.potentialUpdatedBy === null) !== (profile.potentialUpdatedAt === null) ||
      !oneOf(profile.status, ['lead', 'active', 'inactive']) ||
      !validAgent(profile.ownerId) ||
      !oneOf(profile.source, sources) ||
      !Array.isArray(profile.tags) ||
      profile.tags.length > 10 ||
      profile.tags.some((tag) => !str(tag, 1, 40)) ||
      new Set(profile.tags.map((tag) => tag.toLowerCase())).size !== profile.tags.length ||
      !date(profile.createdAt) ||
      !date(profile.updatedAt) ||
      !list(profile.notes) ||
      !idsUnique(profile.notes)
    )
      invalid()
    for (const note of profile.notes)
      if (
        !str(note.id, 1) ||
        !str(note.text, 1, 5000) ||
        !date(note.createdAt) ||
        !str(note.authorId, 1) ||
        !agentIds.has(note.authorId)
      )
        invalid()
  }
  for (const product of data.products)
    if (
      !str(product.id, 1) ||
      !str(product.sku, 1, 50) ||
      !str(product.name, 1, 200) ||
      !money(product.price) ||
      !money(product.stock) ||
      (product.active !== undefined && typeof product.active !== 'boolean') ||
      (product.imageUrl !== undefined && !isValidImageUrl(product.imageUrl)) ||
      (product.description !== undefined && !str(product.description, 0, 4000)) ||
      (product.unit !== undefined && !str(product.unit, 1, 200)) ||
      (product.category !== undefined && !str(product.category, 1, 200)) ||
      (product.subCategory !== undefined && !str(product.subCategory, 0, 200))
    )
      invalid()
  const productIds = new Set(data.products.map((product) => product.id))
  if (
    new Set(data.products.map((product) => product.sku)).size !== data.products.length ||
    new Set(data.orders.map((order) => order.number)).size !== data.orders.length ||
    new Set(data.shipments.map((shipment) => shipment.trackingNumber)).size !==
      data.shipments.length ||
    new Set(data.tickets.map((ticket) => ticket.number)).size !== data.tickets.length
  )
    invalid()
  for (const order of data.orders) {
    if (
      !str(order.id, 1) ||
      !str(order.number, 1, 50) ||
      !str(order.customerId, 1) ||
      !customerIds.has(order.customerId) ||
      (order.sourceShopId !== undefined && !str(order.sourceShopId, 1, 200)) ||
      !oneOf(order.status, orderStates) ||
      !oneOf(order.paymentStatus, ['unpaid', 'paid', 'refunded']) ||
      !oneOf(order.paymentMethod, ['cod', 'bank_transfer']) ||
      !list(order.items) ||
      order.items.length === 0 ||
      order.items.length > 50 ||
      !money(order.subtotal) ||
      !money(order.discount) ||
      order.discount > order.subtotal ||
      !money(order.shippingFee) ||
      !money(order.total) ||
      order.total !== order.subtotal - order.discount + order.shippingFee ||
      !str(order.recipientName, 2, 200) ||
      !str(order.recipientPhone, 3, 32) ||
      !isValidRecipientPhone(order.recipientPhone) ||
      !str(order.shippingAddress, 5, 500) ||
      !str(order.note, 0, 5000) ||
      !date(order.createdAt) ||
      !date(order.updatedAt)
    )
      invalid()
    if (order.conversationId !== undefined) {
      const conversation = inbox.conversations.find(
        (item) => item.id === order.conversationId && item.customerId === order.customerId,
      )
      if (
        !conversation ||
        (conversation.channel === 'tiktok' &&
          order.sourceShopId !== undefined &&
          conversation.shopId !== order.sourceShopId)
      )
        invalid()
    }
    if (order.clientRequestId !== undefined && !str(order.clientRequestId, 1, 100)) invalid()
    if (
      order.clientRequestHash !== undefined &&
      (!str(order.clientRequestHash) || !/^[a-f0-9]{64}$/.test(order.clientRequestHash))
    )
      invalid()
    if (order.paymentStatus === 'paid' && order.status === 'draft') invalid()
    let subtotal = 0
    for (const line of order.items) {
      if (
        !productIds.has(line.productId) ||
        !str(line.sku, 1, 50) ||
        !str(line.name, 1, 200) ||
        !money(line.quantity) ||
        line.quantity < 1 ||
        line.quantity > 999 ||
        !money(line.unitPrice)
      )
        invalid()
      subtotal += line.quantity * line.unitPrice
    }
    if (subtotal !== order.subtotal || !Number.isSafeInteger(order.subtotal)) invalid()
    if (order.paymentStatus === 'refunded' && !['cancelled', 'returned'].includes(order.status))
      invalid()
  }
  const nonCancelledOrders = new Set<string>()
  for (const shipment of data.shipments) {
    const order = data.orders.find((item) => item.id === shipment.orderId) ?? invalid()
    if (
      !order ||
      !str(shipment.id, 1) ||
      !str(shipment.orderId, 1) ||
      !money(order.total) ||
      !str(shipment.trackingNumber, 1, 80) ||
      !oneOf(shipment.carrierId, ['manual', 'demo-express', 'demo-economy']) ||
      !oneOf(shipment.status, shipmentStates) ||
      !money(shipment.shippingFee) ||
      shipment.shippingFee !== order.shippingFee ||
      !money(shipment.codAmount) ||
      shipment.codAmount > order.total ||
      !date(shipment.estimatedDeliveryAt) ||
      !date(shipment.createdAt) ||
      !date(shipment.updatedAt) ||
      !list(shipment.events) ||
      shipment.events.length === 0 ||
      !idsUnique(shipment.events)
    )
      invalid()
    for (const event of shipment.events)
      if (
        !str(event.id, 1) ||
        !oneOf(event.status, shipmentStates) ||
        !str(event.description, 1, 2000) ||
        !date(event.createdAt)
      )
        invalid()
    if (shipment.events.at(-1)?.status !== shipment.status) invalid()
    if (order.paymentMethod !== 'cod' && shipment.codAmount !== 0) invalid()
    if (
      order.paymentStatus === 'paid' &&
      ['ready', 'in_transit', 'exception'].includes(shipment.status) &&
      shipment.codAmount !== 0
    )
      invalid()
    if (shipment.status !== 'cancelled') {
      if (nonCancelledOrders.has(shipment.orderId)) invalid()
      nonCancelledOrders.add(shipment.orderId)
    }
    if (
      (shipment.status === 'ready' && order.status !== 'packing') ||
      (['in_transit', 'exception'].includes(shipment.status) && order.status !== 'shipped') ||
      // A completed delivery remains in history after a subsequent warehouse return.
      (shipment.status === 'delivered' &&
        order.status !== 'delivered' &&
        order.status !== 'returned') ||
      (shipment.status === 'returned' && order.status !== 'returned')
    )
      invalid()
  }
  for (const ticket of data.tickets) {
    const order =
      ticket.orderId === null ? null : data.orders.find((item) => item.id === ticket.orderId)
    const conversation =
      ticket.conversationId === null
        ? null
        : inbox.conversations.find((item) => item.id === ticket.conversationId)
    if (
      !str(ticket.id, 1) ||
      !str(ticket.number, 1, 50) ||
      !str(ticket.customerId, 1) ||
      !customerIds.has(ticket.customerId) ||
      (ticket.customer !== undefined &&
        (!isRecord(ticket.customer) ||
          ticket.customer.id !== ticket.customerId ||
          !str(ticket.customer.name, 1, 200) ||
          !str(ticket.customer.phone, 0, 24))) ||
      (ticket.orderId !== null && (!order || order.customerId !== ticket.customerId)) ||
      (ticket.conversationId !== null &&
        (!conversation || conversation.customerId !== ticket.customerId)) ||
      !str(ticket.subject, 3, 200) ||
      !str(ticket.description, 3, 5000) ||
      !oneOf(ticket.category, ['delivery', 'return', 'payment', 'product', 'other']) ||
      !oneOf(ticket.status, ticketStates) ||
      !oneOf(ticket.priority, priorities) ||
      !validAgent(ticket.assigneeId) ||
      !date(ticket.dueAt) ||
      !str(ticket.resolution, 0, 5000) ||
      !date(ticket.createdAt) ||
      !date(ticket.updatedAt) ||
      (ticket.resolvedAt !== null && !date(ticket.resolvedAt)) ||
      !list(ticket.comments) ||
      !idsUnique(ticket.comments)
    )
      invalid()
    const done = ['resolved', 'closed'].includes(ticket.status)
    if (
      (done && (!str(ticket.resolution, 3, 5000) || ticket.resolvedAt === null)) ||
      (!done && ticket.resolvedAt !== null)
    )
      invalid()
    for (const comment of ticket.comments)
      if (
        !str(comment.id, 1) ||
        !str(comment.text, 1, 5000) ||
        !date(comment.createdAt) ||
        !str(comment.authorId, 1) ||
        !agentIds.has(comment.authorId)
      )
        invalid()
  }
  for (const event of data.auditEvents) {
    if (
      !str(event.id, 1) ||
      !oneOf(event.entity, ['customer', 'order', 'shipment', 'ticket']) ||
      !str(event.entityId, 1) ||
      !str(event.action, 1, 100) ||
      !str(event.description, 1, 2000) ||
      !date(event.createdAt) ||
      !str(event.actorId, 1) ||
      !agentIds.has(event.actorId)
    )
      invalid()
  }
}

export function cleanText(value: unknown, min: number, max: number, field: string) {
  if (!str(value, min, max))
    reject(
      `${field} không hợp lệ (từ ${min} đến ${max} ký tự).`,
      `${field} is invalid (use ${min}–${max} characters).`,
    )
  return (value as string).trim()
}
export function nonNegativeInteger(value: unknown, field: string) {
  if (!money(value))
    reject(`${field} phải là số nguyên không âm.`, `${field} must be a non-negative integer.`)
  return value as number
}
export function assertKeys(value: unknown, keys: string[]) {
  if (!isRecord(value) || Object.keys(value).some((key) => !keys.includes(key)))
    reject('Yêu cầu chứa trường không được hỗ trợ.', 'The request contains unsupported fields.')
}
