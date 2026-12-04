import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  BarChart3,
  BriefcaseBusiness,
  CalendarDays,
  Clock3,
  Headphones,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Users,
} from 'lucide-react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useI18n } from '../../i18n'
import { APP_MODE } from '../../services/inboxService'
import { notifyAuthenticationExpired } from '../../services/authSession'
import EmployeeManagement from './ui/EmployeeManagement'
import { useOperations } from '../../lib/operationsContext'
import { dateTime, money } from '../../lib/operationDomain'
import { operationLabel } from '../../lib/operationLabels'
import { useAppAccess } from '../../lib/access'
import { buildDashboard } from '../../lib/dashboardMetrics'
import type { DashboardCustomRange, DashboardPeriod } from '../../lib/dashboardMetrics'
import { employeeOverviewService } from '../employee-overview/service'
import { periodStartFor } from '../employee-overview/domain'
import type { EmployeeOverview } from '../employee-overview/types'
import '../dashboard/dashboard.css'
import '../inventory/inventory.css'
import './admin.css'
import { CustomerCareReport, SalesReport, WorkReport } from '../../components/AdminReports'

type AdminSection = 'overview' | 'sales' | 'care' | 'work' | 'team'

export default function AdminPage() {
  const { t, locale } = useI18n()
  const access = useAppAccess()
  const { pathname } = useLocation()
  const { inbox, data, refresh } = useOperations()
  const [days, setDays] = useState<DashboardPeriod>(30)
  const [customRange, setCustomRange] = useState<DashboardCustomRange | null>(null)
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')
  const [now, setNow] = useState(() => new Date())
  const [updatedAt, setUpdatedAt] = useState(() => new Date())
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')
  const [employeeOverview, setEmployeeOverview] = useState<EmployeeOverview | null>(null)
  const [employeeError, setEmployeeError] = useState('')
  const [employeeReloadToken, setEmployeeReloadToken] = useState(0)
  const refreshLock = useRef(false)
  const isLive = APP_MODE === 'live'
  const sectionName = pathname.replace(/\/+$/, '').split('/').pop() || 'overview'
  const validSection = ['admin', 'overview', 'sales', 'care', 'work', 'team'].includes(sectionName)
  const section: AdminSection = ['sales', 'care', 'work', 'team'].includes(sectionName)
    ? (sectionName as AdminSection)
    : 'overview'
  const isTeamPage = section === 'team'
  const dashboardPeriod = customRange ?? days
  const overview = useMemo(
    () => buildDashboard(inbox, data, dashboardPeriod, now),
    [customRange, days, inbox, data, now],
  )
  const openTickets = data.tickets.filter(
    (ticket) => ticket.status !== 'resolved' && ticket.status !== 'closed',
  )
  const activeOrders = data.orders.filter((order) =>
    ['draft', 'confirmed', 'packing'].includes(order.status),
  )
  const count = (value: number) => value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')
  const translatedStatus = (status: string) => operationLabel(status, locale)
  const attention = overview.attention.filter((item) => item.kind !== 'conversation')
  const pageTitles: Record<AdminSection, { vi: string; en: string }> = {
    overview: { vi: 'Quản trị doanh nghiệp', en: 'Business administration' },
    sales: { vi: 'Báo cáo bán hàng', en: 'Sales reports' },
    care: { vi: 'Giám sát tin nhắn & chăm sóc', en: 'Messaging & care monitoring' },
    work: { vi: 'Theo dõi công việc & nhân sự', en: 'Work & staffing overview' },
    team: { vi: 'Tài khoản & phân quyền', en: 'Accounts & permissions' },
  }
  const pageDescriptions: Record<AdminSection, { vi: string; en: string }> = {
    overview: {
      vi: 'Theo dõi tình trạng các bộ phận, công việc đang mở và kết quả bán hàng.',
      en: 'Monitor department health, active work and sales performance.',
    },
    sales: {
      vi: 'Phân tích đơn hàng, trạng thái thanh toán, giao vận và sản phẩm theo kỳ.',
      en: 'Review orders, payment status, shipping and products by period.',
    },
    care: {
      vi: 'Giám sát tải tin nhắn, hội thoại và yêu cầu chăm sóc khách hàng.',
      en: 'Monitor messaging, conversation and customer-care workload.',
    },
    work: {
      vi: 'Theo dõi phân công, hạn xử lý và nhật ký hoạt động của các bộ phận.',
      en: 'Monitor assignments, due dates and department activity.',
    },
    team: {
      vi: 'Quản lý tài khoản và cấp đúng quyền cho từng vị trí.',
      en: 'Manage accounts and assign permissions to each role.',
    },
  }
  const departmentState = (needsAttention: boolean) => (
    <span className={`admin-health-pill ${needsAttention ? 'needs-follow-up' : 'all-clear'}`}>
      {needsAttention ? t('Cần theo dõi', 'Needs follow-up') : t('Ổn định', 'On track')}
    </span>
  )
  const refreshData = useCallback(async () => {
    if (refreshLock.current) return
    refreshLock.current = true
    setRefreshing(true)
    setRefreshError('')
    try {
      await refresh()
      const current = new Date()
      setNow(current)
      setUpdatedAt(current)
      setEmployeeReloadToken((token) => token + 1)
    } catch (cause) {
      setRefreshError(
        cause instanceof Error
          ? cause.message
          : t('Không thể cập nhật số liệu quản trị.', 'Unable to refresh admin data.'),
      )
    } finally {
      refreshLock.current = false
      setRefreshing(false)
    }
  }, [refresh, t])

  useEffect(() => {
    let active = true
    setEmployeeError('')
    void employeeOverviewService
      .getOverview('general', 'week', periodStartFor('week'))
      .then((result) => {
        if (active) setEmployeeOverview(result)
      })
      .catch((cause: unknown) => {
        if (active) {
          setEmployeeOverview(null)
          setEmployeeError(
            cause instanceof Error
              ? cause.message
              : t('Không thể tải hiệu suất nhân sự.', 'Unable to load employee performance.'),
          )
        }
      })
    return () => {
      active = false
    }
  }, [employeeReloadToken, t])

  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) void refreshData()
    }, 30_000)
    return () => clearInterval(timer)
  }, [refreshData])

  const comparison = (current: number, previous: number) => {
    if (previous === 0) {
      return current === 0 ? t('Không đổi', 'No change') : t('Mới trong kỳ', 'New this period')
    }
    const percentage = ((current - previous) / previous) * 100
    return `${percentage >= 0 ? '+' : '−'}${Math.abs(percentage).toFixed(1)}%`
  }
  const overdueJobs = employeeOverview?.taskSummary.overdue ?? 0
  const careCompletionRate = data.tickets.length
    ? Math.round(
        (data.tickets.filter((ticket) => ticket.status === 'resolved' || ticket.status === 'closed')
          .length /
          data.tickets.length) *
          100,
      )
    : 0
  const employeeCompletionRate = employeeOverview?.taskSummary.total
    ? Math.round(
        ((employeeOverview.taskSummary.completed ?? 0) / employeeOverview.taskSummary.total) * 100,
      )
    : 0
  const sparkline = (values: number[]) => {
    if (!values.length) return null
    const width = 96
    const height = 24
    const maximum = Math.max(1, ...values)
    const minimum = 0
    const points = values
      .map((value, index) => {
        const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width
        const y = height - ((value - minimum) / (maximum - minimum)) * height
        return `${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(' ')
    return (
      <svg className="admin-sparkline" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    )
  }

  const cards = [
    {
      title: t('Giá trị đơn hợp lệ', 'Eligible order value'),
      value: money(overview.summary.orderValue, locale),
      detail: t(
        'Đơn tạo trong kỳ; không phải doanh thu thuần',
        'Orders created in period; not net recognized revenue',
      ),
      icon: BarChart3,
      tone: 'purple',
      href: '/orders',
      comparison: comparison(overview.summary.orderValue, overview.previous.orderValue),
      spark: sparkline(overview.trend.map((point) => point.orderValue)),
    },
    {
      title: t('Đơn hàng trong kỳ', 'Orders in period'),
      value: count(overview.summary.orderCount),
      detail: t(`${activeOrders.length} đơn đang xử lý`, `${activeOrders.length} in progress`),
      icon: ShoppingBag,
      tone: 'blue',
      href: '/orders',
      comparison: comparison(overview.summary.orderCount, overview.previous.orderCount),
      spark: sparkline(overview.trend.map((point) => point.orderCount)),
    },
    {
      title: t('Đơn đã giao thành công', 'Delivered successfully'),
      value: count(overview.summary.deliveredCount),
      detail: t(
        `${money(overview.summary.deliveredValue, locale)} giá trị đơn đã giao`,
        `${money(overview.summary.deliveredValue, locale)} delivered order value`,
      ),
      icon: Truck,
      tone: 'green',
      href: '/orders',
      comparison: comparison(overview.summary.deliveredCount, overview.previous.deliveredCount),
      spark: sparkline(overview.trend.map((point) => point.orderCount)),
    },
    {
      title: t('Yêu cầu chăm sóc mở', 'Open care requests'),
      value: count(openTickets.length),
      detail: t(
        `${overview.workload.overdueTickets} yêu cầu quá hạn`,
        `${overview.workload.overdueTickets} overdue`,
      ),
      icon: Headphones,
      tone: 'green',
      href: '/care',
      comparison: t('Hiện tại', 'Current'),
      spark: null,
    },
    {
      title: t('Công việc quá hạn', 'Overdue work'),
      value: count(overdueJobs),
      detail: employeeError
        ? t('Chưa tải được dữ liệu nhân sự', 'Employee data unavailable')
        : t(
            `${employeeCompletionRate}% công việc hoàn thành`,
            `${employeeCompletionRate}% work completed`,
          ),
      icon: BriefcaseBusiness,
      tone: 'amber',
      href: '/team-jobs',
      comparison: t('Tuần hiện tại', 'Current week'),
      spark: null,
    },
  ]

  if (!validSection || (isTeamPage && !isLive)) return <Navigate to="/admin" replace />

  return (
    <main
      className="dashboard-page admin-page"
      aria-label={t('Trung tâm quản trị', 'Admin overview')}
    >
      <header className="dashboard-heading">
        <div>
          <span className="dashboard-eyebrow">
            <span />
            {t('TRUNG TÂM QUẢN TRỊ', 'ADMIN CONTROL CENTER')}
          </span>
          <h1>
            {t(pageTitles[section].vi, pageTitles[section].en)}
            <span className="dashboard-heading-dot">.</span>
          </h1>
          <p>{t(pageDescriptions[section].vi, pageDescriptions[section].en)}</p>
        </div>
        <div className="dashboard-heading-actions">
          <button
            type="button"
            className="dashboard-refresh"
            disabled={refreshing}
            onClick={() => void refreshData()}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
            {refreshing ? t('Đang cập nhật…', 'Refreshing…') : t('Làm mới', 'Refresh')}
          </button>
        </div>
      </header>
      {!isTeamPage && (
        <div className="dashboard-filter-bar admin-filter-bar">
          <div
            className="dashboard-period-filter"
            role="group"
            aria-label={t('Khoảng thời gian báo cáo', 'Report period')}
          >
            {([7, 30, 90] as const).map((period) => (
              <button
                type="button"
                key={period}
                aria-pressed={customRange === null && period === days}
                onClick={() => {
                  setCustomRange(null)
                  setDays(period)
                }}
              >
                {period} {t('ngày', 'days')}
              </button>
            ))}
          </div>
          <div
            className="admin-custom-range"
            aria-label={t('Khoảng thời gian tùy chỉnh', 'Custom date range')}
          >
            <CalendarDays size={14} aria-hidden="true" />
            <input
              type="date"
              aria-label={t('Từ ngày', 'Start date')}
              value={customStart}
              max={customEnd || undefined}
              onChange={(event) => setCustomStart(event.target.value)}
            />
            <span>–</span>
            <input
              type="date"
              aria-label={t('Đến ngày', 'End date')}
              value={customEnd}
              min={customStart || undefined}
              onChange={(event) => setCustomEnd(event.target.value)}
            />
            <button
              type="button"
              disabled={!customStart || !customEnd || customEnd < customStart}
              onClick={() => setCustomRange({ start: customStart, end: customEnd })}
            >
              {t('Áp dụng', 'Apply')}
            </button>
          </div>
          {customRange && (
            <span className="dashboard-date-range">
              <CalendarDays size={14} />
              {customRange.start}
              <span>–</span>
              {customRange.end}
            </span>
          )}
          <span className="dashboard-updated">
            <Clock3 size={13} />
            {t('Cập nhật', 'Updated')}{' '}
            <time dateTime={updatedAt.toISOString()}>
              {updatedAt.toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </time>
          </span>
        </div>
      )}
      {refreshError && (
        <div className="dashboard-refresh-error" role="alert">
          <AlertTriangle size={18} />
          <div>
            <strong>{t('Chưa cập nhật được số liệu', 'Unable to refresh data')}</strong>
            <p>{refreshError}</p>
          </div>
        </div>
      )}
      {isTeamPage ? (
        <EmployeeManagement
          currentRole={access.role}
          onSessionExpired={notifyAuthenticationExpired}
        />
      ) : section === 'sales' ? (
        <SalesReport inbox={inbox} data={data} overview={overview} now={now} />
      ) : section === 'care' ? (
        <CustomerCareReport inbox={inbox} data={data} overview={overview} now={now} />
      ) : section === 'work' ? (
        <WorkReport inbox={inbox} data={data} overview={overview} now={now} />
      ) : (
        <>
          <section className="dashboard-metrics" aria-label={t('Chỉ số chính', 'Key metrics')}>
            {cards.map(
              ({ title, value, detail, icon: Icon, tone, href, comparison: change, spark }) => (
                <Link className="dashboard-metric admin-kpi-card" key={title} to={href}>
                  <div className="dashboard-metric-heading">
                    <span>{title}</span>
                    <span className={`dashboard-icon dashboard-tone-${tone}`}>
                      <Icon size={18} />
                    </span>
                  </div>
                  <strong className="dashboard-metric-value">{value}</strong>
                  <p>{detail}</p>
                  <div className="admin-kpi-footer">
                    <span className="admin-kpi-comparison">{change}</span>
                    {spark}
                  </div>
                </Link>
              ),
            )}
          </section>
          <section
            className="admin-departments"
            aria-label={t('Tình hình bộ phận', 'Department status')}
          >
            <Link className="admin-department-card" to="/orders">
              <header>
                <span className="dashboard-icon dashboard-tone-blue">
                  <ShoppingBag size={18} />
                </span>
                <div>
                  <h2>{t('Bán hàng', 'Sales')}</h2>
                  <p>{t('Đơn trong kỳ và trạng thái đang làm', 'Period orders and active work')}</p>
                </div>
                {departmentState(activeOrders.length >= 20)}
              </header>
              <dl>
                <div>
                  <dt>{t('Đơn đang xử lý', 'Orders in progress')}</dt>
                  <dd>{count(activeOrders.length)}</dd>
                </div>
                <div>
                  <dt>{t('Giá trị đơn trong kỳ', 'Eligible order value')}</dt>
                  <dd>{money(overview.summary.orderValue, locale)}</dd>
                </div>
                <div>
                  <dt>{t('Đơn đã giao trong kỳ', 'Delivered in period')}</dt>
                  <dd>
                    {count(
                      overview.orderStatuses.find((item) => item.status === 'delivered')?.count ??
                        0,
                    )}
                  </dd>
                </div>
              </dl>
              <div
                className="admin-status-list"
                aria-label={t('Đơn theo trạng thái', 'Orders by status')}
              >
                {overview.orderStatuses
                  .filter((item) => item.count > 0)
                  .map((item) => (
                    <span key={item.status}>
                      {translatedStatus(item.status)} <strong>{count(item.count)}</strong>
                    </span>
                  ))}
              </div>
            </Link>
            <Link className="admin-department-card" to="/care">
              <header>
                <span className="dashboard-icon dashboard-tone-amber">
                  <Headphones size={18} />
                </span>
                <div>
                  <h2>{t('Chăm sóc khách hàng', 'Customer care')}</h2>
                  <p>{t('Yêu cầu mở và mức độ quá hạn', 'Open requests and overdue SLA')}</p>
                </div>
                {departmentState(overview.workload.overdueTickets > 0 || openTickets.length >= 20)}
              </header>
              <dl>
                <div>
                  <dt>{t('Yêu cầu chăm sóc mở', 'Open care requests')}</dt>
                  <dd>{count(openTickets.length)}</dd>
                </div>
                <div>
                  <dt>{t('Yêu cầu quá hạn', 'Overdue requests')}</dt>
                  <dd>{count(overview.workload.overdueTickets)}</dd>
                </div>
                <div>
                  <dt>{t('Tỷ lệ hoàn thành', 'Completion rate')}</dt>
                  <dd>{careCompletionRate}%</dd>
                </div>
              </dl>
            </Link>
            <Link className="admin-department-card" to="/logistics">
              <header>
                <span className="dashboard-icon dashboard-tone-red">
                  <Truck size={18} />
                </span>
                <div>
                  <h2>{t('Kho vận', 'Logistics')}</h2>
                  <p>{t('Vận chuyển và sự cố giao hàng', 'Shipping and delivery exceptions')}</p>
                </div>
                {departmentState(overview.workload.shipmentExceptions > 0)}
              </header>
              <dl>
                <div>
                  <dt>{t('Đơn đang xử lý', 'Orders in progress')}</dt>
                  <dd>{count(overview.workload.ordersToProcess)}</dd>
                </div>
                <div>
                  <dt>{t('Sự cố giao hàng', 'Delivery exceptions')}</dt>
                  <dd>{count(overview.workload.shipmentExceptions)}</dd>
                </div>
                <div>
                  <dt>{t('Sản phẩm tồn thấp', 'Low-stock products')}</dt>
                  <dd>{count(overview.workload.lowStockProducts.length)}</dd>
                </div>
              </dl>
            </Link>
            <Link className="admin-department-card" to="/team-jobs">
              <header>
                <span className="dashboard-icon dashboard-tone-purple">
                  <BriefcaseBusiness size={18} />
                </span>
                <div>
                  <h2>{t('Quản lý công việc', 'Work management')}</h2>
                  <p>{t('Công việc theo tuần hiện tại', 'Current week assignments')}</p>
                </div>
                {departmentState(overdueJobs > 0)}
              </header>
              <dl>
                <div>
                  <dt>{t('Tổng công việc', 'Total jobs')}</dt>
                  <dd>{count(employeeOverview?.taskSummary.total ?? 0)}</dd>
                </div>
                <div>
                  <dt>{t('Hoàn thành', 'Completed')}</dt>
                  <dd>{count(employeeOverview?.taskSummary.completed ?? 0)}</dd>
                </div>
                <div>
                  <dt>{t('Quá hạn', 'Overdue')}</dt>
                  <dd>{count(overdueJobs)}</dd>
                </div>
              </dl>
            </Link>
            <Link className="admin-department-card" to="/admin/employees">
              <header>
                <span className="dashboard-icon dashboard-tone-blue">
                  <Users size={18} />
                </span>
                <div>
                  <h2>{t('Nhân sự', 'People')}</h2>
                  <p>{t('Nhân viên đang có quyền làm việc', 'Employees with active access')}</p>
                </div>
                {departmentState(false)}
              </header>
              <dl>
                <div>
                  <dt>{t('Nhân viên', 'Employees')}</dt>
                  <dd>
                    {count(
                      employeeOverview?.groups.flatMap((group) => group.employees).length ?? 0,
                    )}
                  </dd>
                </div>
                <div>
                  <dt>{t('Công việc hoàn thành', 'Jobs completed')}</dt>
                  <dd>{count(employeeOverview?.taskSummary.completed ?? 0)}</dd>
                </div>
                <div>
                  <dt>{t('Tỷ lệ hoàn thành', 'Completion rate')}</dt>
                  <dd>{employeeCompletionRate}%</dd>
                </div>
              </dl>
            </Link>
          </section>
          <section className="admin-lower-grid">
            <article className="admin-report-panel">
              <header>
                <h2>{t('Cần lưu ý', 'Needs attention')}</h2>
                <p>
                  {t('Công việc quá hạn hoặc có sự cố', 'Overdue work or operational exceptions')}
                </p>
              </header>
              <ul className="admin-attention-list">
                {attention.map((item) => (
                  <li key={item.id}>
                    <div className="admin-attention-item">
                      <span>
                        {item.reason === 'overdue'
                          ? t('Quá hạn', 'Overdue')
                          : item.reason === 'exception'
                            ? t('Sự cố', 'Exception')
                            : item.reason === 'urgent'
                              ? t('Khẩn cấp', 'Urgent')
                              : t('Chưa đọc', 'Unread')}
                      </span>
                      <strong>{item.title}</strong>
                      <small>{item.customerName}</small>
                      <time dateTime={item.at}>{dateTime(item.at, locale)}</time>
                    </div>
                  </li>
                ))}
                {!attention.length && (
                  <li className="admin-empty-attention">
                    {t('Không có việc cần chú ý.', 'Nothing needs attention right now.')}
                  </li>
                )}
              </ul>
            </article>
            <article className="admin-report-panel admin-timeline-panel">
              <header>
                <h2>{t('Hoạt động gần đây', 'Recent activity')}</h2>
                <p>
                  {t(
                    'Cập nhật theo dữ liệu vận hành thực tế',
                    'Updates from live operational data',
                  )}
                </p>
              </header>
              {overview.activity.length ? (
                <ol className="admin-timeline">
                  {overview.activity.slice(0, 8).map((event) => {
                    const href =
                      event.entity === 'order'
                        ? `/orders?id=${encodeURIComponent(event.entityId)}`
                        : event.entity === 'ticket'
                          ? `/care?id=${encodeURIComponent(event.entityId)}`
                          : event.entity === 'shipment'
                            ? `/logistics?id=${encodeURIComponent(event.entityId)}`
                            : `/customers?id=${encodeURIComponent(event.entityId)}`
                    return (
                      <li key={event.id}>
                        <Link to={href}>
                          <span className="admin-timeline-dot" />
                          <div>
                            <strong>{event.description}</strong>
                            <time dateTime={event.createdAt}>
                              {dateTime(event.createdAt, locale)}
                            </time>
                          </div>
                        </Link>
                      </li>
                    )
                  })}
                </ol>
              ) : (
                <p className="admin-empty-attention">
                  {t('Chưa có hoạt động gần đây.', 'No recent activity available.')}
                </p>
              )}
            </article>
          </section>
          <p className="admin-readonly-note">
            <ShieldCheck size={14} />
            {t(
              'Bảng điều khiển chỉ tổng hợp dữ liệu đã được cấp quyền. Thay đổi trạng thái và trả lời khách được thực hiện trong từng phân hệ.',
              'This dashboard only summarizes data your account can access. Update statuses and reply to customers in their assigned modules.',
            )}
          </p>
        </>
      )}
    </main>
  )
}
