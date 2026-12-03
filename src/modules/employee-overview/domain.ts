import type { PlanPeriodType } from './types'

const localDateString = (date: Date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function periodStartFor(periodType: PlanPeriodType, value = new Date()): string {
  const date = new Date(value.getFullYear(), value.getMonth(), value.getDate())
  if (periodType === 'month') {
    date.setDate(1)
  } else {
    const daysSinceMonday = (date.getDay() + 6) % 7
    date.setDate(date.getDate() - daysSinceMonday)
  }
  return localDateString(date)
}

export function shiftPeriod(periodType: PlanPeriodType, periodStart: string, offset: number) {
  const [year, month, day] = periodStart.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (periodType === 'week') date.setDate(date.getDate() + offset * 7)
  else date.setMonth(date.getMonth() + offset)
  return periodStartFor(periodType, date)
}

export function periodEndFor(periodType: PlanPeriodType, periodStart: string): string {
  const [year, month, day] = periodStart.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (periodType === 'week') date.setDate(date.getDate() + 6)
  else date.setMonth(date.getMonth() + 1, 0)
  return localDateString(date)
}

export function completionPercentage(completed: number, total: number) {
  return total > 0 ? Math.round((completed * 100) / total) : 0
}
