import type { LucideIcon } from 'lucide-react'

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
