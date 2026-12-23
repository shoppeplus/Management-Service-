import { useMemo } from 'react'
import { QUICK_REPLIES } from '../../lib/inboxReplies'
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
      className="absolute right-0 bottom-[calc(100%+6px)] left-0 z-20 grid max-h-[240px] overflow-y-auto rounded-[10px] border border-[#e3e5ec] bg-white p-[5px] shadow-[0_12px_30px_rgb(34_40_56/14%)]"
      role="listbox"
      aria-label={t('Mẫu trả lời nhanh', 'Quick replies')}
    >
      {replies.map((reply) => (
        <button
          key={reply.id}
          type="button"
          className="grid cursor-pointer gap-1 rounded-[7px] border-0 bg-transparent px-[10px] py-[9px] text-left text-[#34394a] hover:bg-[#f3f0fb] focus-visible:bg-[#f3f0fb] focus-visible:outline-none"
          role="option"
          aria-selected="false"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onSelect(t(reply.text, reply.englishText))}
        >
          <strong>{t(reply.title, reply.englishTitle)}</strong>
          <span className="truncate text-[11px] text-[#73798a]">
            {t(reply.text, reply.englishText)}
          </span>
        </button>
      ))}
    </div>
  )
}
