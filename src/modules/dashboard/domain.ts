import { PRODUCT_CATEGORY_TREE } from '../../lib/productCategories'
import type { OperationsData } from '../operations/types'

export interface DashboardDataScope {
  isTenantWide: boolean
  categories: string[]
  userIds?: string[]
  conversationIds: string[]
  customerIds: string[]
}

const normalizeCategory = (category: string) =>
  category
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .trim()
    .toLocaleLowerCase()

function isCategoryAllowed(category: string | undefined, allowedCategories: Set<string>) {
  if (!category) return false
  const normalized = normalizeCategory(category)
  if (allowedCategories.has(normalized)) return true

  return PRODUCT_CATEGORY_TREE.some((parent) => {
    const parentNames = [parent.name, parent.englishName].map(normalizeCategory)
    if (!parentNames.some((name) => allowedCategories.has(name))) return false
    return parent.children.some((child) =>
      [child.name, child.englishName].some((name) => normalizeCategory(name) === normalized),
    )
  })
}

export function filterDashboardOperations(
  data: OperationsData,
  scope: DashboardDataScope,
): OperationsData {
  if (scope.isTenantWide) return data

  const allowedCategories = new Set(scope.categories.map(normalizeCategory))
  const products = data.products.filter((product) =>
    isCategoryAllowed(product.category, allowedCategories),
  )
  const productIds = new Set(products.map((product) => product.id))
  const accountUserIds = new Set(scope.userIds ?? [])
  const hasAccountScope = scope.userIds !== undefined
  const ownedCustomerIds = new Set(
    data.customerProfiles
      .filter((profile) => profile.ownerId && accountUserIds.has(profile.ownerId))
      .map((profile) => profile.customerId),
  )
  const orders = data.orders.filter(
    (order) =>
      order.items.length > 0 &&
      order.items.every((item) => productIds.has(item.productId)) &&
      (!hasAccountScope ||
        accountUserIds.has(order.createdBy ?? '') ||
        (order.conversationId !== undefined &&
          scope.conversationIds.includes(order.conversationId)) ||
        ownedCustomerIds.has(order.customerId)),
  )
  const orderIds = new Set(orders.map((order) => order.id))
  const conversationIds = new Set(scope.conversationIds)
  const customerIds = new Set([...scope.customerIds, ...ownedCustomerIds])
  const ticketIds = new Set<string>()
  const shipmentIds = new Set<string>()

  for (const order of orders) customerIds.add(order.customerId)
  for (const ticket of data.tickets) {
    if (
      (ticket.orderId !== null && orderIds.has(ticket.orderId)) ||
      (ticket.conversationId !== null && conversationIds.has(ticket.conversationId)) ||
      (ticket.assigneeId !== null && accountUserIds.has(ticket.assigneeId))
    ) {
      ticketIds.add(ticket.id)
      customerIds.add(ticket.customerId)
    }
  }
  for (const shipment of data.shipments) {
    if (orderIds.has(shipment.orderId)) shipmentIds.add(shipment.id)
  }

  return {
    ...data,
    products,
    orders,
    tickets: data.tickets.filter((ticket) => ticketIds.has(ticket.id)),
    shipments: data.shipments.filter((shipment) => shipmentIds.has(shipment.id)),
    customerProfiles: data.customerProfiles.filter((profile) =>
      customerIds.has(profile.customerId),
    ),
    auditEvents: data.auditEvents.filter((event) => {
      if (event.entity === 'order') return orderIds.has(event.entityId)
      if (event.entity === 'ticket') return ticketIds.has(event.entityId)
      if (event.entity === 'shipment') return shipmentIds.has(event.entityId)
      return customerIds.has(event.entityId)
    }),
  }
}
