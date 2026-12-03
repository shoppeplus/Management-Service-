import type { PlanPeriodType } from '../employee-overview/types'

const dateOnly = (value: Date) => {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function periodStartFor(type: PlanPeriodType, from = new Date()) {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  if (type === 'month') {
    date.setDate(1)
  } else {
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  }
  return dateOnly(date)
}

export function periodEndFor(type: PlanPeriodType, start: string) {
  const [year, month, day] = start.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (type === 'week') date.setDate(date.getDate() + 6)
  else date.setMonth(date.getMonth() + 1, 0)
  return dateOnly(date)
}

export function shiftPeriod(type: PlanPeriodType, start: string, offset: number) {
  const [year, month, day] = start.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (type === 'week') date.setDate(date.getDate() + offset * 7)
  else date.setMonth(date.getMonth() + offset)
  return periodStartFor(type, date)
}
