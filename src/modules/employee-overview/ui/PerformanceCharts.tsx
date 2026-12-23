import { useEffect, useRef, useState } from 'react'
import { Activity, Info, TrendingDown, TrendingUp } from 'lucide-react'
import { summarizePriorityPerformance } from '../performance'
import type { PerformanceTrendPoint } from '../performance'
import {
  type Translation,
  type MetricComparison,
  priorityLabels,
  formatCount,
  formatPercent,
  dayRangeLabel,
} from './performanceDisplay'
import { PERF, PERF_BAR_FILLS, PERF_CHANGE_TONES, PERF_KPI_TONES } from './performanceClasses'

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

export function LineChart({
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
    <div className={PERF.chartScroll} ref={chart.containerRef}>
      <svg
        className="block h-auto w-auto min-w-[600px] overflow-visible"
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
                className="stroke-[#edf0f5] stroke-1"
              />
              <text
                x={left - 10}
                y={lineY + 4}
                textAnchor="end"
                className="fill-[#8994a6] text-[10px]"
              >
                {value}
              </text>
            </g>
          )
        })}
        <polyline
          points={currentPoints}
          className="fill-none stroke-[#6558d2] stroke-[2.5] [stroke-linecap:round] [stroke-linejoin:round]"
        />
        {compare && previousPoints && (
          <polyline
            points={previousPoints}
            strokeDasharray="6 5"
            className="fill-none stroke-[#a7afbd] stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
          />
        )}
        {points.map((point, index) => (
          <g key={`${point.currentRange.from}-${index}`}>
            <circle
              cx={x(index)}
              cy={y(point.current)}
              r="4"
              className="fill-white stroke-[#6558d2] stroke-2"
            >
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
                className="fill-white stroke-[#a7afbd] stroke-2"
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
                className="fill-[#8994a6] text-[10px]"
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

export function PriorityBarChart({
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
      <div className={PERF.chartScroll} ref={chart.containerRef}>
        <div className={PERF.chartEmpty}>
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
    <div className={PERF.chartScroll} ref={chart.containerRef}>
      <svg
        className="block h-auto w-auto min-w-0 overflow-visible"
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
              <text
                x={left - 12}
                y={y + 16}
                textAnchor="end"
                className="fill-[#536176] text-[10px]"
              >
                {t(vi, en)}
              </text>
              <rect
                x={left}
                y={y}
                width={plotWidth}
                height="22"
                rx="6"
                className="fill-[#f0f2f7]"
              />
              <rect
                x={left}
                y={y}
                width={(rate / 100) * plotWidth}
                height="22"
                rx="6"
                className={PERF_BAR_FILLS[row.priority] ?? 'fill-[#6a5ed0]'}
              />
              <text
                x={width - right + 12}
                y={y + 15}
                className="fill-[#536176] text-[10px] font-bold"
              >
                {formatPercent(row.completionRate, locale)}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function DeadlineDonut({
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
    <div className={PERF.deadlineChart}>
      <svg
        viewBox="0 0 150 150"
        role="img"
        aria-label={t('Tỷ lệ đúng hạn và trễ hạn', 'On-time and late completion')}
      >
        <circle cx="75" cy="75" r={radius} className="fill-none stroke-[#edf0f5] stroke-[13]" />
        {total > 0 && (
          <>
            <circle
              cx="75"
              cy="75"
              r={radius}
              className="fill-none stroke-[#21a67a] stroke-[13]"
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
              className="fill-none stroke-[#e26b62] stroke-[13]"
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
        <text x="75" y="71" textAnchor="middle" className="fill-[#263248] text-[21px] font-[750]">
          {formatPercent(rate, locale)}
        </text>
        <text x="75" y="90" textAnchor="middle" className="fill-[#8994a6] text-[9px]">
          {t('đúng hạn', 'on time')}
        </text>
      </svg>
      <div className={PERF.deadlineLegend}>
        <div
          title={t(
            'Hoàn thành không muộn hơn hạn được giao.',
            'Completed no later than the assigned deadline.',
          )}
        >
          <span className="size-2 rounded-full bg-[#21a67a]" />
          <span>{t('Đúng hạn', 'On time')}</span>
          <strong>
            {formatCount(onTime, locale)} ·{' '}
            {formatPercent(total ? (onTime / total) * 100 : null, locale)}
          </strong>
        </div>
        <div title={t('Hoàn thành sau hạn được giao.', 'Completed after the assigned deadline.')}>
          <span className="size-2 rounded-full bg-[#e26b62]" />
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

export function MetricCard({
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
    <article className={PERF.kpi} title={tooltip}>
      <div className={PERF.kpiTop}>
        <span className={`${PERF.kpiIcon} ${PERF_KPI_TONES[tone]}`}>
          <Icon size={17} />
        </span>
        <span className={PERF.kpiTitle}>{title}</span>
        <Info size={14} className="shrink-0 cursor-help text-[#9aa3b2]" aria-label={tooltip} />
      </div>
      <strong className={PERF.kpiValue}>{value}</strong>
      <div className={PERF.kpiFooter}>
        <span>{caption}</span>
        <span className={`${PERF.kpiChange} ${PERF_CHANGE_TONES[comparison.tone] ?? ''}`}>
          <ChangeIcon size={12} />
          {comparison.label}
        </span>
      </div>
    </article>
  )
}
