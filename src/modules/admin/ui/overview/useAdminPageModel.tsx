import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BarChart3, BriefcaseBusiness, Headphones, ShoppingBag, Truck } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useI18n } from '../../../../i18n'
import { APP_MODE } from '../../../../services/inboxService'
import { STANDALONE_DEMO } from '../../../../lib/featureFlags'
import { useOperations } from '../../../../lib/operationsContext'
import { money } from '../../../../lib/operationDomain'
import { operationLabel } from '../../../../lib/operationLabels'
import { useAppAccess } from '../../../../lib/access'
import { buildDashboard } from '../../../../lib/dashboardMetrics'
import type { DashboardCustomRange, DashboardPeriod } from '../../../../lib/dashboardMetrics'
import { employeeOverviewService, periodStartFor } from '../../../employee-overview/service'
import type { EmployeeOverview } from '../../../employee-overview/types'
import type { AdminSection } from './AdminSection'
import { ADM } from '../../../../components/adminReportClasses'

export function useAdminPageModel() {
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
  const validSection = ['admin', 'overview', 'sales', 'care', 'work', 'team', 'channels'].includes(
    sectionName,
  )
  const section: AdminSection = ['sales', 'care', 'work', 'team', 'channels'].includes(sectionName)
    ? (sectionName as AdminSection)
    : 'overview'
  const isTeamPage = section === 'team'
  const isChannelsPage = section === 'channels'
  const dashboardPeriod = customRange ?? days
  const overview = useMemo(
    () => buildDashboard(inbox, data, dashboardPeriod, now),
    [dashboardPeriod, inbox, data, now],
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
    channels: { vi: 'Quản lý kênh & phân bổ', en: 'Channels & assignments' },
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
    channels: {
      vi: 'Kết nối kênh, gán danh mục sản phẩm và phân bổ Lead/Sale.',
      en: 'Manage channels, product categories and Lead/Sale assignments.',
    },
  }
  const departmentState = (needsAttention: boolean) => (
    <span
      className={`${ADM.healthPill} ${needsAttention ? ADM.healthFollowUp : ADM.healthAllClear}`}
    >
      {needsAttention ? t('Cần theo dõi', 'Needs follow-up') : t('Ổn định', 'On track')}
    </span>
  )
  const refreshData = useCallback(async () => {
    if (refreshLock.current) return true
    refreshLock.current = true
    setRefreshing(true)
    setRefreshError('')
    try {
      await refresh()
      const current = new Date()
      setNow(current)
      setUpdatedAt(current)
      setEmployeeReloadToken((token) => token + 1)
      return true
    } catch (cause) {
      setRefreshError(
        cause instanceof Error
          ? cause.message
          : t('Không thể cập nhật số liệu quản trị.', 'Unable to refresh admin data.'),
      )
      return false
    } finally {
      refreshLock.current = false
      setRefreshing(false)
    }
  }, [refresh, t])

  useEffect(() => {
    if (STANDALONE_DEMO) return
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
    let active = true
    let timer: ReturnType<typeof setTimeout> | null = null
    let failureCount = 0
    const schedule = (delay: number) => {
      if (active && !document.hidden) timer = setTimeout(() => void tick(), delay)
    }
    const tick = async () => {
      if (!active || document.hidden) return
      const ok = await refreshData()
      failureCount = ok ? 0 : Math.min(failureCount + 1, 3)
      schedule(Math.min(30_000 * 2 ** failureCount, 240_000))
    }
    const onVisibilityChange = () => {
      if (document.hidden && timer) clearTimeout(timer)
      if (!document.hidden && active) {
        if (timer) clearTimeout(timer)
        schedule(30_000)
      }
    }
    schedule(30_000)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      active = false
      if (timer) clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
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
      <svg className={ADM.sparkline} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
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
      value: STANDALONE_DEMO ? '—' : count(overdueJobs),
      detail: STANDALONE_DEMO
        ? t('Cần phiên bản Live', 'Requires Live mode')
        : employeeError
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
  return {
    t,
    locale,
    access,
    inbox,
    data,
    refresh,
    days,
    setDays,
    customRange,
    setCustomRange,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    now,
    updatedAt,
    refreshing,
    refreshError,
    employeeOverview,
    isLive,
    validSection,
    section,
    isTeamPage,
    isChannelsPage,
    overview,
    openTickets,
    activeOrders,
    count,
    translatedStatus,
    attention,
    pageTitles,
    pageDescriptions,
    departmentState,
    refreshData,
    comparison,
    overdueJobs,
    careCompletionRate,
    employeeCompletionRate,
    cards,
  }
}
export type AdminPageViewState = ReturnType<typeof useAdminPageModel>
