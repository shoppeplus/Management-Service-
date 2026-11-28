import type { LucideIcon } from 'lucide-react'
import type { OperationsData, OrderStatus } from '../../modules/operations/types'
import type { InboxData } from '../../types/inbox'
import type { DashboardData } from '../../lib/dashboardMetrics'

export function isInPeriod(value: string, start: number, end: number) {
  const time = Date.parse(value)
  return Number.isFinite(time) && time >= start && time <= end
}

export function isValidOrderValue(status: OrderStatus) {
  return status !== 'cancelled' && status !== 'returned'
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

export function Metric({
  title,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  title: string
  value: string
  detail: string
  icon: LucideIcon
  tone: 'purple' | 'blue' | 'green' | 'amber'
}) {
  return (
    <article className="dashboard-metric">
      <div className="dashboard-metric-heading">
        <span>{title}</span>
        <span className={`dashboard-icon dashboard-tone-${tone}`}>
          <Icon size={18} />
        </span>
      </div>
      <strong className="dashboard-metric-value">{value}</strong>
      <p>{detail}</p>
    </article>
  )
}
