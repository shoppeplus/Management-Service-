import { periodEndFor } from '../domain'
import type { PlanPeriodType } from './plan-ui-types'
export type { AvailableJobView } from './plan-ui-types'

export const statusNames: Record<string, [string, string]> = {
  pending: ['Chờ xử lý', 'Pending'],
  in_progress: ['Đang thực hiện', 'In progress'],
  completed: ['Hoàn thành', 'Completed'],
  failed: ['Thất bại', 'Failed'],
}

export const priorityNames: Record<string, [string, string]> = {
  low: ['Thấp', 'Low'],
  normal: ['Thường', 'Normal'],
  high: ['Cao', 'High'],
  urgent: ['Khẩn cấp', 'Urgent'],
}

export function displayDate(value: string, locale: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString(
    locale === 'vi' ? 'vi-VN' : 'en-GB',
    { day: '2-digit', month: 'short', year: 'numeric' },
  )
}

export function dueDateForPeriod(type: PlanPeriodType, start: string) {
  return periodEndFor(type, start)
}

export function initialsFor(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
}

export function isOverdue(task: { status: string; dueAt: string | null }) {
  if (task.status === 'completed' || !task.dueAt) return false
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return task.dueAt.slice(0, 10) < today
}

export function errorText(cause: unknown, fallback: string) {
  return cause instanceof Error ? cause.message : fallback
}
