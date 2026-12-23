import { LockKeyhole } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { Conversation, Customer } from '../../../types/inbox'
import { PRIORITY_LABELS, formatDate, formatTime } from '../../../lib/inbox'
import { useI18n } from '../../../i18n'
import { MessageBubble } from './MessageBubble'
import { INBOX_MSG } from '../../inboxWorkspaceClasses'

export function MessageList({
  conversation,
  customer,
}: {
  conversation: Conversation
  customer: Customer
}) {
  const { locale, t, label } = useI18n()
  const endRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'instant', block: 'end' })
  }, [conversation.id, conversation.messages.length])
  return (
    <div
      className={INBOX_MSG.list}
      aria-label={t('Lịch sử tin nhắn', 'Message history')}
      role="log"
      aria-live="polite"
    >
      <div className={INBOX_MSG.start}>
        <span>
          <LockKeyhole size={11} />{' '}
          {t('Đây là phần đầu của hội thoại', 'You’re at the beginning of this conversation')}
        </span>
      </div>
      {conversation.messages.map((message, index) => (
        <div key={message.id}>
          {(index === 0 ||
            new Date(message.sentAt).toDateString() !==
              new Date(conversation.messages[index - 1].sentAt).toDateString()) && (
            <div className={INBOX_MSG.dateDivider}>
              <span>
                {new Date(message.sentAt).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>
          )}
          <MessageBubble message={message} customer={customer} />
        </div>
      ))}
      <div className={INBOX_MSG.bottomNote}>
        <span className={INBOX_MSG.priorityDot} />
        {t(
          `Ưu tiên ${label(PRIORITY_LABELS[conversation.priority]).toLocaleLowerCase('vi')}`,
          `${PRIORITY_LABELS[conversation.priority]} priority`,
        )}
        <span>·</span>
        {t('Hoạt động gần nhất', 'Last activity')} {formatDate(conversation.lastMessageAt, locale)},{' '}
        {formatTime(conversation.lastMessageAt, locale)}
      </div>
      <div ref={endRef} />
    </div>
  )
}
