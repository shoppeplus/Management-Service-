import { DashboardStockPanel } from './ui/summary/DashboardStockPanel'
import { DashboardHeading } from './ui/summary/DashboardHeading'
import {
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  CircleAlert,
  Clock3,
  Headphones,
  ListChecks,
  Package,
  ShoppingBag,
  Sparkles,
  Truck,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmployeeOverviewPanel } from '../employee-overview/service'
import { money } from '../../lib/operationDomain'
import { operationLabel } from '../../lib/operationLabels'
import { canAccessModule } from '../../lib/access'
import { formatVndInteger } from '../../lib/productCategories'
import './dashboard.css'
import { Comparison, NoData, Panel, TrendChart } from './ui/DashboardCharts'
import { useDashboardPageModel } from './ui/summary/useDashboardPageModel'
import { renderDashboardOrders } from './ui/summary/renderDashboardOrders'

export default function DashboardPage() {
  const model = useDashboardPageModel()
  const {
    t,
    locale,
    access,
    categoryScope,
    categorySummaries,
    days,
    setDays,
    updatedAt,
    refreshError,
    setRefreshError,
    overview,
    count,
    displayDate,
    metrics,
    visibleWorkload,
    visibleAttention,
    attentionLabels,
    orderStatusTotal,
    maximumQuantity,
  } = model
  return (
    <main className="dashboard-page" aria-label={t('Tổng quan kinh doanh', 'Business overview')}>
      <DashboardHeading model={model} />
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
          {renderDashboardOrders(model)}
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
      {canAccessModule('Inventory', access) && <DashboardStockPanel model={model} />}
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
