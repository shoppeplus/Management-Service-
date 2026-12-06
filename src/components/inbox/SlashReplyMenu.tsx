import { useMemo } from 'react'
import { QUICK_REPLIES } from '../../modules/inbox/domain'
import { useI18n } from '../../i18n'

interface SlashReplyMenuProps {
  visible: boolean
  query: string
  onSelect: (text: string) => void
}

export function SlashReplyMenu({ visible, query, onSelect }: SlashReplyMenuProps) {
  const { t } = useI18n()
  const replies = useMemo(
    () =>
      QUICK_REPLIES.filter(
        (reply) =>
          reply.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()) ||
          reply.englishTitle.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
      ),
    [query],
  )
  if (!visible || !replies.length) return null
  return (
    <div
      className="slash-reply-menu"
      role="listbox"
      aria-label={t('Mẫu trả lời nhanh', 'Quick replies')}
    >
      {replies.map((reply) => (
        <button
          key={reply.id}
          type="button"
          role="option"
          aria-selected="false"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onSelect(t(reply.text, reply.englishText))}
        >
          <strong>{t(reply.title, reply.englishTitle)}</strong>
          <span>{t(reply.text, reply.englishText)}</span>
        </button>
      ))}
    </div>
  )
}
