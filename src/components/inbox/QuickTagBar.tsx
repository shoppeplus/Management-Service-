import { Tag } from 'lucide-react'
import { QUICK_TAGS } from '../../lib/inboxReplies'
import { useI18n } from '../../i18n'

interface QuickTagBarProps {
  tags: string[]
  disabled: boolean
  onToggle: (tag: string) => void
}

export function QuickTagBar({ tags, disabled, onToggle }: QuickTagBarProps) {
  const { t } = useI18n()
  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-[6px] py-1.5"
      aria-label={t('Thẻ nhanh', 'Quick tags')}
    >
      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[#687087]">
        <Tag size={13} />
        {t('Thẻ', 'Tags')}
      </span>
      {QUICK_TAGS.map((tag) => {
        const active = tags.some((current) => current.toLowerCase() === tag.toLowerCase())
        return (
          <button
            key={tag}
            type="button"
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-[9px] py-1 text-[11px] hover:border-[#9c83df] hover:bg-[#f4f0ff] hover:text-[#5939ae] disabled:cursor-not-allowed disabled:opacity-55 ${
              active
                ? 'border-[#9c83df] bg-[#f4f0ff] text-[#5939ae]'
                : 'border-[#e1e4eb] bg-white text-[#687087]'
            }`}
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
