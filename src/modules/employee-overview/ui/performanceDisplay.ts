import type { EmployeeWorkPriority } from '../types'
import { percentageChange } from '../performance'
import type { PerformanceDateRange } from '../performance'

export type Translation = (vi: string, en: string) => string
export type MetricComparison = {
  label: string
  tone: 'neutral' | 'positive' | 'negative'
  direction?: 'up' | 'down'
}

export const priorityLabels: Record<EmployeeWorkPriority | 'unclassified', [string, string]> = {
  urgent: ['Khẩn cấp', 'Urgent'],
  high: ['Cao', 'High'],
  normal: ['Bình thường', 'Normal'],
  low: ['Thấp', 'Low'],
  unclassified: ['Chưa phân loại', 'Unclassified'],
}

export function isValidRange(range: PerformanceDateRange) {
  const validDate = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(`${value}T00:00:00.000Z`)
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  }
  return validDate(range.from) && validDate(range.to) && range.from <= range.to
}

export function formatPercent(value: number | null, locale: string) {
  if (value === null) return '—'
  return `${new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    maximumFractionDigits: 1,
  }).format(value)}%`
}

export function formatCount(value: number, locale: string) {
  return value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')
}

export function formatRange(range: PerformanceDateRange, locale: string) {
  const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }
  const language = locale === 'vi' ? 'vi-VN' : 'en-GB'
  const from = new Date(`${range.from}T00:00:00.000Z`).toLocaleDateString(language, options)
  const to = new Date(`${range.to}T00:00:00.000Z`).toLocaleDateString(language, {
    ...options,
    year: 'numeric',
  })
  return `${from} – ${to}`
}

export function metricChange(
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

export function dayRangeLabel(from: string, to: string, locale: string) {
  return formatRange({ from, to }, locale)
}
