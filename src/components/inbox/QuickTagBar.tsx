import { Tag } from 'lucide-react'
import { QUICK_TAGS } from '../../modules/inbox/domain'
import { useI18n } from '../../i18n'

interface QuickTagBarProps {
  tags: string[]
  disabled: boolean
  onToggle: (tag: string) => void
}

export function QuickTagBar({ tags, disabled, onToggle }: QuickTagBarProps) {
  const { t } = useI18n()
  return (
    <div className="quick-tag-bar" aria-label={t('Thẻ nhanh', 'Quick tags')}>
      <span className="quick-tag-label">
        <Tag size={13} />
        {t('Thẻ', 'Tags')}
      </span>
      {QUICK_TAGS.map((tag) => {
        const active = tags.some((current) => current.toLowerCase() === tag.toLowerCase())
        return (
          <button
            key={tag}
            type="button"
            className={`quick-tag ${active ? 'is-active' : ''}`}
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onToggle(tag)}
          >
            {tag}
          </button>
        )
      })}
    </div>
  )
}
