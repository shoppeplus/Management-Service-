import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  DollarSign,
  Headphones,
  MessageSquare,
  Package,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Users,
} from 'lucide-react'
import { CHANNELS } from '../../lib/inbox'
import { useI18n } from '../../i18n'
import { dateTime, money } from '../../lib/operationDomain'
import { operationLabel } from '../../lib/operationLabels'
import type { OrderStatus } from '../../modules/operations/types'
import { Metric, isInPeriod, isValidOrderValue } from './ReportMetric'
import type { AdminReportProps } from './ReportMetric'

const orderStatuses: OrderStatus[] = [
  'draft',
  'confirmed',
  'packing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
]
const isSameDay = (value: string, now: Date) => {
  const date = new Date(value)
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  )
}
const pct = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : '0%')
const maxOf = (values: number[]) => Math.max(1, ...values)

export function SalesReport({ inbox, data, overview, now }: AdminReportProps) {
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

  return (
    <>
      <section className="dashboard-metrics" aria-label={t('Báo cáo bán hàng', 'Sales report')}>
        <Metric
          title={t('Giá trị đơn hợp lệ', 'Eligible order value')}
          value={money(validOrderValue, locale)}
          detail={t(
            `${validOrders.length} đơn sau loại trừ hủy/hoàn`,
            `${validOrders.length} orders excluding cancellations/returns`,
          )}
          icon={ShoppingBag}
          tone="purple"
        />
        <Metric
          title={t('Đơn tạo trong kỳ', 'Orders created')}
          value={count(overview.summary.orderCount)}
          detail={t(
            `${count(overview.summary.orderCount)} đơn tạo · số lượng hàng chỉ tính đơn hợp lệ`,
            `${count(overview.summary.orderCount)} created · units count eligible orders only`,
          )}
          icon={Package}
          tone="blue"
        />
        <Metric
          title={t('Giá trị đơn trung bình', 'Average order value')}
          value={money(validOrders.length ? validOrderValue / validOrders.length : 0, locale)}
          detail={t('Trên đơn hợp lệ trong kỳ', 'Per eligible order in this period')}
          icon={DollarSign}
          tone="blue"
        />
        <Metric
          title={t('Giá trị được đánh dấu đã thanh toán', 'Order value marked paid')}
          value={money(paidValue, locale)}
          detail={t(
            'Theo trạng thái hiện tại; chưa đối soát ngân hàng',
            'Current status only; not bank-reconciled',
          )}
          icon={CheckCircle2}
          tone="green"
        />
        <Metric
          title={t('Giá trị đơn đã giao', 'Delivered order value')}
          value={money(overview.summary.deliveredValue, locale)}
          detail={t(
            `${deliveredShipments.length} vận đơn tạo trong kỳ`,
            `${deliveredShipments.length} shipments created in period`,
          )}
          icon={ShoppingBag}
          tone="green"
        />
        <Metric
          title={t('Đơn hủy / hoàn', 'Cancelled / returned orders')}
          value={count(
            orders.filter((order) => ['cancelled', 'returned'].includes(order.status)).length,
          )}
          detail={t(
            `${money(refundedValue, locale)} có trạng thái hoàn tiền`,
            `${money(refundedValue, locale)} marked refunded`,
          )}
          icon={AlertTriangle}
          tone="amber"
        />
        <Metric
          title={t('Vận đơn có sự cố', 'Shipment exceptions')}
          value={count(exceptions.length)}
          detail={t('Tồn tại trong trạng thái hiện tại', 'Current shipment snapshot')}
          icon={Truck}
          tone="amber"
        />
      </section>

      <section className="admin-report-panel admin-report-full">
        <header>
          <h2>{t('So sánh kỳ báo cáo', 'Period comparison')}</h2>
          <p>
            {t(
              'So sánh cùng số ngày liền trước; trạng thái đơn là trạng thái hiện tại của dữ liệu.',
              'Compared with the immediately preceding equal-length period; order statuses are current snapshot values.',
            )}
          </p>
        </header>
        <div className="admin-report-table-wrap">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Chỉ số', 'Metric')}</th>
                <th>{t('Kỳ này', 'This period')}</th>
                <th>{t('Kỳ trước', 'Previous period')}</th>
                <th>{t('Thay đổi', 'Change')}</th>
              </tr>
            </thead>
            <tbody>
              {[
                {
                  label: t('Đơn tạo', 'Orders created'),
                  current: overview.summary.orderCount,
                  previous: overview.previous.orderCount,
                  format: count,
                },
                {
                  label: t('Giá trị đơn hợp lệ', 'Eligible order value'),
                  current: overview.summary.orderValue,
                  previous: overview.previous.orderValue,
                  format: (value: number) => money(value, locale),
                },
                {
                  label: t('Giá trị đơn đã giao', 'Delivered order value'),
                  current: overview.summary.deliveredValue,
                  previous: overview.previous.deliveredValue,
                  format: (value: number) => money(value, locale),
                },
                {
                  label: t('Sản phẩm đã bán', 'Units sold'),
                  current: totalUnits,
                  previous: previousUnits,
                  format: count,
                },
              ].map(({ label, current, previous, format }) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{format(current)}</td>
                  <td>{format(previous)}</td>
                  <td>{changeLabel(current, previous)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="admin-report-panel admin-report-full">
        <header>
          <h2>{t('Xu hướng đơn hàng theo ngày', 'Daily order trend')}</h2>
          <p>
            {t(
              'Giá trị đơn hợp lệ và số đơn tạo trong từng ngày của kỳ đang chọn.',
              'Eligible order value and created orders for each day in the selected period.',
            )}
          </p>
        </header>
        <div className="admin-trend-scroll">
          <div className="admin-sales-trend">
            {overview.trend.map((day) => {
              const height = Math.max(3, (day.orderValue / maxDailyValue) * 100)
              return (
                <div
                  className="admin-sales-trend-day"
                  key={day.date}
                  title={`${day.date} · ${money(day.orderValue, locale)} · ${count(day.orderCount)} ${t('đơn', 'orders')}`}
                >
                  <span className="admin-sales-trend-value">
                    {day.orderValue ? count(day.orderCount) : ''}
                  </span>
                  <span className="admin-sales-trend-bar" style={{ height: `${height}%` }} />
                  <time>{day.date.slice(5)}</time>
                </div>
              )
            })}
          </div>
        </div>
        <div className="admin-report-table-wrap admin-table-scroll">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Ngày', 'Date')}</th>
                <th>{t('Số đơn', 'Orders')}</th>
                <th>{t('Giá trị đơn hợp lệ', 'Eligible order value')}</th>
                <th>{t('Tin nhắn đến', 'Incoming messages')}</th>
              </tr>
            </thead>
            <tbody>
              {overview.trend.map((day) => (
                <tr key={day.date}>
                  <th scope="row">{day.date}</th>
                  <td>{count(day.orderCount)}</td>
                  <td>{money(day.orderValue, locale)}</td>
                  <td>{count(day.incomingMessages)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        className="admin-report-panel admin-report-full"
        aria-label={t('Đơn hàng chi tiết', 'Order details')}
      >
        <header>
          <h2>{t('Danh sách đơn hàng', 'Orders')}</h2>
          <p>
            {t(
              'Theo ngày tạo và trạng thái hiện tại; số tiền là giá trị đơn, không phải tiền đã thu.',
              'By creation date and current status; amounts are order value, not cash collected.',
            )}
          </p>
        </header>
        <div className="admin-report-table-wrap admin-table-scroll">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Mã đơn', 'Order')}</th>
                <th>{t('Khách hàng', 'Customer')}</th>
                <th>{t('Ngày tạo', 'Created')}</th>
                <th>{t('Trạng thái', 'Status')}</th>
                <th>{t('Thanh toán', 'Payment')}</th>
                <th>{t('Vận chuyển', 'Shipping')}</th>
                <th>{t('Sản phẩm / SKU', 'Products / SKU')}</th>
                <th>{t('Tạm tính', 'Subtotal')}</th>
                <th>{t('Giảm giá', 'Discount')}</th>
                <th>{t('Phí giao hàng', 'Shipping fee')}</th>
                <th>{t('Tổng đơn', 'Order total')}</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const shipment = shipments.get(order.id)
                return (
                  <tr key={order.id}>
                    <th scope="row">{order.number}</th>
                    <td>{customers.get(order.customerId) ?? order.recipientName}</td>
                    <td>{dateTime(order.createdAt, locale)}</td>
                    <td>{operationLabel(order.status, locale)}</td>
                    <td>{operationLabel(order.paymentStatus, locale)}</td>
                    <td>
                      {shipment
                        ? operationLabel(shipment.status, locale)
                        : t('Chưa tạo', 'Not created')}
                    </td>
                    <td>
                      {order.items.map((item) => (
                        <span
                          className="admin-report-line-item"
                          key={`${order.id}-${item.productId}`}
                        >
                          {item.name} × {count(item.quantity)} <small>{item.sku}</small>
                        </span>
                      ))}
                    </td>
                    <td>{money(order.subtotal, locale)}</td>
                    <td>{money(order.discount, locale)}</td>
                    <td>{money(order.shippingFee, locale)}</td>
                    <td>{money(order.total, locale)}</td>
                  </tr>
                )
              })}
              {!orders.length && (
                <tr>
                  <td colSpan={11}>
                    {t('Không có đơn hàng trong kỳ.', 'No orders in this period.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="admin-report-grid">
        <section className="admin-report-panel">
          <header>
            <h2>{t('Đơn theo trạng thái', 'Orders by status')}</h2>
            <p>{t('Số liệu trong khoảng thời gian đang chọn', 'Selected reporting period')}</p>
          </header>
          <div className="admin-report-table-wrap">
            <table className="admin-report-table">
              <thead>
                <tr>
                  <th>{t('Trạng thái', 'Status')}</th>
                  <th>{t('Số đơn', 'Orders')}</th>
                  <th>{t('Tỷ trọng', 'Share')}</th>
                </tr>
              </thead>
              <tbody>
                {orderStatuses.map((status) => {
                  const value = statusCounts.get(status) ?? 0
                  const percent = overview.summary.orderCount
                    ? Math.round((value / overview.summary.orderCount) * 100)
                    : 0
                  return (
                    <tr key={status}>
                      <th scope="row">{operationLabel(status, locale)}</th>
                      <td>{count(value)}</td>
                      <td>{percent}%</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="admin-report-panel">
          <header>
            <h2>{t('Thanh toán theo trạng thái', 'Payment status')}</h2>
            <p>
              {t(
                'Số đơn và tổng giá trị đơn theo trạng thái hiện tại',
                'Order count and value by current payment status',
              )}
            </p>
          </header>
          <div className="admin-report-table-wrap">
            <table className="admin-report-table">
              <thead>
                <tr>
                  <th>{t('Trạng thái', 'Status')}</th>
                  <th>{t('Số đơn', 'Orders')}</th>
                  <th>{t('Giá trị đơn', 'Order value')}</th>
                </tr>
              </thead>
              <tbody>
                {paymentStatuses.map((status) => {
                  const matching = orders.filter((order) => order.paymentStatus === status)
                  return (
                    <tr key={status}>
                      <th scope="row">{operationLabel(status, locale)}</th>
                      <td>{count(matching.length)}</td>
                      <td>
                        {money(
                          matching.reduce((total, order) => total + order.total, 0),
                          locale,
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="admin-report-panel">
          <header>
            <h2>{t('Phương thức thanh toán', 'Payment methods')}</h2>
            <p>
              {t(
                'Phân loại theo phương thức ghi nhận trên đơn',
                'By payment method recorded on each order',
              )}
            </p>
          </header>
          <div className="admin-report-table-wrap">
            <table className="admin-report-table">
              <thead>
                <tr>
                  <th>{t('Phương thức', 'Method')}</th>
                  <th>{t('Số đơn', 'Orders')}</th>
                  <th>{t('Giá trị đơn', 'Order value')}</th>
                </tr>
              </thead>
              <tbody>
                {paymentMethods.map((method) => {
                  const matching = orders.filter((order) => order.paymentMethod === method)
                  return (
                    <tr key={method}>
                      <th scope="row">{operationLabel(method, locale)}</th>
                      <td>{count(matching.length)}</td>
                      <td>
                        {money(
                          matching.reduce((total, order) => total + order.total, 0),
                          locale,
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="admin-report-panel">
          <header>
            <h2>{t('Vận đơn theo trạng thái', 'Shipments by status')}</h2>
            <p>
              {t(
                'Vận đơn tạo trong kỳ, phân theo trạng thái hiện tại',
                'Shipments created in period, grouped by current status',
              )}
            </p>
          </header>
          <div className="admin-report-table-wrap">
            <table className="admin-report-table">
              <thead>
                <tr>
                  <th>{t('Trạng thái', 'Status')}</th>
                  <th>{t('Vận đơn', 'Shipments')}</th>
                  <th>{t('COD ghi nhận', 'Recorded COD')}</th>
                </tr>
              </thead>
              <tbody>
                {shipmentStatuses.map((status) => {
                  const matching = shipmentsInPeriod.filter(
                    (shipment) => shipment.status === status,
                  )
                  return (
                    <tr key={status}>
                      <th scope="row">{operationLabel(status, locale)}</th>
                      <td>{count(matching.length)}</td>
                      <td>
                        {money(
                          matching.reduce((total, shipment) => total + shipment.codAmount, 0),
                          locale,
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="admin-report-panel">
          <header>
            <h2>{t('Sản phẩm bán chạy', 'Top products')}</h2>
            <p>
              {t('Tổng hợp từ các đơn hợp lệ trong kỳ', 'Based on eligible orders in this period')}
            </p>
          </header>
          <div className="admin-report-table-wrap">
            <table className="admin-report-table">
              <thead>
                <tr>
                  <th>{t('Sản phẩm', 'Product')}</th>
                  <th>{t('Số lượng', 'Quantity')}</th>
                  <th>{t('Giá trị', 'Value')}</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((product) => (
                  <tr key={product.id}>
                    <th scope="row">
                      {product.name}{' '}
                      <small>
                        {product.sku} · {count(product.orders.size)} {t('đơn', 'orders')}
                      </small>
                    </th>
                    <td>{count(product.quantity)}</td>
                    <td>{money(product.value, locale)}</td>
                  </tr>
                ))}
                {!topProducts.length && (
                  <tr>
                    <td colSpan={3}>{t('Chưa có dữ liệu sản phẩm.', 'No product data yet.')}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <p className="admin-readonly-note">
        <ShoppingBag size={14} />
        {t(
          'Báo cáo chỉ đọc. Kỳ lọc theo ngày tạo đơn/vận đơn; trạng thái là trạng thái hiện tại. Giá trị không phải doanh thu thuần, chưa trừ chi phí và chưa đối soát tiền thực nhận.',
          'Read-only report. Period filters by order/shipment creation date; statuses are current. Values are not net revenue, do not deduct costs and are not reconciled to received funds.',
        )}
      </p>
    </>
  )
}
