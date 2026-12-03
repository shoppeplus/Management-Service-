import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Info,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { useI18n } from '../../../i18n'
import { employeeOverviewService } from '../service'
import type { EmployeePerformanceData, EmployeeWorkPriority } from '../types'
import {
  buildPerformanceTrend,
  formatDuration,
  percentageChange,
  previousPeriodRange,
  rangeForPreset,
  summarizePerformance,
  summarizePriorityPerformance,
} from '../performance'
import type {
  PerformanceDateRange,
  PerformanceGranularity,
  PerformancePreset,
  PerformanceTrendPoint,
} from '../performance'

type Translation = (vi: string, en: string) => string
type MetricComparison = {
  label: string
  tone: 'neutral' | 'positive' | 'negative'
  direction?: 'up' | 'down'
}

function useChartWidth(minimumWidth: number) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [containerWidth, setContainerWidth] = useState(minimumWidth)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const updateWidth = () => setContainerWidth(Math.floor(container.getBoundingClientRect().width))
    updateWidth()
    if (typeof ResizeObserver === 'undefined') return

    const observer = new ResizeObserver(([entry]) => {
      if (entry) setContainerWidth(Math.floor(entry.contentRect.width))
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  return { containerRef, width: containerWidth || minimumWidth }
}

const priorityLabels: Record<EmployeeWorkPriority | 'unclassified', [string, string]> = {
  urgent: ['Khẩn cấp', 'Urgent'],
  high: ['Cao', 'High'],
  normal: ['Bình thường', 'Normal'],
  low: ['Thấp', 'Low'],
  unclassified: ['Chưa phân loại', 'Unclassified'],
}

function isValidRange(range: PerformanceDateRange) {
  const validDate = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(`${value}T00:00:00.000Z`)
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  }
  return validDate(range.from) && validDate(range.to) && range.from <= range.to
}

function formatPercent(value: number | null, locale: string) {
  if (value === null) return '—'
  return `${new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    maximumFractionDigits: 1,
  }).format(value)}%`
}

function formatCount(value: number, locale: string) {
  return value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')
}

function formatRange(range: PerformanceDateRange, locale: string) {
  const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }
  const language = locale === 'vi' ? 'vi-VN' : 'en-GB'
  const from = new Date(`${range.from}T00:00:00.000Z`).toLocaleDateString(language, options)
  const to = new Date(`${range.to}T00:00:00.000Z`).toLocaleDateString(language, {
    ...options,
    year: 'numeric',
  })
  return `${from} – ${to}`
}

function metricChange(
  current: number | null,
  previous: number | null,
  kind: 'percentagePoints' | 'percent' | 'duration',
  locale: string,
  t: Translation,
  compare: boolean,
): MetricComparison {
  if (!compare) return { label: t('Đã tắt so sánh', 'Comparison off'), tone: 'neutral' }
  if (current === null || previous === null)
    return {
      label: t('Chưa đủ dữ liệu kỳ trước', 'Not enough previous-period data'),
      tone: 'neutral',
    }

  const delta =
    kind === 'percentagePoints' ? current - previous : percentageChange(current, previous)
  if (delta === null)
    return { label: t('Chưa có dữ liệu so sánh', 'No comparison data'), tone: 'neutral' }
  if (delta === 0)
    return {
      label: t('Không đổi so với kỳ trước', 'Unchanged from previous period'),
      tone: 'neutral',
    }

  const favorable = kind === 'duration' ? delta < 0 : delta > 0
  const amount = new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    maximumFractionDigits: 1,
  }).format(Math.abs(delta))
  const suffix = kind === 'percentagePoints' ? t('điểm %', 'pp') : '%'
  const direction = delta > 0 ? 'up' : 'down'
  return {
    label:
      kind === 'duration'
        ? t(
            `${delta < 0 ? 'Nhanh hơn' : 'Chậm hơn'} ${amount}%`,
            `${delta < 0 ? 'Faster' : 'Slower'} by ${amount}%`,
          )
        : t(
            `${delta > 0 ? '+' : '−'}${amount} ${suffix}`,
            `${delta > 0 ? '+' : '−'}${amount} ${suffix}`,
          ),
    tone: favorable ? 'positive' : 'negative',
    direction,
  }
}

function dayRangeLabel(from: string, to: string, locale: string) {
  return formatRange({ from, to }, locale)
}

function LineChart({
  points,
  compare,
  locale,
  t,
}: {
  points: PerformanceTrendPoint[]
  compare: boolean
  locale: string
  t: Translation
}) {
  const chart = useChartWidth(640)
  const width = Math.max(chart.width, points.length * 52, 640)
  const height = 250
  const left = 44
  const right = 18
  const top = 18
  const bottom = 38
  const plotWidth = width - left - right
  const plotHeight = height - top - bottom
  const maxValue = Math.max(
    1,
    ...points.map((point) => point.current),
    ...points.map((point) => point.previous ?? 0),
  )
  const x = (index: number) =>
    left + (points.length <= 1 ? plotWidth / 2 : (index * plotWidth) / (points.length - 1))
  const y = (value: number) => top + plotHeight - (value / maxValue) * plotHeight
  const currentPoints = points.map((point, index) => `${x(index)},${y(point.current)}`).join(' ')
  const previousPoints = points
    .map((point, index) => (point.previous === null ? null : `${x(index)},${y(point.previous)}`))
    .filter((point): point is string => point !== null)
    .join(' ')
  const labelStep = Math.max(1, Math.ceil(points.length / 7))

  return (
    <div className="performance-chart-scroll" ref={chart.containerRef}>
      <svg
        className="performance-line-chart"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={t('Xu hướng lượt hoàn thành', 'Completion trend')}
      >
        {[0, 0.33, 0.66, 1].map((fraction) => {
          const value = Math.round(maxValue * fraction)
          const lineY = y(value)
          return (
            <g key={fraction}>
              <line
                x1={left}
                x2={width - right}
                y1={lineY}
                y2={lineY}
                className="performance-chart-gridline"
              />
              <text x={left - 10} y={lineY + 4} textAnchor="end" className="performance-chart-axis">
                {value}
              </text>
            </g>
          )
        })}
        <polyline points={currentPoints} className="performance-line-current" />
        {compare && previousPoints && (
          <polyline points={previousPoints} className="performance-line-previous" />
        )}
        {points.map((point, index) => (
          <g key={`${point.currentRange.from}-${index}`}>
            <circle cx={x(index)} cy={y(point.current)} r="4" className="performance-point-current">
              <title>
                {t('Kỳ hiện tại', 'Current period')}: {point.current} ·{' '}
                {dayRangeLabel(point.currentRange.from, point.currentRange.to, locale)}
              </title>
            </circle>
            {compare && point.previous !== null && point.previousRange && (
              <circle
                cx={x(index)}
                cy={y(point.previous)}
                r="3.5"
                className="performance-point-previous"
              >
                <title>
                  {t('Kỳ trước', 'Previous period')}: {point.previous} ·{' '}
                  {dayRangeLabel(point.previousRange.from, point.previousRange.to, locale)}
                </title>
              </circle>
            )}
            {index % labelStep === 0 && (
              <text
                x={x(index)}
                y={height - 11}
                textAnchor="middle"
                className="performance-chart-axis"
              >
                {point.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  )
}

function PriorityBarChart({
  rows,
  locale,
  t,
}: {
  rows: ReturnType<typeof summarizePriorityPerformance>
  locale: string
  t: Translation
}) {
  const visibleRows = rows.filter((row) => row.assigned > 0)
  const chart = useChartWidth(620)
  if (!visibleRows.length)
    return (
      <div className="performance-chart-scroll" ref={chart.containerRef}>
        <div className="performance-chart-empty">
          {t(
            'Không có công việc phát sinh trong kỳ đã chọn.',
            'No work was created in the selected period.',
          )}
        </div>
      </div>
    )

  const width = chart.width
  const left = 126
  const right = 104
  const rowHeight = 43
  const height = Math.max(115, visibleRows.length * rowHeight + 20)
  const plotWidth = width - left - right

  return (
    <div className="performance-chart-scroll" ref={chart.containerRef}>
      <svg
        className="performance-priority-chart"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={t('Tỷ lệ hoàn thành theo mức độ ưu tiên', 'Completion rate by priority')}
      >
        {visibleRows.map((row, index) => {
          const y = 12 + index * rowHeight
          const [vi, en] = priorityLabels[row.priority]
          const rate = row.completionRate ?? 0
          return (
            <g key={row.priority}>
              <title>
                {t(vi, en)}: {row.completed}/{row.assigned} ·{' '}
                {formatPercent(row.completionRate, locale)}
              </title>
              <text x={left - 12} y={y + 16} textAnchor="end" className="performance-chart-label">
                {t(vi, en)}
              </text>
              <rect
                x={left}
                y={y}
                width={plotWidth}
                height="22"
                rx="6"
                className="performance-bar-track"
              />
              <rect
                x={left}
                y={y}
                width={(rate / 100) * plotWidth}
                height="22"
                rx="6"
                className={`performance-bar-fill is-${row.priority}`}
              />
              <text x={width - right + 12} y={y + 15} className="performance-chart-value">
                {formatPercent(row.completionRate, locale)}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function DeadlineDonut({
  onTime,
  late,
  rate,
  locale,
  t,
}: {
  onTime: number
  late: number
  rate: number | null
  locale: string
  t: Translation
}) {
  const total = onTime + late
  const radius = 52
  const circumference = 2 * Math.PI * radius
  const onTimeLength = total ? (onTime / total) * circumference : 0
  const lateLength = total ? (late / total) * circumference : 0
  return (
    <div className="performance-deadline-chart">
      <svg
        viewBox="0 0 150 150"
        role="img"
        aria-label={t('Tỷ lệ đúng hạn và trễ hạn', 'On-time and late completion')}
      >
        <circle cx="75" cy="75" r={radius} className="performance-donut-track" />
        {total > 0 && (
          <>
            <circle
              cx="75"
              cy="75"
              r={radius}
              className="performance-donut-ontime"
              strokeDasharray={`${onTimeLength} ${circumference}`}
              transform="rotate(-90 75 75)"
            >
              <title>
                {t('Đúng hạn', 'On time')}: {onTime}
              </title>
            </circle>
            <circle
              cx="75"
              cy="75"
              r={radius}
              className="performance-donut-late"
              strokeDasharray={`${lateLength} ${circumference}`}
              strokeDashoffset={-onTimeLength}
              transform="rotate(-90 75 75)"
            >
              <title>
                {t('Trễ hạn', 'Late')}: {late}
              </title>
            </circle>
          </>
        )}
        <text x="75" y="71" textAnchor="middle" className="performance-donut-value">
          {formatPercent(rate, locale)}
        </text>
        <text x="75" y="90" textAnchor="middle" className="performance-donut-caption">
          {t('đúng hạn', 'on time')}
        </text>
      </svg>
      <div className="performance-deadline-legend">
        <div
          title={t(
            'Hoàn thành không muộn hơn hạn được giao.',
            'Completed no later than the assigned deadline.',
          )}
        >
          <span className="performance-legend-dot is-ontime" />
          <span>{t('Đúng hạn', 'On time')}</span>
          <strong>
            {formatCount(onTime, locale)} ·{' '}
            {formatPercent(total ? (onTime / total) * 100 : null, locale)}
          </strong>
        </div>
        <div title={t('Hoàn thành sau hạn được giao.', 'Completed after the assigned deadline.')}>
          <span className="performance-legend-dot is-late" />
          <span>{t('Trễ hạn', 'Late')}</span>
          <strong>
            {formatCount(late, locale)} ·{' '}
            {formatPercent(total ? (late / total) * 100 : null, locale)}
          </strong>
        </div>
        <p>{t(`${total} lượt hoàn thành có hạn`, `${total} completed tasks with a deadline`)}</p>
      </div>
    </div>
  )
}

function MetricCard({
  title,
  value,
  caption,
  comparison,
  tooltip,
  icon: Icon,
  tone,
}: {
  title: string
  value: string
  caption: string
  comparison: MetricComparison
  tooltip: string
  icon: typeof Activity
  tone: 'violet' | 'green' | 'blue' | 'amber'
}) {
  const ChangeIcon =
    comparison.direction === 'up'
      ? TrendingUp
      : comparison.direction === 'down'
        ? TrendingDown
        : Info
  return (
    <article className={`performance-kpi tone-${tone}`} title={tooltip}>
      <div className="performance-kpi-top">
        <span className="performance-kpi-icon">
          <Icon size={17} />
        </span>
        <span className="performance-kpi-title">{title}</span>
        <Info size={14} className="performance-kpi-info" aria-label={tooltip} />
      </div>
      <strong className="performance-kpi-value">{value}</strong>
      <div className="performance-kpi-footer">
        <span>{caption}</span>
        <span className={`performance-kpi-change is-${comparison.tone}`}>
          <ChangeIcon size={12} />
          {comparison.label}
        </span>
      </div>
    </article>
  )
}

export default function PerformanceAnalytics({ employeeId }: { employeeId: string }) {
  const { t, locale } = useI18n()
  const [data, setData] = useState<EmployeePerformanceData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadToken, setReloadToken] = useState(0)
  const [preset, setPreset] = useState<PerformancePreset>('30d')
  const [range, setRange] = useState(() => rangeForPreset('30d'))
  const [compare, setCompare] = useState(true)
  const [granularity, setGranularity] = useState<PerformanceGranularity>('week')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void employeeOverviewService
      .getPerformanceAnalytics(employeeId)
      .then((result) => {
        if (active) setData(result)
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : t('Không thể tải dữ liệu hiệu suất.', 'Unable to load performance data.'),
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [employeeId, reloadToken, t])

  const validRange = isValidRange(range)
  const previousRange = useMemo(
    () => (compare && validRange ? previousPeriodRange(range) : null),
    [compare, range, validRange],
  )
  const currentMetrics = useMemo(
    () =>
      data && validRange ? summarizePerformance(data.jobs, data.completionEvents, range) : null,
    [data, range, validRange],
  )
  const previousMetrics = useMemo(
    () =>
      data && previousRange
        ? summarizePerformance(data.jobs, data.completionEvents, previousRange)
        : null,
    [data, previousRange],
  )
  const trend = useMemo(
    () =>
      data && validRange
        ? buildPerformanceTrend(data.completionEvents, range, previousRange, granularity, locale)
        : [],
    [data, granularity, locale, previousRange, range, validRange],
  )
  const priorityRows = useMemo(
    () => (data && validRange ? summarizePriorityPerformance(data.jobs, range) : []),
    [data, range, validRange],
  )

  const updatePreset = (nextPreset: PerformancePreset) => {
    setPreset(nextPreset)
    if (nextPreset === 'custom') return
    const nextRange = rangeForPreset(nextPreset)
    setRange(nextRange)
    setGranularity(nextPreset === '7d' ? 'day' : nextPreset === '90d' ? 'month' : 'week')
  }

  const updateRange = (field: 'from' | 'to', value: string) => {
    setRange((current) => ({ ...current, [field]: value }))
  }

  const selectedPresetLabel =
    preset === '7d'
      ? t('7 ngày', '7 days')
      : preset === '30d'
        ? t('30 ngày', '30 days')
        : preset === '90d'
          ? t('90 ngày', '90 days')
          : t('Tùy chỉnh', 'Custom')

  if (loading && !data)
    return (
      <section className="employee-profile-card employee-profile-performance">
        <div className="performance-loading" role="status">
          <RefreshCw size={17} className="spin" />
          {t('Đang tải phân tích hiệu suất…', 'Loading performance analytics…')}
        </div>
      </section>
    )

  return (
    <section className="employee-profile-card employee-profile-performance">
      <div className="employee-profile-section-heading performance-heading">
        <div>
          <span className="employee-profile-section-icon">
            <Activity size={16} />
          </span>
          <div>
            <h2>{t('Hiệu suất nhân viên', 'Performance analytics')}</h2>
            <p>
              {t(
                'Phân tích công việc dựa trên dữ liệu và nhật ký hệ thống.',
                'Work performance from recorded system data.',
              )}
            </p>
          </div>
        </div>
        {data && (
          <span className="performance-data-count">
            {formatCount(data.jobs.length, locale)} {t('công việc', 'jobs')}
          </span>
        )}
      </div>

      <div className="performance-toolbar">
        <div
          className="performance-range-options"
          role="group"
          aria-label={t('Khoảng thời gian', 'Time range')}
        >
          {(['7d', '30d', '90d', 'custom'] as const).map((value) => (
            <button
              type="button"
              key={value}
              className={preset === value ? 'is-active' : ''}
              aria-pressed={preset === value}
              onClick={() => updatePreset(value)}
            >
              {value === '7d'
                ? t('7 ngày', '7 days')
                : value === '30d'
                  ? t('30 ngày', '30 days')
                  : value === '90d'
                    ? t('90 ngày', '90 days')
                    : t('Tùy chỉnh', 'Custom')}
            </button>
          ))}
        </div>
        {preset === 'custom' && (
          <div className="performance-custom-range">
            <label>
              <span>{t('Từ ngày', 'From')}</span>
              <input
                type="date"
                aria-label={t('Từ ngày', 'From date')}
                value={range.from}
                onChange={(event) => updateRange('from', event.currentTarget.value)}
              />
            </label>
            <label>
              <span>{t('Đến ngày', 'To')}</span>
              <input
                type="date"
                aria-label={t('Đến ngày', 'To date')}
                value={range.to}
                onChange={(event) => updateRange('to', event.currentTarget.value)}
              />
            </label>
          </div>
        )}
        <label className="performance-compare-toggle">
          <input
            type="checkbox"
            checked={compare}
            onChange={(event) => setCompare(event.currentTarget.checked)}
          />
          <span>{t('So sánh kỳ trước', 'Compare previous period')}</span>
        </label>
      </div>

      {!validRange && (
        <div className="performance-inline-alert" role="alert">
          {t('Vui lòng chọn khoảng ngày hợp lệ.', 'Select a valid date range.')}
        </div>
      )}
      {error && (
        <div className="performance-inline-alert" role="alert">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => {
              setReloadToken((token) => token + 1)
            }}
          >
            {t('Thử lại', 'Retry')}
          </button>
        </div>
      )}

      {validRange && currentMetrics && (
        <>
          <div className="performance-selected-period">
            <CalendarDays size={14} />
            <span>
              {selectedPresetLabel}: {formatRange(range, locale)}
            </span>
            {compare && previousRange && (
              <small>
                {t('Kỳ trước', 'Previous')}: {formatRange(previousRange, locale)}
              </small>
            )}
          </div>

          <div className="performance-kpi-grid">
            <MetricCard
              title={t('Tỷ lệ hoàn thành', 'Completion rate')}
              value={formatPercent(currentMetrics.completionRate, locale)}
              caption={t(
                `${formatCount(currentMetrics.completed, locale)} / ${formatCount(currentMetrics.assigned, locale)} công việc tạo trong kỳ`,
                `${formatCount(currentMetrics.completed, locale)} / ${formatCount(currentMetrics.assigned, locale)} jobs created in period`,
              )}
              comparison={metricChange(
                currentMetrics.completionRate,
                previousMetrics?.completionRate ?? null,
                'percentagePoints',
                locale,
                t,
                compare,
              )}
              tooltip={t(
                'Tỷ lệ = công việc tạo trong kỳ hiện có trạng thái Hoàn thành / tổng công việc tạo trong kỳ. Không phụ thuộc sự kiện lịch sử.',
                'Rate = jobs created in the period currently marked Completed / all jobs created in the period. Does not depend on audit history.',
              )}
              icon={CheckCircle2}
              tone="violet"
            />
            <MetricCard
              title={t('Hoàn thành đúng hạn', 'On-time completion')}
              value={formatPercent(currentMetrics.onTimeRate, locale)}
              caption={t(
                `${formatCount(currentMetrics.onTime, locale)} đúng hạn · ${formatCount(currentMetrics.late, locale)} trễ`,
                `${formatCount(currentMetrics.onTime, locale)} on time · ${formatCount(currentMetrics.late, locale)} late`,
              )}
              comparison={metricChange(
                currentMetrics.onTimeRate,
                previousMetrics?.onTimeRate ?? null,
                'percentagePoints',
                locale,
                t,
                compare,
              )}
              tooltip={t(
                'Tính trên các lượt chuyển sang Hoàn thành trong kỳ có hạn kế hoạch: đúng hạn nếu thời điểm audit không muộn hơn hạn.',
                'Among audited completion transitions in the period with a plan deadline: on time means the transition timestamp is no later than the deadline.',
              )}
              icon={CalendarDays}
              tone="green"
            />
            <MetricCard
              title={t('Thời gian xử lý trung bình', 'Average processing time')}
              value={formatDuration(currentMetrics.averageDurationMs, locale)}
              caption={t(
                `${formatCount(currentMetrics.completedEvents, locale)} lượt hoàn thành có lịch sử`,
                `${formatCount(currentMetrics.completedEvents, locale)} audited completion events`,
              )}
              comparison={metricChange(
                currentMetrics.averageDurationMs,
                previousMetrics?.averageDurationMs ?? null,
                'duration',
                locale,
                t,
                compare,
              )}
              tooltip={t(
                'Thời gian từ lúc giao việc (hoặc mở lại sau khi hoàn thành) đến lúc nhật ký ghi nhận chuyển trạng thái sang Hoàn thành.',
                'Elapsed time from job creation (or reopening after completion) to the audited transition into Completed.',
              )}
              icon={Clock3}
              tone="blue"
            />
            <MetricCard
              title={t('Công việc tạo trong kỳ', 'Jobs created in period')}
              value={formatCount(currentMetrics.assigned, locale)}
              caption={t(
                `${formatCount(currentMetrics.completed, locale)} đang ở trạng thái hoàn thành`,
                `${formatCount(currentMetrics.completed, locale)} currently completed`,
              )}
              comparison={metricChange(
                currentMetrics.assigned,
                previousMetrics?.assigned ?? null,
                'percent',
                locale,
                t,
                compare,
              )}
              tooltip={t(
                'Đếm công việc theo createdAt và trạng thái hiện tại; công việc chuyển trạng thái nhiều lần chỉ được tính một lần trong KPI này.',
                'Counts jobs by createdAt and current status; a job with multiple status transitions is counted once in this KPI.',
              )}
              icon={Activity}
              tone="amber"
            />
          </div>

          <div className="performance-chart-grid">
            <section className="performance-chart-card performance-chart-card-wide">
              <header>
                <div>
                  <h3>{t('Xu hướng năng suất', 'Productivity trend')}</h3>
                  <p>
                    {t(
                      'Số lượt chuyển sang Hoàn thành theo thời gian.',
                      'Audited transitions into Completed over time.',
                    )}
                  </p>
                </div>
                <select
                  aria-label={t('Độ chi tiết biểu đồ', 'Chart granularity')}
                  value={granularity}
                  onChange={(event) =>
                    setGranularity(event.currentTarget.value as PerformanceGranularity)
                  }
                >
                  <option value="day">{t('Theo ngày', 'Daily')}</option>
                  <option value="week">{t('Theo tuần', 'Weekly')}</option>
                  <option value="month">{t('Theo tháng', 'Monthly')}</option>
                </select>
              </header>
              <div className="performance-chart-legend">
                <span>
                  <i className="is-current" />
                  {t('Kỳ hiện tại', 'Current period')}
                </span>
                {compare && (
                  <span>
                    <i className="is-previous" />
                    {t('Kỳ trước', 'Previous period')}
                  </span>
                )}
              </div>
              {trend.some((point) => point.current > 0 || (point.previous ?? 0) > 0) ? (
                <LineChart points={trend} compare={compare} locale={locale} t={t} />
              ) : (
                <div className="performance-chart-empty">
                  {t(
                    'Không có sự kiện hoàn thành trong khoảng thời gian này.',
                    'No completion events in this date range.',
                  )}
                </div>
              )}
            </section>

            <section className="performance-chart-card">
              <header>
                <div>
                  <h3>{t('Đúng hạn & trễ hạn', 'On time & late')}</h3>
                  <p>
                    {t(
                      'Chỉ tính lượt hoàn thành có hạn kế hoạch.',
                      'Only completed work with a plan deadline.',
                    )}
                  </p>
                </div>
              </header>
              {currentMetrics.deadlineEvents ? (
                <DeadlineDonut
                  onTime={currentMetrics.onTime}
                  late={currentMetrics.late}
                  rate={currentMetrics.onTimeRate}
                  locale={locale}
                  t={t}
                />
              ) : (
                <div className="performance-chart-empty">
                  {t(
                    'Chưa có công việc hoàn thành có hạn trong kỳ.',
                    'No completed work with a deadline in this period.',
                  )}
                </div>
              )}
            </section>

            <section className="performance-chart-card">
              <header>
                <div>
                  <h3>{t('Hiệu suất theo mức độ ưu tiên', 'Performance by priority')}</h3>
                  <p>
                    {t(
                      'Tỷ lệ hoàn thành hiện tại của công việc tạo trong kỳ.',
                      'Current completion rate of work created in the selected period.',
                    )}
                  </p>
                </div>
              </header>
              <PriorityBarChart rows={priorityRows} locale={locale} t={t} />
              <p className="performance-chart-note">
                {t(
                  'Mức ưu tiên chỉ được đọc từ metadata.priority có giá trị low, normal, high hoặc urgent; các công việc khác nằm trong “Chưa phân loại”.',
                  'Priority is read only from metadata.priority values low, normal, high, or urgent; all other jobs are grouped as “Unclassified”.',
                )}
              </p>
            </section>
          </div>

          <section
            className="performance-duration-strip"
            aria-label={t('Thời gian xử lý', 'Processing duration')}
          >
            <div>
              <span>{t('Nhanh nhất', 'Fastest')}</span>
              <strong>{formatDuration(currentMetrics.fastestDurationMs, locale)}</strong>
            </div>
            <div>
              <span>{t('Trung bình', 'Average')}</span>
              <strong>{formatDuration(currentMetrics.averageDurationMs, locale)}</strong>
            </div>
            <div>
              <span>{t('Lâu nhất', 'Longest')}</span>
              <strong>{formatDuration(currentMetrics.longestDurationMs, locale)}</strong>
            </div>
          </section>

          <details className="performance-definitions">
            <summary>
              <Info size={14} />
              {t('Định nghĩa & phạm vi dữ liệu', 'Metric definitions & data coverage')}
            </summary>
            <ul>
              <li>
                {t(
                  'Tỷ lệ hoàn thành dùng nhóm công việc được tạo trong kỳ và trạng thái hiện tại.',
                  'Completion rate uses jobs created in the period and their current status.',
                )}
              </li>
              <li>
                {t(
                  'Đúng hạn, trễ hạn và xu hướng dùng thời điểm chuyển trạng thái trong audit log; không suy ra thời điểm từ updatedAt.',
                  'On-time, late, and trend metrics use audited status transitions; they do not infer completion time from updatedAt.',
                )}
              </li>
              <li>
                {t(
                  'Công việc thiếu hạn kế hoạch không tham gia tỷ lệ đúng hạn. Lịch sử hoàn thành không có audit event không tham gia thời gian xử lý.',
                  'Jobs without a plan deadline are excluded from on-time rates. Completions without an audit event are excluded from processing duration.',
                )}
              </li>
              <li>
                {t(
                  'So sánh kỳ trước dùng khoảng thời gian liền trước có cùng số ngày. Mức ưu tiên không được tự suy diễn nếu metadata thiếu.',
                  'Previous-period comparison uses the immediately preceding range of equal length. Priority is never inferred when metadata is missing.',
                )}
              </li>
            </ul>
          </details>
        </>
      )}
    </section>
  )
}
