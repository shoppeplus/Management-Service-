import type { LucideIcon } from 'lucide-react'
import { DASH, DASH_TONES } from '../dashboardShellClasses'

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
    <article className={DASH.metric}>
      <div className={DASH.metricHeading}>
        <span>{title}</span>
        <span className={`${DASH.metricIcon} ${DASH_TONES[tone]}`}>
          <Icon size={18} />
        </span>
      </div>
      <strong className={DASH.metricValue}>{value}</strong>
      <p>{detail}</p>
    </article>
  )
}
