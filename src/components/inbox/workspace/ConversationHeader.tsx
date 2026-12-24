import {
  ArrowLeft,
  Check,
  ChevronDown,
  CircleCheck,
  Copy,
  Flag,
  LockKeyhole,
  MoreHorizontal,
  PanelRightClose,
  PanelRightOpen,
  StickyNote,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Conversation, ConversationPatch } from '../../../types/inbox'
import { CHANNELS, STATUS_LABELS } from '../../../lib/inbox'
import { Avatar, ChannelIcon } from '../../shared'
import { AI_ASSISTANT_ENABLED } from '../../../lib/featureFlags'
import { useI18n } from '../../../i18n'
import { AiAssistantBar } from '../AiAssistantBar'
import { CustomerClassificationBadges } from '../../CustomerClassification'
import type { ConversationHeaderProps } from './workspaceTypes'
import { INBOX_HEADER } from '../../inboxListClasses'
import { INBOX_WS } from '../../inboxWorkspaceClasses'

export function ConversationHeader({
  conversation: c,
  customer,
  newCustomerWindowDays,
  detailsOpen,
  onToggleDetails,
  onBack,
  onUpdate,
  onNotify,
  busy,
  canManage,
  canMessage,
  assistant,
  onSelectConversation,
  onInsertSuggestion,
}: ConversationHeaderProps) {
  const { t, label } = useI18n()
  const [menu, setMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!menu) return
    const close = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', escape)
    }
  }, [menu])
  const update = async (patch: ConversationPatch) => {
    try {
      await onUpdate(patch)
    } catch {
      /* Parent displays the error. */
    }
  }
  return (
    <>
      <header className={INBOX_HEADER.header}>
        <button
          className={INBOX_HEADER.mobileBack}
          onClick={onBack}
          aria-label={t('Quay lại danh sách hội thoại', 'Back to conversations')}
        >
          <ArrowLeft size={20} />
        </button>
        <Avatar customer={customer} size="small" />
        <div className={INBOX_HEADER.contactHeading}>
          <h2>
            <span className={INBOX_HEADER.contactName}>{customer.name}</span>
            <span className={INBOX_HEADER.contactVerified}>
              <Check size={9} strokeWidth={3} />
            </span>
          </h2>
          <div className={INBOX_HEADER.contactSubheading}>
            <span className={INBOX_HEADER.contactChannelLabel}>
              <ChannelIcon channel={c.channel} size={12} />
              {label(CHANNELS.find((item) => item.id === c.channel)?.label || '')}
            </span>
            <span className={`${INBOX_HEADER.contactDot} max-[480px]:hidden`}>·</span>
            <span className={`${INBOX_HEADER.contactOnline} max-[480px]:hidden`}>
              {t('Khách hàng', 'Customer')}
            </span>
            <span className={`${INBOX_HEADER.contactDot} max-[480px]:hidden`}>·</span>
            <span className="min-w-0 max-[480px]:hidden">
              <CustomerClassificationBadges
                compact
                firstInboundAt={customer.firstInboundAt}
                potentialStatus={customer.potentialStatus}
                windowDays={newCustomerWindowDays}
              />
            </span>
          </div>
        </div>
        <div className={INBOX_HEADER.actions}>
          {AI_ASSISTANT_ENABLED && (canMessage || assistant.canConfigure) && (
            <AiAssistantBar
              assistant={assistant}
              conversation={c}
              canMessage={canMessage}
              onSelectConversation={onSelectConversation}
              onInsertSuggestion={onInsertSuggestion}
              onBeforeOpen={() => setMenu(false)}
            />
          )}
          {canManage && (
            <button
              className={INBOX_HEADER.priorityBtn(c.priority === 'high' || c.priority === 'urgent')}
              aria-label={t('Bật hoặc tắt ưu tiên cao', 'Toggle high priority')}
              title={t('Bật hoặc tắt ưu tiên cao', 'Toggle high priority')}
              disabled={busy}
              onClick={() =>
                void update({
                  priority: c.priority === 'high' || c.priority === 'urgent' ? 'normal' : 'high',
                })
              }
            >
              <Flag size={17} />
            </button>
          )}
          <button
            className="icon-button"
            title={
              detailsOpen
                ? t('Ẩn thông tin khách hàng', 'Hide customer details')
                : t('Hiện thông tin khách hàng', 'Show customer details')
            }
            aria-label={
              detailsOpen
                ? t('Ẩn thông tin khách hàng', 'Hide customer details')
                : t('Hiện thông tin khách hàng', 'Show customer details')
            }
            onClick={onToggleDetails}
          >
            {detailsOpen ? <PanelRightClose size={18} /> : <PanelRightOpen size={18} />}
          </button>
          {canManage && (
            <div className={INBOX_HEADER.dropdownAnchor} ref={menuRef}>
              <button
                className="icon-button"
                aria-label={t('Thao tác hội thoại khác', 'More conversation actions')}
                aria-expanded={menu}
                onClick={() => setMenu(!menu)}
              >
                <MoreHorizontal size={20} />
              </button>
              {menu && (
                <div className={INBOX_HEADER.dropdownMenu}>
                  <button
                    onClick={() => {
                      void update({ unread: 1 })
                      setMenu(false)
                    }}
                  >
                    <StickyNote size={14} /> {t('Đánh dấu chưa đọc', 'Mark as unread')}
                  </button>
                  <button
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(`${window.location.origin}/inbox?conversation=${c.id}`)
                        .then(
                          () =>
                            onNotify(
                              t('Đã sao chép liên kết hội thoại.', 'Conversation link copied.'),
                            ),
                          () =>
                            onNotify(
                              t(
                                'Không thể sao chép. Trình duyệt chưa cấp quyền clipboard.',
                                'Unable to copy. Clipboard permission is unavailable.',
                              ),
                              'error',
                            ),
                        )
                      setMenu(false)
                    }}
                  >
                    <Copy size={14} /> {t('Sao chép liên kết hội thoại', 'Copy conversation link')}
                  </button>
                  <button
                    onClick={() => {
                      void update({ status: c.status === 'closed' ? 'open' : 'closed' })
                      setMenu(false)
                    }}
                  >
                    <LockKeyhole size={14} />
                    {c.status === 'closed'
                      ? t('Mở lại hội thoại', 'Reopen conversation')
                      : t('Đóng hội thoại', 'Close conversation')}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>
      {canManage && (
        <div className={INBOX_WS.toolbar}>
          <label className={INBOX_WS.statusControl(c.status)}>
            <CircleCheck size={14} />
            <select
              data-no-native-arrow
              disabled={busy}
              aria-label={t('Đổi trạng thái hội thoại', 'Change conversation status')}
              value={c.status}
              onChange={(e) => void update({ status: e.target.value as Conversation['status'] })}
            >
              {Object.entries(STATUS_LABELS).map(([value, statusLabel]) => (
                <option key={value} value={value}>
                  {label(statusLabel)}
                </option>
              ))}
            </select>
            <ChevronDown size={11} />
          </label>
        </div>
      )}
    </>
  )
}
