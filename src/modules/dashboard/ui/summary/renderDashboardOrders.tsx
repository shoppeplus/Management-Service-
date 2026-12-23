import { ArrowRight, ArrowUpRight, ShoppingBag } from 'lucide-react'
import { Link } from 'react-router-dom'
import { dateTime, money } from '../../../../lib/operationDomain'
import { operationLabel } from '../../../../lib/operationLabels'
import { StatusBadge } from '../../../../components/OperationsUI'
import { canAccessModule } from '../../../../lib/access'
import { NoData, Panel } from '../DashboardCharts'
import { DB, DB_PAYMENT_TONES } from '../classes'
import type { DashboardPageViewState } from './useDashboardPageModel'

export function renderDashboardOrders(model: DashboardPageViewState) {
  const { t, locale, access, overview, customers } = model
  return (
    <Panel
      title={t('Đơn hàng gần đây', 'Recent orders')}
      description={t(
        'Những đơn mới nhất trong kỳ đã chọn.',
        'The latest orders created in the selected period.',
      )}
      className="dashboard-orders"
      action={
        <Link className={DB.textLink} to="/orders">
          {t('Tất cả đơn', 'All orders')}
          <ArrowRight size={14} />
        </Link>
      }
    >
      {overview.orders.length ? (
        <div className={DB.tableScroll}>
          <table>
            <caption className="visually-hidden">
              {t('Đơn hàng gần đây trong kỳ', 'Recent orders in this period')}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t('Đơn hàng / Khách hàng', 'Order / Customer')}</th>
                <th scope="col">{t('Ngày tạo', 'Created')}</th>
                <th scope="col">{t('Trạng thái', 'Status')}</th>
                <th scope="col">{t('Thanh toán', 'Payment')}</th>
                <th scope="col">{t('Tổng tiền', 'Total')}</th>
              </tr>
            </thead>
            <tbody>
              {overview.orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link
                      className={DB.orderNumber}
                      to={`/orders?id=${encodeURIComponent(order.id)}`}
                    >
                      {order.number}
                      <ArrowUpRight size={12} />
                    </Link>
                    {canAccessModule('CRM', access) ? (
                      <Link
                        className={DB.orderCustomer}
                        to={`/customers?id=${encodeURIComponent(order.customerId)}`}
                      >
                        {customers.get(order.customerId)?.name || order.recipientName}
                      </Link>
                    ) : (
                      <span className={DB.orderCustomer}>
                        {customers.get(order.customerId)?.name || order.recipientName}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    <time dateTime={order.createdAt}>{dateTime(order.createdAt, locale)}</time>
                  </td>
                  <td>
                    <StatusBadge value={order.status} />
                  </td>
                  <td>
                    <span
                      className={`text-[11px] whitespace-nowrap ${DB_PAYMENT_TONES[order.paymentStatus] ?? 'text-[#716b80]'}`}
                    >
                      {operationLabel(order.paymentStatus, locale)}
                    </span>
                  </td>
                  <td className={DB.orderTotal}>{money(order.total, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <NoData icon={ShoppingBag}>
          {t('Chưa có đơn hàng trong kỳ này.', 'No orders created in this period.')}
        </NoData>
      )}
    </Panel>
  )
}
