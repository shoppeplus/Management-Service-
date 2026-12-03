import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  CircleAlert,
  Clock3,
  Headphones,
  ListChecks,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Truck,
  Wallet,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import EmployeeOverviewPanel from '../../components/EmployeeOverviewPanel'
import { useI18n } from '../../i18n'
import { APP_MODE } from '../../services/inboxService'
import { useOperations } from '../../lib/operationsContext'
import { dateTime, money } from '../../lib/operationDomain'
import { operationLabel } from '../../lib/operationLabels'
import { operationsErrorMessage } from '../operations/service'
import { StatusBadge } from '../../components/OperationsUI'
import { canAccessModule, useAppAccess } from '../../lib/access'
import { buildDashboard } from '../../lib/dashboardMetrics'
import type { DashboardPeriod } from '../../lib/dashboardMetrics'
import {
  PRODUCT_CATEGORY_TREE,
  formatVndInteger,
  productCategoryTreeFromProducts,
} from '../../lib/productCategories'
import {
  filterScopedCategoryTree,
  isConversationInCategoryScope,
  useUserCategoryScope,
} from '../../lib/useUserCategoryScope'
import { filterDashboardOperations } from './domain'
import './dashboard.css'

import { Comparison, NoData, Panel, TrendChart } from './ui/DashboardCharts'

export default function DashboardPage() {
  const { inbox, data, refresh, notify, busy } = useOperations()
  const { t, locale } = useI18n()
  const access = useAppAccess()
  const categoryScope = useUserCategoryScope()
  const categoryTree = useMemo(
    () =>
      APP_MODE === 'live' ? productCategoryTreeFromProducts(data.products) : PRODUCT_CATEGORY_TREE,
    [data.products],
  )
  const visibleCategoryTree = useMemo(
    () => filterScopedCategoryTree(categoryTree, categoryScope),
    [categoryScope, categoryTree],
  )
  const scopedInbox = useMemo(() => {
    if (categoryScope.isTenantWide) return inbox
    return {
      ...inbox,
      conversations: inbox.conversations.filter((conv) =>
        isConversationInCategoryScope(conv, categoryScope, categoryTree),
      ),
    }
  }, [categoryScope, categoryTree, inbox])
  const scopedData = useMemo(
    () =>
      filterDashboardOperations(data, {
        isTenantWide: categoryScope.isTenantWide,
        categories: categoryScope.categories,
        userIds: categoryScope.userIds,
        conversationIds: scopedInbox.conversations.map((conversation) => conversation.id),
        customerIds: [
          ...new Set(scopedInbox.conversations.map((conversation) => conversation.customerId)),
        ],
      }),
    [categoryScope, data, scopedInbox],
  )
  const categorySummaries = useMemo(() => {
    const summaryTree =
      APP_MODE === 'live'
        ? productCategoryTreeFromProducts(scopedData.products)
        : visibleCategoryTree
    return summaryTree.map((category) => ({
      id: category.id,
      name: category.name,
      englishName: category.englishName,
      subcategories: category.children.map((child) => ({
        name: child.name,
        englishName: child.englishName,
      })),
      products: category.products.map((product) => ({
        id: product.id,
        name: product.name,
        sku: product.sku,
        price: product.priceVnd,
      })),
    }))
  }, [scopedData.products, visibleCategoryTree])
  const [days, setDays] = useState<DashboardPeriod>(30)
  const [now, setNow] = useState(() => new Date())
  const [updatedAt, setUpdatedAt] = useState(() => new Date())
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')
  const refreshLock = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => {
      mounted.current = false
      clearInterval(timer)
    }
  }, [])
  const overview = useMemo(
    () => buildDashboard(scopedInbox, scopedData, days, now),
    [scopedInbox, scopedData, days, now],
  )
  const count = (value: number) => value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')
  const displayDate = (value: string) =>
    new Date(`${value}T12:00:00`).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  const customers = new Map(inbox.customers.map((customer) => [customer.id, customer]))
  const reload = async () => {
    if (refreshLock.current || busy) return
    refreshLock.current = true
    setRefreshing(true)
    setRefreshError('')
    try {
      await refresh()
      if (mounted.current) {
        const current = new Date()
        setNow(current)
        setUpdatedAt(current)
        notify(t('Đã cập nhật số liệu tổng quan.', 'Overview updated.'))
      }
    } catch (cause) {
      if (mounted.current) {
        const message = operationsErrorMessage(cause, locale)
        setRefreshError(message)
        notify(message, 'error')
      }
    } finally {
      refreshLock.current = false
      if (mounted.current) setRefreshing(false)
    }
  }
  const metrics = [
    {
      key: 'orderValue' as const,
      title: t('Giá trị đơn hợp lệ', 'Eligible order value'),
      hint: t('Không gồm đơn hủy hoặc hoàn', 'Excludes cancelled / returned'),
      icon: Wallet,
      tone: 'purple',
      formatter: (value: number) => money(value, locale),
    },
    {
      key: 'orderCount' as const,
      title: t('Đơn hàng được tạo', 'Orders created'),
      hint: t('Tất cả trạng thái trong kỳ', 'All statuses in the period'),
      icon: ShoppingBag,
      tone: 'blue',
      formatter: count,
    },
  ]
  const workload = [
    {
      label: t('Đơn cần xử lý', 'Orders to process'),
      value: overview.workload.ordersToProcess,
      detail: t('Nháp, xác nhận và đóng gói', 'Draft, confirmed and packing'),
      icon: ShoppingBag,
      href: '/orders',
      module: 'Orders',
      tone: 'blue',
    },
    {
      label: t('Yêu cầu chăm sóc', 'Open support requests'),
      value: overview.workload.openTickets,
      detail: t(
        `${overview.workload.overdueTickets} yêu cầu quá hạn`,
        `${overview.workload.overdueTickets} overdue requests`,
      ),
      icon: Headphones,
      href: '/care',
      module: 'Customer Care',
      tone: 'amber',
    },
    {
      label: t('Vận chuyển gặp sự cố', 'Delivery exceptions'),
      value: overview.workload.shipmentExceptions,
      detail: t('Cần kiểm tra và liên hệ khách', 'Review and contact the customer'),
      icon: Truck,
      href: '/logistics',
      module: 'Logistics',
      tone: 'red',
    },
  ]
  const visibleWorkload = workload.filter(({ module }) => canAccessModule(module, access))
  const visibleAttention = overview.attention.filter(
    (item) =>
      item.kind !== 'conversation' &&
      canAccessModule(item.kind === 'ticket' ? 'Customer Care' : 'Logistics', access),
  )
  const attentionLabels = {
    overdue: t('Quá hạn', 'Overdue'),
    urgent: t('Khẩn cấp', 'Urgent'),
    unread: t('Chưa đọc', 'Unread'),
    exception: t('Sự cố giao hàng', 'Delivery exception'),
  }
  const orderStatusTotal = overview.orderStatuses.reduce((sum, item) => sum + item.count, 0)
  const maximumQuantity = Math.max(1, ...overview.topProducts.map((product) => product.quantity))

  return (
    <main className="dashboard-page" aria-label={t('Tổng quan kinh doanh', 'Business overview')}>
      <header className="dashboard-heading">
        <div>
          <span className="dashboard-eyebrow">
            <span />
            {t('KHÔNG GIAN KINH DOANH', 'BUSINESS WORKSPACE')}
          </span>
          <h1>
            {t('Tổng quan', 'Overview')}
            <span className="dashboard-heading-dot">.</span>
          </h1>
          <p>
            {t(
              'Một góc nhìn rõ ràng để bắt đầu ngày làm việc.',
              'A clear view of your business, ready for the day ahead.',
            )}
          </p>
        </div>
        <div className="dashboard-heading-actions">
          <button
            type="button"
            className="dashboard-refresh"
            disabled={refreshing || busy}
            onClick={() => void reload()}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
            {refreshing ? t('Đang cập nhật', 'Refreshing') : t('Làm mới', 'Refresh')}
          </button>
          {canAccessModule('Orders', access) && (
            <Link to="/orders?create=1" className="button button-primary">
              <Plus size={16} />
              {t('Tạo đơn hàng', 'Create order')}
            </Link>
          )}
        </div>
      </header>
      {categoryScope.error && (
        <div className="dashboard-refresh-error" role="alert">
          {t(
            'Không thể tải phạm vi tài khoản. Hãy tải lại trang để thử lại.',
            'Unable to load account scope. Reload the page to try again.',
          )}
        </div>
      )}
      <div className="dashboard-filter-bar">
        <div
          className="dashboard-period-filter"
          role="group"
          aria-label={t('Khoảng thời gian tổng quan', 'Overview period')}
        >
          {([7, 30, 90] as const).map((period) => (
            <button
              type="button"
              key={period}
              aria-pressed={period === days}
              onClick={() => setDays(period)}
            >
              {period} {t('ngày', 'days')}
            </button>
          ))}
        </div>
        <span className="dashboard-date-range">
          <CalendarDays size={14} />
          {displayDate(overview.period.start)}
          <span>–</span>
          {displayDate(overview.period.end)}
        </span>
        <span className="dashboard-updated">
          {t('Cập nhật', 'Updated')}{' '}
          <time dateTime={updatedAt.toISOString()}>
            {updatedAt.toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </time>
        </span>
      </div>
      {refreshError && (
        <div className="dashboard-refresh-error" role="alert">
          <CircleAlert size={18} />
          <div>
            <strong>{t('Chưa cập nhật được số liệu', 'Unable to refresh data')}</strong>
            <p>
              {refreshError}{' '}
              {t(
                'Đang hiển thị dữ liệu của lần tải thành công gần nhất.',
                'Showing the last successfully loaded data.',
              )}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label={t('Đóng lỗi cập nhật', 'Dismiss refresh error')}
            onClick={() => setRefreshError('')}
          >
            <X size={16} />
          </button>
        </div>
      )}
      <section className="dashboard-metrics" aria-label={t('Chỉ số trong kỳ', 'Period metrics')}>
        {metrics.map(({ key, title, hint, icon: Icon, tone, formatter }) => (
          <article className="dashboard-metric" key={key}>
            <div className="dashboard-metric-heading">
              <span>{title}</span>
              <span className={`dashboard-icon dashboard-tone-${tone}`}>
                <Icon size={18} />
              </span>
            </div>
            <strong className="dashboard-metric-value">{formatter(overview.summary[key])}</strong>
            <p>{hint}</p>
            <Comparison
              current={overview.summary[key]}
              previous={overview.previous[key]}
              formatter={formatter}
            />
          </article>
        ))}
      </section>
      {access.role === 'manager' && <EmployeeOverviewPanel compact />}
      <div className="dashboard-period-footnote">
        <span>
          {t('So sánh', 'Comparing with')} {displayDate(overview.period.previousStart)} –{' '}
          {displayDate(overview.period.previousEnd)}
        </span>
        <span>
          <CheckCheck size={14} />
          {t('Giá trị đã giao của đơn tạo trong kỳ', 'Delivered value of orders created in period')}
          : <strong>{money(overview.summary.deliveredValue, locale)}</strong>
        </span>
      </div>
      <section className="dashboard-work-section" aria-labelledby="dashboard-current-work">
        <header>
          <h2 id="dashboard-current-work">
            <ListChecks size={16} />
            {t('Cần xử lý hiện tại', 'Current workload')}
          </h2>
          <span>
            {t(
              'Toàn bộ dữ liệu · không theo bộ lọc ngày',
              'All records · independent of date filter',
            )}
          </span>
        </header>
        <div className="dashboard-work-grid">
          {visibleWorkload.map(({ label: title, value, detail, icon: Icon, href, tone }) => (
            <Link to={href} key={href} className="dashboard-work-item">
              <span className={`dashboard-icon dashboard-tone-${tone}`}>
                <Icon size={18} />
              </span>
              <div>
                <span>{title}</span>
                <strong>{count(value)}</strong>
                <small>{detail}</small>
              </div>
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </div>
      </section>
      <div className="dashboard-main-grid">
        <TrendChart trend={overview.trend} days={days} />
        <Panel
          title={t('Ưu tiên hôm nay', 'Needs your attention')}
          description={t(
            'Quá hạn, khẩn cấp và phản hồi đang chờ.',
            'Overdue work, urgent issues and unread messages.',
          )}
          className="dashboard-attention"
          action={
            <span className="dashboard-section-icon">
              <Sparkles size={17} />
            </span>
          }
        >
          {visibleAttention.length ? (
            <ul className="dashboard-attention-list">
              {visibleAttention.map((item) => {
                const Icon = item.kind === 'ticket' ? Headphones : Truck
                return (
                  <li key={`${item.kind}:${item.id}`}>
                    <Link to={item.href}>
                      <span className={`dashboard-attention-icon is-${item.reason}`}>
                        <Icon size={16} />
                      </span>
                      <span className="dashboard-attention-copy">
                        <span>
                          <strong>{item.customerName || item.title}</strong>
                          <span className={`dashboard-reason is-${item.reason}`}>
                            {attentionLabels[item.reason]}
                          </span>
                        </span>
                        <small>{item.title}</small>
                      </span>
                      <ChevronRight size={15} />
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <NoData icon={CheckCheck}>
              {t(
                'Mọi việc đã gọn gàng. Chưa có mục cần ưu tiên.',
                'All caught up. No priority items right now.',
              )}
            </NoData>
          )}
          <footer className="dashboard-attention-footer">
            <Clock3 size={14} />
            {overview.workload.overdueTickets}{' '}
            {t('yêu cầu chăm sóc quá hạn', 'overdue care requests')}
          </footer>
        </Panel>
      </div>
      {canAccessModule('Orders', access) && (
        <div className="dashboard-orders-grid">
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
                          <time dateTime={order.createdAt}>
                            {dateTime(order.createdAt, locale)}
                          </time>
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
          <Panel
            title={t('Trạng thái đơn hàng', 'Order breakdown')}
            description={t('Các đơn được tạo trong kỳ.', 'Orders created in the selected period.')}
            className="dashboard-order-status"
          >
            {orderStatusTotal ? (
              <>
                <div className="dashboard-status-total">
                  <strong>{count(orderStatusTotal)}</strong>
                  <span>{t('đơn hàng', 'orders')}</span>
                </div>
                <div className="dashboard-status-stack" aria-hidden="true">
                  {overview.orderStatuses
                    .filter((item) => item.count)
                    .map((item) => (
                      <span
                        key={item.status}
                        className={`dashboard-status-color status-${item.status}`}
                        style={{ flexGrow: item.count }}
                      />
                    ))}
                </div>
                <ul className="dashboard-status-list">
                  {overview.orderStatuses
                    .filter((item) => item.count)
                    .map((item) => (
                      <li key={item.status}>
                        <span>
                          <i className={`dashboard-status-color status-${item.status}`} />
                          {operationLabel(item.status, locale)}
                        </span>
                        <strong>{count(item.count)}</strong>
                      </li>
                    ))}
                </ul>
              </>
            ) : (
              <NoData icon={ShoppingBag}>
                {t('Chưa có trạng thái đơn để tổng hợp.', 'No orders to break down yet.')}
              </NoData>
            )}
          </Panel>
        </div>
      )}
      <Panel
        title={t(
          'Cây danh mục mặt hàng & Sản phẩm kinh doanh (Ver 1.0)',
          'Product category tree & items (Ver 1.0)',
        )}
        description={t(
          'Toàn bộ danh mục mặt hàng đang kinh doanh kèm các sản phẩm con đã phân loại.',
          'All active product categories with their classified sub-items.',
        )}
        className="dashboard-category-tree"
      >
        <div className="dashboard-stock-grid">
          {categorySummaries.map((cat) => {
            return (
              <article key={cat.id}>
                <span className="dashboard-stock-indicator">
                  <Package size={18} />
                </span>
                <div>
                  <strong>{locale === 'vi' ? cat.name : cat.englishName}</strong>
                  <small>
                    {cat.subcategories
                      .map((subcategory) =>
                        locale === 'vi' ? subcategory.name : subcategory.englishName,
                      )
                      .join(' · ')}
                  </small>
                  <small style={{ display: 'block', marginTop: 4 }}>
                    {cat.products
                      .map((product) => `${product.name} (${formatVndInteger(product.price)})`)
                      .join(', ')}
                  </small>
                </div>
                <span className="dashboard-stock-value">
                  {cat.products.length} {t('sản phẩm', 'products')}
                </span>
              </article>
            )
          })}
          {!categoryScope.isTenantWide && categorySummaries.length === 0 && (
            <p className="dashboard-panel-note">
              {t(
                'Tài khoản này chưa được Admin (F0) phân công ngành hàng nào.',
                'No product categories have been assigned to this account by Admin (F0).',
              )}
            </p>
          )}
        </div>
      </Panel>
      <div className="dashboard-bottom-grid">
        {canAccessModule('Products', access) && (
          <Panel
            title={t('Sản phẩm được đặt nhiều', 'Most ordered products')}
            description={t(
              'Theo số lượng trong đơn hợp lệ; giá trị trước giảm giá và phí giao.',
              'By quantity in eligible orders; value before discounts and shipping.',
            )}
            className="dashboard-top-products"
          >
            {overview.topProducts.length ? (
              <ol className="dashboard-product-list">
                {overview.topProducts.map((product, index) => (
                  <li key={product.productId}>
                    <span className="dashboard-product-rank">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div>
                      <strong>{product.name}</strong>
                      <small>{product.sku}</small>
                      <div className="dashboard-progress" aria-hidden="true">
                        <span style={{ width: `${(product.quantity / maximumQuantity) * 100}%` }} />
                      </div>
                      <span className="dashboard-product-amount">
                        <b>
                          {product.quantity} {t('sản phẩm', 'units')}
                        </b>
                        <span>{money(product.value, locale)}</span>
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <NoData icon={Package}>
                {t(
                  'Chưa có sản phẩm trong đơn hợp lệ của kỳ này.',
                  'No products in eligible orders this period.',
                )}
              </NoData>
            )}
          </Panel>
        )}
      </div>
      {canAccessModule('Inventory', access) && (
        <Panel
          title={t('Lưu ý tồn kho', 'Stock watch')}
          description={t(
            'Sản phẩm còn tối đa 10 đơn vị ở thời điểm hiện tại.',
            'Products with 10 or fewer units currently in stock.',
          )}
          className="dashboard-stock"
          action={
            <span
              className={`dashboard-stock-count ${overview.workload.lowStockProducts.length ? 'has-items' : ''}`}
            >
              <Package size={15} />
              {overview.workload.lowStockProducts.length} {t('sản phẩm', 'products')}
            </span>
          }
        >
          {overview.workload.lowStockProducts.length ? (
            <>
              <div className="dashboard-stock-grid">
                {overview.workload.lowStockProducts.slice(0, 6).map((product) => (
                  <article key={product.id}>
                    <span
                      className={`dashboard-stock-indicator ${product.stock === 0 ? 'is-empty' : ''}`}
                    >
                      <Package size={18} />
                    </span>
                    <div>
                      <strong>{product.name}</strong>
                      <small>{product.sku}</small>
                    </div>
                    <span
                      className={`dashboard-stock-value ${product.stock === 0 ? 'is-empty' : ''}`}
                    >
                      {product.stock === 0
                        ? t('Hết hàng', 'Out of stock')
                        : `${product.stock} ${product.unit || t('đơn vị', 'units')}`}
                    </span>
                  </article>
                ))}
              </div>
              {overview.workload.lowStockProducts.length > 6 && (
                <p className="dashboard-panel-note">
                  {t(
                    `Và ${overview.workload.lowStockProducts.length - 6} sản phẩm khác cần kiểm tra tồn kho.`,
                    `And ${overview.workload.lowStockProducts.length - 6} more products need a stock check.`,
                  )}
                </p>
              )}
            </>
          ) : (
            <div className="dashboard-stock-clear">
              <CheckCheck size={19} />
              <span>
                {t(
                  'Tồn kho đang ổn định. Chưa có sản phẩm ở mức cảnh báo.',
                  'Stock looks healthy. No products are below the alert threshold.',
                )}
              </span>
            </div>
          )}
        </Panel>
      )}
      <footer className="dashboard-page-footer">
        <span>
          <span />
          {t(
            'Số liệu được tổng hợp từ dữ liệu hiện có của hệ thống.',
            'Metrics are calculated from the data currently available in your workspace.',
          )}
        </span>
        {canAccessModule('Customer Care', access) && (
          <Link to="/care?create=1">
            {t('Tạo yêu cầu chăm sóc', 'Create support request')}
            <ArrowUpRight size={13} />
          </Link>
        )}
      </footer>
    </main>
  )
}
