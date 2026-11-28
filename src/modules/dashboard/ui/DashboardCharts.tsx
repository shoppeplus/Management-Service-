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
    <section className={`dashboard-panel ${className}`} aria-labelledby={headingId}>
      <header className="dashboard-panel-heading">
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
    <div className="dashboard-empty">
      <Icon size={25} />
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
  return (
    <span
      className={`dashboard-comparison ${delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : ''}`}
      title={`${t('Kỳ trước', 'Previous period')}: ${formatter(previous)}`}
    >
      <Icon size={13} />
      <strong>
        {previous
          ? `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${percentage}%`
          : current
            ? t('Mới trong kỳ', 'New this period')
            : t('Không đổi', 'No change')}
      </strong>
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
        <div
          className="dashboard-segmented"
          role="group"
          aria-label={t('Chỉ số biểu đồ', 'Chart metric')}
        >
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
      <div className="dashboard-chart-summary">
        <span className="dashboard-chart-key" />
        {metric === 'orderValue'
          ? t('Giá trị đơn hợp lệ (₫)', 'Eligible order value (₫)')
          : t('Tất cả đơn được tạo', 'All orders created')}
        <span className="dashboard-chart-period">
          {days} {t('ngày', 'days')}
        </span>
      </div>
      {hasData ? (
        <div className="dashboard-chart">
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
                <stop offset="0%" stopColor="#8b72d7" stopOpacity=".22" />
                <stop offset="100%" stopColor="#8b72d7" stopOpacity=".015" />
              </linearGradient>
            </defs>
            {[0, 1, 2, 3, 4].map((tick) => (
              <g key={tick}>
                <line
                  x1={chartLeft}
                  x2={chartRight}
                  y1={y((maximum * tick) / 4)}
                  y2={y((maximum * tick) / 4)}
                  stroke="#ececf4"
                  strokeDasharray="4 5"
                />
                <text
                  x={chartLeft - 10}
                  y={y((maximum * tick) / 4) + 3}
                  textAnchor="end"
                  className="dashboard-chart-label"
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
              stroke="#9275d8"
              strokeWidth="3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <line
              x1={x(activeIndex)}
              x2={x(activeIndex)}
              y1={chartTop}
              y2={chartBottom}
              stroke="#b7a7df"
              strokeDasharray="3 4"
            />
            <circle
              cx={x(activeIndex)}
              cy={y(selected?.[metric] ?? 0)}
              r="5"
              fill="#9275d8"
              stroke="#fff"
              strokeWidth="3"
            />
            {labelIndices.map((index) => (
              <text
                key={index}
                x={x(index)}
                y="234"
                textAnchor={index === 0 ? 'start' : index === trend.length - 1 ? 'end' : 'middle'}
                className="dashboard-chart-label"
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
      <div className="dashboard-chart-controls">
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
        <div className="dashboard-table-scroll dashboard-chart-table" id={tableId}>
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
      <p className="dashboard-panel-note">
        {t(
          'Giá trị đơn gồm bản nháp, loại đơn hủy/hoàn; không phải số tiền đã thu.',
          'Order value includes drafts and excludes cancelled/returned orders; it is not collected revenue.',
        )}
      </p>
    </Panel>
  )
}
