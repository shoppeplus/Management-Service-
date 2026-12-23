import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  ChevronRight,
  Minus,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { money } from '../../../lib/operationDomain'
import type { buildDashboard, DashboardPeriod } from '../../../lib/dashboardMetrics'
import { DB } from './classes'

type Dashboard = ReturnType<typeof buildDashboard>

export function Panel({
  title,
  description,
  action,
  children,
  className = '',
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  const headingId = useId()
  return (
    <section className={`${DB.panel} ${className}`} aria-labelledby={headingId}>
      <header className={DB.panelHeading}>
        <div>
          <h2 id={headingId}>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

export function NoData({
  children,
  icon: Icon = BarChart3,
}: {
  children: ReactNode
  icon?: LucideIcon
}) {
  return (
    <div className={DB.empty}>
      <span className={`dashboard-empty-icon ${DB.emptyIcon}`} aria-hidden="true">
        <Icon size={22} />
      </span>
      <p>{children}</p>
    </div>
  )
}

export function Comparison({
  current,
  previous,
  formatter,
}: {
  current: number
  previous: number
  formatter: (value: number) => string
}) {
  const { t, locale } = useI18n()
  const delta = current - previous
  const Icon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Minus
  const percentage = previous
    ? new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
        maximumFractionDigits: 1,
      }).format(Math.abs(delta / previous) * 100)
    : ''
  const badgeTone = delta > 0 ? DB.comparisonBadgeUp : delta < 0 ? DB.comparisonBadgeDown : ''
  return (
    <span
      className={`${DB.comparison} ${delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : ''}`}
      title={`${t('Kỳ trước', 'Previous period')}: ${formatter(previous)}`}
    >
      <span className={`${DB.comparisonBadge} ${badgeTone}`}>
        <Icon size={13} aria-hidden="true" />
        <strong>
          {previous
            ? `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${percentage}%`
            : current
              ? t('Mới trong kỳ', 'New this period')
              : t('Không đổi', 'No change')}
        </strong>
      </span>
      <span>{t('so với kỳ trước', 'vs previous period')}</span>
    </span>
  )
}

export function TrendChart({ trend, days }: { trend: Dashboard['trend']; days: DashboardPeriod }) {
  const { t, locale } = useI18n()
  const [metric, setMetric] = useState<'orderValue' | 'orderCount'>('orderValue')
  const [tableOpen, setTableOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState('')
  const gradientId = useId().replaceAll(':', '')
  const tableId = useId()
  const selected = trend.find((point) => point.date === selectedDate) ?? trend[trend.length - 1]
  const format = (value: number) =>
    metric === 'orderValue' ? money(value, locale) : value.toLocaleString(locale)
  const compact = (value: number) =>
    new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value)
  const shortDate = (value: string) =>
    new Date(`${value}T12:00:00`).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
      day: '2-digit',
      month: '2-digit',
    })
  const maximum = Math.max(1, ...trend.map((point) => point[metric]))
  const chartTop = 16
  const chartBottom = 205
  const chartLeft = 54
  const chartRight = 746
  const x = (index: number) =>
    chartLeft + (index / Math.max(1, trend.length - 1)) * (chartRight - chartLeft)
  const y = (value: number) => chartBottom - (value / maximum) * (chartBottom - chartTop)
  const points = trend.map((point, index) => `${x(index)},${y(point[metric])}`).join(' ')
  const activeIndex = Math.max(0, trend.indexOf(selected))
  const hasData = trend.some((point) => point[metric] > 0)
  const labelIndices = [
    ...new Set([
      0,
      Math.floor((trend.length - 1) / 3),
      Math.floor(((trend.length - 1) * 2) / 3),
      trend.length - 1,
    ]),
  ]
  return (
    <Panel
      title={t('Nhịp bán hàng', 'Sales activity')}
      description={t(
        'Theo ngày tạo đơn trong khoảng thời gian đã chọn.',
        'By order creation date in the selected period.',
      )}
      className="dashboard-trend"
      action={
        <div className={DB.segmented} role="group" aria-label={t('Chỉ số biểu đồ', 'Chart metric')}>
          <button
            type="button"
            aria-pressed={metric === 'orderValue'}
            onClick={() => setMetric('orderValue')}
          >
            {t('Giá trị đơn', 'Order value')}
          </button>
          <button
            type="button"
            aria-pressed={metric === 'orderCount'}
            onClick={() => setMetric('orderCount')}
          >
            {t('Số đơn', 'Orders')}
          </button>
        </div>
      }
    >
      <div className={DB.chartSummary}>
        <span className={DB.chartKey} />
        {metric === 'orderValue'
          ? t('Giá trị đơn hợp lệ (₫)', 'Eligible order value (₫)')
          : t('Tất cả đơn được tạo', 'All orders created')}
        <span className={DB.chartPeriod}>
          {days} {t('ngày', 'days')}
        </span>
      </div>
      {hasData ? (
        <div className={DB.chartWrap}>
          <svg
            viewBox="0 0 770 245"
            role="img"
            aria-label={t(
              'Biểu đồ hoạt động bán hàng theo ngày; xem bảng số liệu bên dưới để đọc chi tiết.',
              'Daily sales activity chart; use the data table below for details.',
            )}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#574bc9" stopOpacity=".2" />
                <stop offset="100%" stopColor="#574bc9" stopOpacity=".01" />
              </linearGradient>
            </defs>
            {[0, 1, 2, 3, 4].map((tick) => (
              <g key={tick}>
                <line
                  x1={chartLeft}
                  x2={chartRight}
                  y1={y((maximum * tick) / 4)}
                  y2={y((maximum * tick) / 4)}
                  stroke="#e2e8f0"
                  strokeDasharray="4 4"
                />
                <text
                  x={chartLeft - 10}
                  y={y((maximum * tick) / 4) + 3}
                  textAnchor="end"
                  className={DB.chartLabel}
                >
                  {metric === 'orderCount'
                    ? ((maximum * tick) / 4) % 1 === 0
                      ? (maximum * tick) / 4
                      : ''
                    : compact((maximum * tick) / 4)}
                </text>
              </g>
            ))}
            <polygon
              points={`${chartLeft},${chartBottom} ${points} ${chartRight},${chartBottom}`}
              fill={`url(#${gradientId})`}
            />
            <polyline
              points={points}
              fill="none"
              stroke="#574bc9"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <line
              x1={x(activeIndex)}
              x2={x(activeIndex)}
              y1={chartTop}
              y2={chartBottom}
              stroke="#94a3b8"
              strokeDasharray="3 4"
            />
            <circle
              cx={x(activeIndex)}
              cy={y(selected?.[metric] ?? 0)}
              r="5"
              fill="#574bc9"
              stroke="#fff"
              strokeWidth="2.5"
            />
            {labelIndices.map((index) => (
              <text
                key={index}
                x={x(index)}
                y="234"
                textAnchor={index === 0 ? 'start' : index === trend.length - 1 ? 'end' : 'middle'}
                className={DB.chartLabel}
              >
                {shortDate(trend[index].date)}
              </text>
            ))}
          </svg>
        </div>
      ) : (
        <NoData>
          {t(
            'Chưa có dữ liệu cho chỉ số này trong kỳ đã chọn.',
            'No data for this metric in the selected period.',
          )}
        </NoData>
      )}
      <div className={DB.chartControls}>
        <label>
          <CalendarDays size={14} />
          <span className="visually-hidden">{t('Chi tiết ngày', 'Daily detail')}</span>
          <select
            aria-label={t('Chi tiết ngày', 'Daily detail')}
            value={selected?.date ?? ''}
            onChange={(event) => setSelectedDate(event.target.value)}
          >
            {trend.map((point) => (
              <option key={point.date} value={point.date}>
                {shortDate(point.date)}
              </option>
            ))}
          </select>
        </label>
        <strong>{format(selected?.[metric] ?? 0)}</strong>
        <button
          type="button"
          aria-expanded={tableOpen}
          aria-controls={tableId}
          onClick={() => setTableOpen(!tableOpen)}
        >
          {tableOpen ? t('Ẩn số liệu', 'Hide data') : t('Xem số liệu', 'View data')}
          <ChevronRight size={14} />
        </button>
      </div>
      {tableOpen && (
        <div className={`${DB.tableScroll} ${DB.chartTable}`} id={tableId}>
          <table>
            <caption className="visually-hidden">
              {t('Số liệu hoạt động từng ngày', 'Daily activity data')}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t('Ngày', 'Date')}</th>
                <th scope="col">{t('Giá trị đơn hợp lệ', 'Eligible order value')}</th>
                <th scope="col">{t('Số đơn', 'Orders')}</th>
                <th scope="col">{t('Tin nhắn đến', 'Incoming messages')}</th>
              </tr>
            </thead>
            <tbody>
              {trend.map((point) => (
                <tr key={point.date}>
                  <th scope="row">{shortDate(point.date)}</th>
                  <td>{money(point.orderValue, locale)}</td>
                  <td>{point.orderCount}</td>
                  <td>{point.incomingMessages}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className={DB.panelNote}>
        {t(
          'Giá trị đơn gồm bản nháp, loại đơn hủy/hoàn; không phải số tiền đã thu.',
          'Order value includes drafts and excludes cancelled/returned orders; it is not collected revenue.',
        )}
      </p>
    </Panel>
  )
}
