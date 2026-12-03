import type { EmployeeCompletionEvent, EmployeePerformanceJob, EmployeeWorkPriority } from './types'

export type PerformancePreset = '7d' | '30d' | '90d' | 'custom'
export type PerformanceGranularity = 'day' | 'week' | 'month'

export interface PerformanceDateRange {
  from: string
  to: string
}

export interface PerformanceMetrics {
  assigned: number
  completed: number
  completionRate: number | null
  completedEvents: number
  deadlineEvents: number
  onTime: number
  late: number
  onTimeRate: number | null
  averageDurationMs: number | null
  fastestDurationMs: number | null
  longestDurationMs: number | null
}

export interface PriorityPerformance {
  priority: EmployeeWorkPriority | 'unclassified'
  assigned: number
  completed: number
  completionRate: number | null
}

export interface TrendBucket {
  label: string
  from: string
  to: string
}

export interface PerformanceTrendPoint {
  label: string
  current: number
  previous: number | null
  currentRange: TrendBucket
  previousRange: TrendBucket | null
}

const dayMilliseconds = 24 * 60 * 60 * 1000
const priorities: (EmployeeWorkPriority | 'unclassified')[] = [
  'urgent',
  'high',
  'normal',
  'low',
  'unclassified',
]

function utcDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isNaN(date.getTime()) ? null : date
}

function dateKey(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10)
}

function addDays(value: string, days: number) {
  const date = utcDate(value)
  if (!date) return ''
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function dateInRange(value: string | null, range: PerformanceDateRange) {
  const key = value ? dateKey(value) : null
  return Boolean(key && key >= range.from && key <= range.to)
}

function percentage(numerator: number, denominator: number) {
  return denominator ? Math.round((numerator / denominator) * 1000) / 10 : null
}

function jobPriority(job: EmployeePerformanceJob) {
  return job.priority ?? 'unclassified'
}

function durationValues(events: EmployeeCompletionEvent[]) {
  return events
    .map((event) => event.durationMs)
    .filter((duration): duration is number => duration !== null && duration >= 0)
}

export function rangeForPreset(
  preset: Exclude<PerformancePreset, 'custom'>,
  now = new Date(),
): PerformanceDateRange {
  const to = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const days = Number.parseInt(preset, 10)
  return { from: addDays(to, 1 - days), to }
}

export function previousPeriodRange(range: PerformanceDateRange): PerformanceDateRange | null {
  const from = utcDate(range.from)
  const to = utcDate(range.to)
  if (!from || !to || from > to) return null
  const days = Math.floor((to.getTime() - from.getTime()) / dayMilliseconds) + 1
  const previousTo = addDays(range.from, -1)
  return { from: addDays(previousTo, 1 - days), to: previousTo }
}

export function summarizePerformance(
  jobs: EmployeePerformanceJob[],
  completionEvents: EmployeeCompletionEvent[],
  range: PerformanceDateRange,
): PerformanceMetrics {
  const cohort = jobs.filter((job) => dateInRange(job.createdAt, range))
  const completions = completionEvents.filter((event) => dateInRange(event.completedAt, range))
  const deadlineCompletions = completions.filter((event) => event.dueAt !== null)
  const onTime = deadlineCompletions.filter((event) => {
    const completedAt = Date.parse(event.completedAt)
    const dueAt = event.dueAt ? Date.parse(event.dueAt) : Number.NaN
    return Number.isFinite(completedAt) && Number.isFinite(dueAt) && completedAt <= dueAt
  }).length
  const durations = durationValues(completions)

  return {
    assigned: cohort.length,
    completed: cohort.filter((job) => job.status === 'completed').length,
    completionRate: percentage(
      cohort.filter((job) => job.status === 'completed').length,
      cohort.length,
    ),
    completedEvents: completions.length,
    deadlineEvents: deadlineCompletions.length,
    onTime,
    late: deadlineCompletions.length - onTime,
    onTimeRate: percentage(onTime, deadlineCompletions.length),
    averageDurationMs: durations.length
      ? durations.reduce((total, duration) => total + duration, 0) / durations.length
      : null,
    fastestDurationMs: durations.length ? Math.min(...durations) : null,
    longestDurationMs: durations.length ? Math.max(...durations) : null,
  }
}

export function summarizePriorityPerformance(
  jobs: EmployeePerformanceJob[],
  range: PerformanceDateRange,
): PriorityPerformance[] {
  const cohort = jobs.filter((job) => dateInRange(job.createdAt, range))
  return priorities.map((priority) => {
    const matching = cohort.filter((job) => jobPriority(job) === priority)
    const completed = matching.filter((job) => job.status === 'completed').length
    return {
      priority,
      assigned: matching.length,
      completed,
      completionRate: percentage(completed, matching.length),
    }
  })
}

function monthBucket(
  year: number,
  month: number,
  range: PerformanceDateRange,
  locale: string,
): TrendBucket {
  const monthStart = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10)
  const monthEnd = new Date(Date.UTC(year, month + 1, 0)).toISOString().slice(0, 10)
  const from = monthStart < range.from ? range.from : monthStart
  const to = monthEnd > range.to ? range.to : monthEnd
  const date = new Date(Date.UTC(year, month, 1))
  return {
    label: date.toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-GB', { month: 'short' }),
    from,
    to,
  }
}

function trendBuckets(
  range: PerformanceDateRange,
  granularity: PerformanceGranularity,
  locale: string,
): TrendBucket[] {
  const start = utcDate(range.from)
  const end = utcDate(range.to)
  if (!start || !end || start > end) return []

  if (granularity === 'month') {
    const buckets: TrendBucket[] = []
    let year = start.getUTCFullYear()
    let month = start.getUTCMonth()
    while (Date.UTC(year, month, 1) <= end.getTime()) {
      buckets.push(monthBucket(year, month, range, locale))
      month += 1
      if (month > 11) {
        month = 0
        year += 1
      }
    }
    return buckets
  }

  const step = granularity === 'week' ? 7 : 1
  const buckets: TrendBucket[] = []
  for (let from = range.from, index = 1; from <= range.to; from = addDays(from, step), index += 1) {
    const to = addDays(from, step - 1)
    buckets.push({
      label:
        granularity === 'week'
          ? locale === 'vi'
            ? `Tuần ${index}`
            : `W${index}`
          : new Date(`${from}T00:00:00.000Z`).toLocaleDateString(
              locale === 'vi' ? 'vi-VN' : 'en-GB',
              {
                day: 'numeric',
                month: 'short',
              },
            ),
      from,
      to: to > range.to ? range.to : to,
    })
  }
  return buckets
}

function countEventsInBuckets(events: EmployeeCompletionEvent[], buckets: TrendBucket[]) {
  return buckets.map(
    (bucket) => events.filter((event) => dateInRange(event.completedAt, bucket)).length,
  )
}

export function buildPerformanceTrend(
  events: EmployeeCompletionEvent[],
  range: PerformanceDateRange,
  previousRange: PerformanceDateRange | null,
  granularity: PerformanceGranularity,
  locale = 'en',
): PerformanceTrendPoint[] {
  const currentBuckets = trendBuckets(range, granularity, locale)
  const currentEvents = events.filter((event) => dateInRange(event.completedAt, range))
  const currentCounts = countEventsInBuckets(currentEvents, currentBuckets)
  const previousBuckets = previousRange ? trendBuckets(previousRange, granularity, locale) : []
  const previousEvents = previousRange
    ? events.filter((event) => dateInRange(event.completedAt, previousRange))
    : []
  const previousCounts = countEventsInBuckets(previousEvents, previousBuckets)

  return currentBuckets.map((bucket, index) => ({
    label: bucket.label,
    current: currentCounts[index],
    previous: previousRange && index < previousCounts.length ? previousCounts[index] : null,
    currentRange: bucket,
    previousRange: previousBuckets[index] ?? null,
  }))
}

export function formatDuration(durationMs: number | null, locale: string) {
  if (durationMs === null || !Number.isFinite(durationMs) || durationMs < 0) return '—'
  const minutes = Math.round(durationMs / 60_000)
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (locale === 'vi')
    return hours ? `${hours} giờ ${remainingMinutes} phút` : `${remainingMinutes} phút`
  return hours ? `${hours}h ${remainingMinutes}m` : `${remainingMinutes}m`
}

export function percentageChange(current: number | null, previous: number | null) {
  if (current === null || previous === null) return null
  if (previous === 0) return current === 0 ? 0 : null
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10
}
