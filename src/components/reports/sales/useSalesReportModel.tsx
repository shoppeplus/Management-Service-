import { useI18n } from '../../../i18n'
import { isInPeriod, isValidOrderValue } from '../reportUtils'
import type { AdminReportProps } from '../reportUtils'

export function useSalesReportModel({ inbox, data, overview, now }: AdminReportProps) {
  const { t, locale } = useI18n()
  const count = (value: number) => value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')
  const start = new Date(`${overview.period.start}T00:00:00`).getTime()
  const end = now.getTime()
  const orders = data.orders
    .filter((order) => isInPeriod(order.createdAt, start, end))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
  const validOrders = orders.filter((order) => isValidOrderValue(order.status))
  const validOrderValue = validOrders.reduce((total, order) => total + order.total, 0)
  const paidValue = validOrders
    .filter((order) => order.paymentStatus === 'paid')
    .reduce((total, order) => total + order.total, 0)
  const refundedValue = orders
    .filter((order) => order.paymentStatus === 'refunded')
    .reduce((total, order) => total + order.total, 0)
  const totalUnits = validOrders.reduce(
    (total, order) => total + order.items.reduce((lineTotal, item) => lineTotal + item.quantity, 0),
    0,
  )
  const previousStart = new Date(`${overview.period.previousStart}T00:00:00`).getTime()
  const previousEnd = new Date(`${overview.period.previousEnd}T23:59:59.999`).getTime()
  const previousUnits = data.orders
    .filter(
      (order) =>
        isInPeriod(order.createdAt, previousStart, previousEnd) && isValidOrderValue(order.status),
    )
    .reduce(
      (total, order) =>
        total + order.items.reduce((lineTotal, item) => lineTotal + item.quantity, 0),
      0,
    )
  const customers = new Map(inbox.customers.map((customer) => [customer.id, customer.name]))
  const shipments = new Map(data.shipments.map((shipment) => [shipment.orderId, shipment]))
  const statusCounts = new Map(
    overview.orderStatuses.map((status) => [status.status, status.count]),
  )
  const shipmentsInPeriod = data.shipments.filter((shipment) =>
    isInPeriod(shipment.createdAt, start, end),
  )
  const deliveredShipments = shipmentsInPeriod.filter((shipment) => shipment.status === 'delivered')
  const exceptions = data.shipments.filter((shipment) => shipment.status === 'exception')
  const paymentStatuses = ['paid', 'unpaid', 'refunded'] as const
  const paymentMethods = ['cod', 'bank_transfer'] as const
  const shipmentStatuses = [
    'ready',
    'in_transit',
    'delivered',
    'exception',
    'returned',
    'cancelled',
  ] as const
  const products = new Map<
    string,
    { id: string; sku: string; name: string; quantity: number; value: number; orders: Set<string> }
  >()
  for (const order of validOrders) {
    for (const item of order.items) {
      const product = products.get(item.productId) ?? {
        id: item.productId,
        sku: item.sku,
        name: item.name,
        quantity: 0,
        value: 0,
        orders: new Set<string>(),
      }
      product.quantity += item.quantity
      product.value += item.quantity * item.unitPrice
      product.orders.add(order.id)
      products.set(item.productId, product)
    }
  }
  const topProducts = [...products.values()].sort(
    (left, right) =>
      right.value - left.value ||
      right.quantity - left.quantity ||
      left.name.localeCompare(right.name),
  )
  const maxDailyValue = Math.max(1, ...overview.trend.map((day) => day.orderValue))
  const percentageChange = (current: number, previous: number) =>
    previous === 0 ? null : ((current - previous) / previous) * 100
  const changeLabel = (current: number, previous: number) => {
    const change = percentageChange(current, previous)
    return change === null
      ? t('Chưa có kỳ so sánh', 'No prior-period baseline')
      : `${change > 0 ? '+' : ''}${change.toFixed(1)}%`
  }
  return {
    data,
    overview,
    t,
    locale,
    count,
    orders,
    validOrders,
    validOrderValue,
    paidValue,
    refundedValue,
    totalUnits,
    previousUnits,
    customers,
    shipments,
    statusCounts,
    shipmentsInPeriod,
    deliveredShipments,
    exceptions,
    paymentStatuses,
    paymentMethods,
    shipmentStatuses,
    products,
    topProducts,
    maxDailyValue,
    changeLabel,
  }
}
export type SalesReportViewState = ReturnType<typeof useSalesReportModel>
