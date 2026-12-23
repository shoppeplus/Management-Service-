import { employeeOverviewService } from '../employee-overview/service'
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
import EmployeeOverviewPanel from '../../components/employee-overview/EmployeeOverviewPanel'
import { money } from '../../lib/operationDomain'
import { operationLabel } from '../../lib/operationLabels'
import { canAccessModule } from '../../lib/access'
import { DashboardCategoryPanel } from './ui/summary/DashboardCategoryPanel'
import {
  DB,
  DB_ATTENTION_ICON_TONES,
  DB_REASON_TONES,
  DB_STATUS_COLORS,
  DB_TONES,
} from './ui/classes'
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
    <main className={DB.page} aria-label={t('Tổng quan kinh doanh', 'Business overview')}>
      <DashboardHeading model={model} />
      {categoryScope.error && (
        <div className={DB.refreshError} role="alert">
          {t(
            'Không thể tải phạm vi tài khoản. Hãy tải lại trang để thử lại.',
            'Unable to load account scope. Reload the page to try again.',
          )}
        </div>
      )}
      <div className={DB.filterBar}>
        <div
          className={DB.periodFilter}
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
        <div className={DB.dateMeta}>
          <span className={DB.dateRange}>
            <CalendarDays size={14} aria-hidden="true" />
            <span>
              {displayDate(overview.period.start)} – {displayDate(overview.period.end)}
            </span>
          </span>
          <span className={DB.compareRange}>
            {t('So sánh', 'vs')} {displayDate(overview.period.previousStart)} –{' '}
            {displayDate(overview.period.previousEnd)}
          </span>
        </div>
        <span className={DB.updated}>
          <Clock3 size={13} aria-hidden="true" />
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
        <div className={DB.refreshError} role="alert">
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
      <section className={DB.metrics} aria-label={t('Chỉ số trong kỳ', 'Period metrics')}>
        {metrics.map(({ key, title, hint, icon: Icon, tone, formatter }) => (
          <article className={DB.metric} data-tone={tone} key={key}>
            <div className={DB.metricHeading}>
              <span>{title}</span>
              <span className={`${DB.iconMetric} ${DB_TONES[tone] ?? ''}`} aria-hidden="true">
                <Icon size={17} />
              </span>
            </div>
            <strong className={DB.metricValue}>{formatter(overview.summary[key])}</strong>
            <p>{hint}</p>
            <Comparison
              current={overview.summary[key]}
              previous={overview.previous[key]}
              formatter={formatter}
            />
          </article>
        ))}
      </section>
      {access.role === 'manager' && (
        <EmployeeOverviewPanel service={employeeOverviewService} compact />
      )}
      <section className={DB.workSection} aria-labelledby="dashboard-current-work">
        <header>
          <h2 id="dashboard-current-work">
            <ListChecks size={16} aria-hidden="true" />
            {t('Cần xử lý hiện tại', 'Current workload')}
          </h2>
          <span className={DB.workScope}>
            {t(
              'Toàn bộ dữ liệu · không theo bộ lọc ngày',
              'All records · independent of date filter',
            )}
          </span>
        </header>
        <div className={DB.workGrid}>
          {visibleWorkload.map(({ label: title, value, detail, icon: Icon, href, tone }) => (
            <Link
              to={href}
              key={href}
              className={DB.workItem}
              data-tone={tone}
              data-active={value > 0 ? 'true' : 'false'}
            >
              <span className={`${DB.iconWork} ${DB_TONES[tone] ?? ''}`} aria-hidden="true">
                <Icon size={18} />
              </span>
              <div>
                <span>{title}</span>
                <strong>{count(value)}</strong>
                <small>{detail}</small>
              </div>
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>
      <div className={DB.mainGrid}>
        <TrendChart trend={overview.trend} days={days} />
        <Panel
          title={t('Ưu tiên hôm nay', 'Needs your attention')}
          description={t(
            'Quá hạn, khẩn cấp và phản hồi đang chờ.',
            'Overdue work, urgent issues and unread messages.',
          )}
          className={DB.attentionPanel}
          action={
            <span className={DB.sectionIcon}>
              <Sparkles size={17} />
            </span>
          }
        >
          {visibleAttention.length ? (
            <ul className={DB.attentionList}>
              {visibleAttention.map((item) => {
                const Icon = item.kind === 'ticket' ? Headphones : Truck
                return (
                  <li key={`${item.kind}:${item.id}`}>
                    <Link to={item.href}>
                      <span
                        className={`${DB.attentionIcon} ${DB_ATTENTION_ICON_TONES[item.reason] ?? ''}`}
                      >
                        <Icon size={16} />
                      </span>
                      <span className={DB.attentionCopy}>
                        <span>
                          <strong>{item.customerName || item.title}</strong>
                          <span className={`${DB.reason} ${DB_REASON_TONES[item.reason] ?? ''}`}>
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
          <footer className={DB.attentionFooter}>
            <Clock3 size={14} />
            {overview.workload.overdueTickets}{' '}
            {t('yêu cầu chăm sóc quá hạn', 'overdue care requests')}
          </footer>
        </Panel>
      </div>
      {canAccessModule('Orders', access) && (
        <div className={DB.ordersGrid}>
          {renderDashboardOrders(model)}
          <Panel
            title={t('Trạng thái đơn hàng', 'Order breakdown')}
            description={t('Các đơn được tạo trong kỳ.', 'Orders created in the selected period.')}
            className="dashboard-order-status"
          >
            {orderStatusTotal ? (
              <>
                <div className={DB.statusTotal}>
                  <strong>{count(orderStatusTotal)}</strong>
                  <span>{t('đơn hàng', 'orders')}</span>
                </div>
                <div className={DB.statusStack} aria-hidden="true">
                  {overview.orderStatuses
                    .filter((item) => item.count)
                    .map((item) => (
                      <span
                        key={item.status}
                        className={DB_STATUS_COLORS[item.status] ?? 'bg-[#d8cbe9]'}
                        style={{ flexGrow: item.count }}
                      />
                    ))}
                </div>
                <ul className={DB.statusList}>
                  {overview.orderStatuses
                    .filter((item) => item.count)
                    .map((item) => (
                      <li key={item.status}>
                        <span>
                          <i className={DB_STATUS_COLORS[item.status] ?? 'bg-[#d8cbe9]'} />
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
      <DashboardCategoryPanel model={model} />
      <div className={DB.bottomGrid}>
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
              <ol className={DB.productList}>
                {overview.topProducts.map((product, index) => (
                  <li key={product.productId}>
                    <span className={DB.productRank}>{String(index + 1).padStart(2, '0')}</span>
                    <div>
                      <strong>{product.name}</strong>
                      <small>{product.sku}</small>
                      <div className={DB.progress} aria-hidden="true">
                        <span style={{ width: `${(product.quantity / maximumQuantity) * 100}%` }} />
                      </div>
                      <span className={DB.productAmount}>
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
      <footer className={DB.pageFooter}>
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
