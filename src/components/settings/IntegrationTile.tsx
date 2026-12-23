import { ChevronRight } from 'lucide-react'
import { useId } from 'react'
import type { ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { INT, sectionIconClass } from './integrations/classes'

export type IntegrationTone =
  'ai' | 'messaging' | 'other' | `channel-brand-${'shopee' | 'lazada' | 'tiktok'}`

interface Props {
  title: string
  description: string
  icon: ReactNode
  restoreFocus: boolean
  tone: IntegrationTone
  status: ReactNode
  onSelect: () => void
}

export default function IntegrationTile({
  title,
  description,
  icon,
  restoreFocus,
  tone,
  status,
  onSelect,
}: Props) {
  const { t } = useI18n()
  const statusId = useId()
  return (
    <button
      type="button"
      className={INT.tile}
      autoFocus={restoreFocus}
      aria-describedby={statusId}
      aria-label={t(`Mở cấu hình ${title}`, `Configure ${title}`)}
      onClick={onSelect}
    >
      <span className={sectionIconClass(tone, '@max-[480px]:[grid-area:1/1/3]')} aria-hidden="true">
        {icon}
      </span>
      <span className={INT.tileCopy}>
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
      <span id={statusId} className={INT.tileStatus}>
        {status}
      </span>
      <ChevronRight size={16} aria-hidden="true" />
    </button>
  )
}
