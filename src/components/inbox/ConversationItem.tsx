import type { Conversation, InboxData } from '../../types/inbox'
import { STATUS_LABELS, formatTime } from '../../lib/inbox'
import type { ProductCategoryNode } from '../../lib/productCategories'
import { ConversationCategoryBadge } from '../InboxCategoryDrawer'
import { Avatar } from '../shared'
import { CustomerClassificationBadges } from '../CustomerClassification'
import { useI18n } from '../../i18n'
import { INBOX_ITEM } from '../inboxListClasses'

export function ConversationItem({
  conversation: c,
  data,
  categoryTree,
  selected,
  onClick,
}: {
  conversation: Conversation
  data: InboxData
  categoryTree: ProductCategoryNode[]
  selected: boolean
  onClick: () => void
}) {
  const { locale, t, label } = useI18n()
  const customer = data.customers.find((item) => item.id === c.customerId)!
  const agent = data.agents.find((item) => item.id === c.assigneeId)
  const last = c.messages.at(-1)
  const isUnread = Boolean(c.unread)
  return (
    <button
      className={INBOX_ITEM.button(selected)}
      onClick={onClick}
      aria-label={`${customer.name}, ${c.subject}`}
      aria-pressed={selected}
    >
      <Avatar customer={customer} channel={c.channel} />
      <span className={INBOX_ITEM.preview}>
        <span className={INBOX_ITEM.nameRow}>
          <strong className={INBOX_ITEM.name(isUnread)}>{customer.name}</strong>
          <time className={INBOX_ITEM.time} dateTime={c.lastMessageAt}>
            {formatTime(c.lastMessageAt, locale)}
          </time>
        </span>
        <CustomerClassificationBadges
          compact
          firstInboundAt={customer.firstInboundAt}
          potentialStatus={customer.potentialStatus}
          windowDays={data.newCustomerWindowDays}
        />
        <span className={INBOX_ITEM.lastMessage(isUnread)}>
          {last?.type === 'outgoing'
            ? t('Bạn: ', 'You: ')
            : last?.type === 'note'
              ? t('Ghi chú: ', 'Note: ')
              : ''}
          {last?.text || last?.attachments?.[0]?.name || c.subject}
        </span>
        <span className={INBOX_ITEM.meta}>
          <span className={INBOX_ITEM.miniStatus(c.status)}>
            <span />
            {label(STATUS_LABELS[c.status])}
          </span>
          <ConversationCategoryBadge conversation={c} categoryTree={categoryTree} />
          {(c.priority === 'high' || c.priority === 'urgent') && (
            <span className={INBOX_ITEM.priorityTag(c.priority)}>
              {label(c.priority === 'urgent' ? 'Urgent' : 'High')}
            </span>
          )}
          <span className={INBOX_ITEM.assigneeWrap} title={agent?.name || label('Unassigned')}>
            {agent ? (
              <span className={INBOX_ITEM.assigneeAvatar} style={{ backgroundColor: agent.color }}>
                {agent.initials}
              </span>
            ) : (
              <span className={INBOX_ITEM.unassignedAvatar}>—</span>
            )}
          </span>
          {c.unread > 0 && <span className={INBOX_ITEM.unreadCount}>{c.unread}</span>}
        </span>
      </span>
    </button>
  )
}
