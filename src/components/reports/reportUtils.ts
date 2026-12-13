import type { OperationsData, OrderStatus } from '../../types/operations'
import type { InboxData, Message } from '../../types/inbox'
import type { DashboardData } from '../../lib/dashboardMetrics'

export function isInPeriod(value: string, start: number, end: number) {
  const time = Date.parse(value)
  return Number.isFinite(time) && time >= start && time <= end
}

export function isValidOrderValue(status: OrderStatus) {
  return status !== 'cancelled' && status !== 'returned'
}

export function isConfirmedOutgoingMessage(message: Pick<Message, 'type' | 'deliveryStatus'>) {
  return (
    message.type === 'outgoing' &&
    message.deliveryStatus !== 'pending' &&
    message.deliveryStatus !== 'failed'
  )
}

export function formatDuration(minutes: number, t: (vi: string, en: string) => string) {
  const rounded = Math.max(0, Math.round(minutes))
  if (rounded < 60) return `${rounded} ${t('phút', 'min')}`
  const hours = Math.floor(rounded / 60)
  const remainder = rounded % 60
  return remainder > 0
    ? `${hours} ${t('giờ', 'hr')} ${remainder} ${t('phút', 'min')}`
    : `${hours} ${t('giờ', 'hr')}`
}

export interface AdminReportProps {
  inbox: InboxData
  data: OperationsData
  overview: DashboardData
  now: Date
}
