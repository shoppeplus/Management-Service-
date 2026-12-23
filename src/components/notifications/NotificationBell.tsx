import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, Bell, BellOff, CheckCheck, Settings, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import { APP_MODE } from '../../services/inboxService'
import { categories, labels, type Notice } from './model'
import { NotificationItem } from './NotificationItem'
import { useNotifications } from './useNotifications'
import { ntBadgeClass, ntReadAllClass, ntToolClass } from './classes'

type Props = { mode?: 'live' | 'demo' }

export function NotificationBell({ mode = APP_MODE }: Props) {
  return <BellPanel key={mode} mode={mode} />
}
function BellPanel({ mode = APP_MODE }: Props) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { feed, load, change, error, busy } = useNotifications(mode)
  const [open, setOpen] = useState(false)
  const [settings, setSettings] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const id = useId()
  const count = feed?.unreadCount ?? 0
  const title = t('Thông báo', 'Notifications')
  const settingsTitle = t('Cài đặt thông báo', 'Notification settings')
  const markAll = t('Đánh dấu tất cả đã đọc', 'Mark all as read')
  useLayoutEffect(() => {
    if (!open) return
    function place() {
      const bounds = trigger.current?.getBoundingClientRect()
      if (!bounds || !panel.current) return
      const top = bounds.bottom + 10
      const right =
        window.innerWidth <= 640
          ? 8
          : Math.min(
              window.innerWidth - panel.current.offsetWidth - 8,
              Math.max(12, window.innerWidth - bounds.right - 8),
            )
      panel.current.style.top = top + 'px'
      panel.current.style.right = right + 'px'
      panel.current.style.maxHeight = 'min(630px, calc(100dvh - ' + (top + 12) + 'px))'
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [open])
  useEffect(() => {
    if (!open) return
    function outside(e: Event) {
      if (
        e.target instanceof Node &&
        !panel.current?.contains(e.target) &&
        !trigger.current?.contains(e.target)
      ) {
        setOpen(false)
      }
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  useLayoutEffect(() => {
    if (open) {
      panel.current?.focus({ preventScroll: true })
      panel.current?.querySelector('.nt-list')?.scrollTo?.(0, 0)
    }
  }, [settings, open])
  function toggle(value: boolean) {
    setOpen(value)
    setSettings(false)
    if (!value) trigger.current?.focus()
  }
  async function visit(item: Notice) {
    if (!item.isRead && !(await change({ kind: 'read', id: item.id, isRead: true }))) return
    toggle(false)
    if (item.targetUrl) navigate(item.targetUrl)
  }
  const button = (
    <button
      type="button"
      className="nt-trigger grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[10px] text-ink-secondary hover:bg-brand-primary-light hover:text-brand-primary aria-[expanded=true]:bg-brand-primary-light aria-[expanded=true]:text-brand-primary focus-visible:outline-2 focus-visible:outline-brand-primary focus-visible:-outline-offset-2"
      ref={trigger}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? id : undefined}
      aria-label={count ? title + ', ' + count + t(' chưa đọc', ' unread') : title}
      title={title}
      onClick={() => toggle(!open)}
    >
      <i className="relative inline-flex">
        <Bell size={19} aria-hidden="true" />
        {count > 0 ? (
          <b className={ntBadgeClass}>{count > 99 ? '99+' : count}</b>
        ) : error ? (
          <b className={ntBadgeClass}>!</b>
        ) : null}
      </i>
    </button>
  )
  return (
    <>
      {button}
      {open &&
        createPortal(
          <section
            id={id}
            ref={panel}
            className="fixed z-[150] flex w-[min(440px,calc(100vw-16px))] flex-col overflow-hidden rounded-[16px] border border-[#e2e4ef] bg-white text-[13px] text-ink-primary shadow-[0_12px_56px_#21244826,0_3px_10px_#2528460f] outline-none [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-brand-primary [&_button:focus-visible]:-outline-offset-2"
            role="dialog"
            tabIndex={-1}
            aria-label={settings ? settingsTitle : title}
          >
            <header className="flex items-center gap-1 border-b border-surface-border py-3 pr-3 pl-[18px] max-[445px]:py-2 max-[445px]:pr-2 max-[445px]:pl-[13px]">
              {settings && (
                <button
                  type="button"
                  className={ntToolClass}
                  aria-label={t('Quay lại', 'Back')}
                  onClick={() => setSettings(false)}
                >
                  <ArrowLeft size={18} />
                </button>
              )}
              <h2 className="mr-auto text-[17px] font-bold tracking-[-0.025em]">
                {settings ? settingsTitle : title}
              </h2>
              {!settings && (
                <>
                  <button
                    type="button"
                    className={ntReadAllClass}
                    aria-label={markAll}
                    title={markAll}
                    disabled={!count || busy}
                    onClick={() => void change({ kind: 'all' })}
                  >
                    <CheckCheck size={17} />
                    <span>{markAll}</span>
                  </button>
                  <button
                    type="button"
                    className={ntToolClass}
                    disabled={!feed}
                    aria-label={settingsTitle}
                    title={settingsTitle}
                    onClick={() => setSettings(true)}
                  >
                    <Settings size={18} />
                  </button>
                </>
              )}
              <button
                type="button"
                className={ntToolClass}
                aria-label={t('Đóng', 'Close')}
                onClick={() => toggle(false)}
              >
                <X size={18} />
              </button>
            </header>
            {error && (
              <div
                className="flex items-center gap-[10px] bg-[#fff4f5] p-[15px] text-[#952d42] [&_svg]:shrink-0"
                role="alert"
              >
                <AlertCircle size={18} />
                <span>{error}</span>
                <button
                  type="button"
                  className="shrink-0 font-semibold underline"
                  onClick={() => void load()}
                >
                  {t('Thử lại', 'Retry')}
                </button>
              </div>
            )}
            <div
              className="nt-list overflow-y-auto overscroll-contain [scrollbar-color:#a9a8c3_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-2.5 [&::-webkit-scrollbar-button]:hidden [&::-webkit-scrollbar-track]:my-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:min-h-9 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:border-[3px] [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-thumb]:bg-[#b9b9d1] [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-thumb:hover]:border-2 [&::-webkit-scrollbar-thumb:hover]:bg-[#8987b2] [&::-webkit-scrollbar-thumb:active]:bg-brand-primary"
              aria-busy={busy || (!feed && !error)}
            >
              {!feed && !error && (
                <div
                  className="grid gap-7 p-6 motion-safe:animate-pulse"
                  role="status"
                  aria-label={t('Đang tải thông báo', 'Loading notifications')}
                >
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-4">
                      <span className="size-12 rounded-full bg-slate-100" />
                      <div className="grid flex-1 gap-3">
                        <span className="h-4 rounded bg-slate-100" />
                        <span className="h-3 w-1/2 rounded bg-slate-100" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {settings &&
                feed &&
                categories.map((category) => {
                  const [vi, en, Icon, tone] = labels[category]
                  const enabled = feed.preferences[category]
                  return (
                    <button
                      type="button"
                      key={category}
                      className="group/pref flex w-full items-center gap-3 px-[18px] py-[10px] text-left font-medium hover:bg-[#f1f3fe] [&+&]:border-t [&+&]:border-surface-border"
                      role="switch"
                      aria-checked={enabled}
                      aria-disabled={busy}
                      onClick={() => {
                        if (!busy) void change({ kind: 'preference', category, enabled: !enabled })
                      }}
                    >
                      <span
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${tone}`}
                      >
                        <Icon size={17} />
                      </span>
                      {t(vi, en)}
                      <span className="ml-auto block w-9 rounded-[20px] bg-[#858da3] p-[3px] before:block before:h-4 before:w-4 before:rounded-full before:bg-white before:content-[''] group-aria-[checked=true]/pref:bg-brand-primary group-aria-[checked=true]/pref:before:translate-x-[14px]" />
                    </button>
                  )
                })}
              {!settings && feed && !feed.items.length && (
                <div
                  className="grid justify-items-center gap-2 px-6 py-10 text-center text-ink-muted"
                  role="status"
                >
                  <BellOff size={28} />
                  <strong className="text-[15px] text-ink-primary">
                    {t('Không có thông báo', 'No notifications')}
                  </strong>
                  <span>
                    {t(
                      'Bạn có thể chọn loại thông báo trong phần cài đặt.',
                      'Choose notification categories in settings.',
                    )}
                  </span>
                </div>
              )}
              {!settings &&
                feed &&
                (['important', 'normal'] as const).map((priority) => {
                  const rows = feed.items.filter((item) => item.priority === priority)
                  if (!rows.length) return null
                  return (
                    <section
                      key={priority}
                      className="pt-[6px] pb-2 [&+&]:border-t [&+&]:border-surface-border"
                    >
                      <h3 className="px-[18px] pt-[9px] pb-[7px] text-[13px] font-[650] text-[#475067]">
                        {priority === 'important'
                          ? t('Quan trọng', 'Important')
                          : t('Các thông báo khác', 'Other notifications')}
                      </h3>
                      <ul className="m-0 list-none p-0">
                        {rows.map((item) => (
                          <NotificationItem
                            key={item.id}
                            item={item}
                            busy={busy}
                            onChange={change}
                            onOpen={() => void visit(item)}
                          />
                        ))}
                      </ul>
                    </section>
                  )
                })}
            </div>
          </section>,
          document.body,
        )}
    </>
  )
}
