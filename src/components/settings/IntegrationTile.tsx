import { ChevronRight } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useI18n } from '../../i18n'

interface Props {
  title: string
  description: string
  icon: LucideIcon
  tone: 'ai' | 'marketplace' | 'messaging' | 'other'
  status: ReactNode
  onSelect: () => void
}

export default function IntegrationTile({
  title,
  description,
  icon: Icon,
  tone,
  status,
  onSelect,
}: Props) {
  const { t } = useI18n()
  return (
    <button
      type="button"
      className="integration-tile"
      aria-label={t(`Mở cấu hình ${title}`, `Configure ${title}`)}
      onClick={onSelect}
    >
      <span className={`integration-section-icon ${tone}`}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="integration-tile-copy">
        <strong>{title}</strong>
        <small>{description}</small>
        <span className="integration-tile-status">{status}</span>
      </span>
      <ChevronRight size={16} aria-hidden="true" />
    </button>
  )
}
