import { useEffect, useRef, useState } from 'react'
import { BellOff, EyeOff, Mail, MailOpen, MoreVertical, Trash2 } from 'lucide-react'
import { ChannelIcon } from '../shared'
import { useI18n } from '../../i18n'
import { labels, relativeTime, type Change, type Notice, type Category } from './model'
import { ntDeleteRowClass, ntIconClass, ntTagBaseClass, ntToolClass } from './classes'

const tags: Record<Category, [string, string]> = {
  import_approval: ['Excel', 'Excel'],
  inventory_alert: ['Kho', 'Stock'],
  warranty_alert: ['Bảo hành', 'Warranty'],
  channel_sync_error: ['Kênh bán', 'Channels'],
  order_urgent: ['Khẩn', 'Urgent'],
  order_new: ['Đơn hàng', 'Orders'],
  inbox_message: ['Hộp thư', 'Inbox'],
  inventory_activity: ['Kho', 'Stock'],
  team_task: ['Nhóm', 'Team'],
}

interface Props {
  item: Notice
  busy: boolean
  onChange: (change: Change) => void
  onOpen: () => void
}

export function NotificationItem({ item, busy, onChange, onOpen }: Props) {
  const { locale, t } = useI18n()
  const [menu, setMenu] = useState(false)
  const [failed, setFailed] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const more = useRef<HTMLButtonElement>(null)
  const [, , Icon, tone] = labels[item.category]
  const channel = item.entityType?.toLowerCase() ?? ''
  const facebook = channel.includes('messenger') || channel.includes('facebook')
  const tiktok = channel.includes('tiktok')
  const label = facebook ? 'Facebook' : tiktok ? 'TikTok Shop' : t(...tags[item.category])
  const thumbnail = !failed && item.thumbnailUrl
  useEffect(() => {
    if (!menu) return
    const actions = root.current?.querySelector<HTMLElement>('.nt-actions')
    actions?.querySelector('button')?.focus({ preventScroll: true })
    actions?.scrollIntoView?.({ block: 'nearest' })
    function outside(e: Event) {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setMenu(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [menu])
  function act(change: Change) {
    setMenu(false)
    more.current?.focus()
    onChange(change)
  }
  const readLabel = item.isRead
    ? t('Đánh dấu chưa đọc', 'Mark as unread')
    : t('Đánh dấu đã đọc', 'Mark as read')
  const actionButtonClass =
    'flex w-full items-center gap-3 rounded-[7px] p-[11px] text-left hover:bg-[#f1f3fe] max-[640px]:min-h-[44px] [&_svg]:text-ink-secondary'
  return (
    <li
      className="relative flex items-start pr-[7px] hover:bg-[#f1f3fe] focus-within:bg-[#f1f3fe] data-[unread=true]:bg-[#f8f9ff] data-[unread=true]:[&_time]:text-[#365cc0]"
      data-unread={!item.isRead}
    >
      <button
        className={`grid min-w-0 flex-1 grid-cols-[38px_minmax(0,1fr)_auto] items-start gap-[11px] py-[11px] pr-1 pl-6 text-left leading-[1.55] max-[640px]:grid-cols-[34px_minmax(0,1fr)_auto] max-[640px]:gap-[9px] max-[640px]:pl-[21px] ${
          !thumbnail ? 'max-[445px]:grid-cols-[34px_minmax(0,1fr)]' : ''
        }`}
        type="button"
        disabled={busy}
        onClick={onOpen}
      >
        {!item.isRead && (
          <span className="absolute top-[29px] left-[9px] h-[7px] w-[7px] rounded-full bg-[#3575ed] max-[640px]:top-[27px] max-[640px]:left-[7px]">
            <span className="sr-only">{t('Chưa đọc', 'Unread')}</span>
          </span>
        )}
        <span className={`${ntIconClass} ${tone}`} aria-hidden="true">
          {facebook || tiktok ? (
            <ChannelIcon channel={facebook ? 'messenger' : 'tiktok'} size={21} />
          ) : (
            <Icon size={20} />
          )}
        </span>
        <span className="min-w-0">
          <span className="line-clamp-3 wrap-anywhere">
            <strong className="font-[650]">{item.title}</strong>
            {' · '}
            {locale === 'en' ? item.bodyEn || item.body : item.body}
          </span>
          <span className="mt-[3px] flex flex-wrap items-center gap-[6px] text-[12px] text-ink-muted">
            <time dateTime={item.createdAt} title={new Date(item.createdAt).toLocaleString(locale)}>
              {relativeTime(item.createdAt, locale)}
            </time>
            {!thumbnail && (
              <span
                className={`${ntTagBaseClass} hidden max-[445px]:inline max-[445px]:px-[6px] max-[445px]:py-[2px] ${tone}`}
              >
                {label}
              </span>
            )}
          </span>
        </span>
        {thumbnail ? (
          <img
            alt=""
            className="h-[50px] w-[68px] rounded-[8px] object-cover max-[445px]:h-[44px] max-[445px]:w-[48px]"
            referrerPolicy="no-referrer"
            loading="lazy"
            src={thumbnail}
            onError={() => setFailed(true)}
          />
        ) : (
          <span className={`${ntTagBaseClass} max-[445px]:hidden ${tone}`}>{label}</span>
        )}
      </button>
      <div
        ref={root}
        className="flex shrink-0 items-center pt-[9px]"
        onKeyDown={(e) => {
          if (menu && e.key === 'Escape') {
            e.stopPropagation()
            setMenu(false)
            more.current?.focus()
          }
        }}
      >
        <button
          type="button"
          disabled={busy}
          className={ntDeleteRowClass}
          aria-label={t('Xóa thông báo ', 'Delete notification ') + item.title}
          title={t('Xóa thông báo', 'Delete notification')}
          onClick={() => onChange({ kind: 'hide', id: item.id })}
        >
          <Trash2 size={15} />
        </button>
        <button
          type="button"
          ref={more}
          disabled={busy}
          aria-expanded={menu}
          className={ntToolClass}
          aria-label={t('Tùy chọn cho ', 'Options for ') + item.title}
          onClick={() => setMenu(!menu)}
        >
          <MoreVertical size={18} />
        </button>
        {menu && (
          <div
            className="nt-actions absolute top-[45px] right-[10px] z-[1] w-[min(246px,calc(100%-20px))] rounded-[12px] border border-surface-border bg-white p-[5px] shadow-[0_5px_22px_#23234525]"
            role="group"
            aria-label={t('Tùy chọn thông báo', 'Notification actions')}
          >
            <button
              type="button"
              className={actionButtonClass}
              onClick={() => act({ kind: 'read', id: item.id, isRead: !item.isRead })}
            >
              {item.isRead ? <Mail size={16} /> : <MailOpen size={16} />}
              {readLabel}
            </button>
            <button
              type="button"
              className={actionButtonClass}
              onClick={() => act({ kind: 'hide', id: item.id })}
            >
              <EyeOff size={16} />
              {t('Ẩn thông báo này', 'Hide this notification')}
            </button>
            <button
              type="button"
              className={actionButtonClass}
              onClick={() => act({ kind: 'preference', category: item.category, enabled: false })}
            >
              <BellOff size={16} />
              {t('Tắt loại thông báo này', 'Turn off this category')}
            </button>
          </div>
        )}
      </div>
    </li>
  )
}
