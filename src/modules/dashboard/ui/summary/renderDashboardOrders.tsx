import { ArrowRight, ArrowUpRight, ShoppingBag } from 'lucide-react'
import { Link } from 'react-router-dom'
import { dateTime, money } from '../../../../lib/operationDomain'
import { operationLabel } from '../../../../lib/operationLabels'
import { StatusBadge } from '../../../../components/OperationsUI'
import { canAccessModule } from '../../../../lib/access'
import { NoData, Panel } from '../DashboardCharts'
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
        <Link className="dashboard-text-link" to="/orders">
          {t('Tất cả đơn', 'All orders')}
          <ArrowRight size={14} />
        </Link>
      }
    >
      {overview.orders.length ? (
        <div className="dashboard-table-scroll">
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
                      className="dashboard-order-number"
                      to={`/orders?id=${encodeURIComponent(order.id)}`}
                    >
                      {order.number}
                      <ArrowUpRight size={12} />
                    </Link>
                    {canAccessModule('CRM', access) ? (
                      <Link
                        className="dashboard-order-customer"
                        to={`/customers?id=${encodeURIComponent(order.customerId)}`}
                      >
                        {customers.get(order.customerId)?.name || order.recipientName}
                      </Link>
                    ) : (
                      <span className="dashboard-order-customer">
                        {customers.get(order.customerId)?.name || order.recipientName}
                      </span>
                    )}
                  </td>
                  <td className="dashboard-nowrap">
                    <time dateTime={order.createdAt}>{dateTime(order.createdAt, locale)}</time>
                  </td>
                  <td>
                    <StatusBadge value={order.status} />
                  </td>
                  <td>
                    <span className={`dashboard-payment is-${order.paymentStatus}`}>
                      {operationLabel(order.paymentStatus, locale)}
                    </span>
                  </td>
                  <td className="dashboard-order-total">{money(order.total, locale)}</td>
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
