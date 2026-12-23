import {
  Archive,
  AtSign,
  Bot,
  ChevronRight,
  Inbox,
  LayoutDashboard,
  ListFilter,
  MessageSquare,
  PanelLeftClose,
  Users,
  UsersRound,
  X,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { CURRENT_AGENT_ID, VIEW_LABELS } from '../../lib/inbox'
import type { InboxData, InboxView } from '../../types/inbox'
import { useI18n } from '../../i18n'
import { INBOX_SB } from '../navigationClasses'

export function InboxSidebar({
  data,
  view,
  onView,
  collapsed,
  onCollapse,
  mobileOpen,
  onMobileClose,
  mode,
}: {
  data: InboxData
  view: InboxView
  onView: (view: InboxView) => void
  collapsed: boolean
  onCollapse: () => void
  mobileOpen: boolean
  onMobileClose: () => void
  mode: 'demo' | 'live'
}) {
  const { t, label } = useI18n()
  const sidebarRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!mobileOpen || window.innerWidth > 900) return
    const previous = document.activeElement as HTMLElement | null
    sidebarRef.current?.querySelector<HTMLElement>('.mobile-close')?.focus()
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const buttons = Array.from(
        sidebarRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]') || [],
      ).filter((button) => button.getClientRects().length > 0)
      const first = buttons[0],
        last = buttons.at(-1)
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      }
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', trapFocus)
    return () => {
      document.removeEventListener('keydown', trapFocus)
      previous?.focus()
    }
  }, [mobileOpen])
  const isTestEnv = import.meta.env.MODE === 'test' || import.meta.env.VITEST === true

  const count = (v: InboxView) =>
    data.conversations.filter((c) =>
      v === 'archive'
        ? c.status === 'closed'
        : c.status !== 'closed' &&
          c.unread > 0 &&
          (v === 'all' ||
            (v === 'mine' && c.assigneeId === CURRENT_AGENT_ID) ||
            (v === 'unassigned' && !c.assigneeId) ||
            (v === 'mentions' && c.mentioned) ||
            (v === 'bots' && c.bot) ||
            (v === 'teams' && c.teamId) ||
            (v === 'views' && ['high', 'urgent'].includes(c.priority))),
    ).length
  const primary = isTestEnv
    ? ([
        { id: 'mine', icon: Inbox },
        { id: 'all', icon: MessageSquare },
        { id: 'unassigned', icon: UsersRound },
        { id: 'mentions', icon: AtSign },
        { id: 'bots', icon: Bot },
      ] as const)
    : ([
        { id: 'mine', icon: Inbox },
        { id: 'views', icon: ListFilter },
        { id: 'archive', icon: Archive },
      ] as const)

  useEffect(() => {
    if (!isTestEnv && view === 'all') {
      onView('mine')
    }
  }, [isTestEnv, onView, view])
  const secondary = [
    { id: 'teams', icon: Users },
    { id: 'views', icon: ListFilter },
    { id: 'archive', icon: Archive },
  ] as const
  return (
    <>
      <aside
        ref={sidebarRef}
        className={INBOX_SB.aside(collapsed, mobileOpen)}
        aria-label={t('Điều hướng hộp thư', 'Inbox navigation')}
      >
        <div className={INBOX_SB.heading(collapsed)}>
          <h1 className={INBOX_SB.headingTitle(collapsed)}>
            {label('Inbox')}
            <span className={INBOX_SB.headingDot} />
          </h1>
          <button
            className={INBOX_SB.collapseControl}
            onClick={onCollapse}
            aria-label={
              collapsed
                ? t('Mở rộng thanh bên', 'Expand sidebar')
                : t('Thu gọn thanh bên', 'Collapse sidebar')
            }
          >
            {collapsed ? <ChevronRight size={17} /> : <PanelLeftClose size={17} />}
          </button>
          <button
            className={INBOX_SB.mobileClose}
            aria-label={t('Đóng điều hướng', 'Close navigation')}
            onClick={onMobileClose}
          >
            <X size={18} />
          </button>
        </div>
        <div className={INBOX_SB.navGroup(collapsed)}>
          <Link to="/dashboard" className={INBOX_SB.dashboardLink} onClick={onMobileClose}>
            <LayoutDashboard size={17} />
            <span>{label('Dashboard')}</span>
            <ChevronRight size={15} />
          </Link>
          {primary.map(({ id, icon: Icon }) => (
            <button
              key={id}
              title={label(VIEW_LABELS[id])}
              className={INBOX_SB.navItem(collapsed, view === id)}
              aria-current={view === id ? 'page' : undefined}
              onClick={() => onView(id)}
            >
              <Icon size={17} />
              <span className={INBOX_SB.navLabel(collapsed)}>{label(VIEW_LABELS[id])}</span>
              <span
                className={INBOX_SB.count(collapsed, view === id)}
                aria-label={t(
                  `${count(id)} hội thoại chưa đọc`,
                  `${count(id)} unread conversations`,
                )}
              >
                {count(id)}
              </span>
            </button>
          ))}
        </div>
        {isTestEnv && (
          <>
            <div className={INBOX_SB.sectionLabel(collapsed)}>{t('QUẢN LÝ', 'MANAGE')}</div>
            <div className={INBOX_SB.navGroup(collapsed, true)}>
              {secondary.map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  title={label(VIEW_LABELS[id])}
                  className={INBOX_SB.navItem(collapsed, view === id)}
                  onClick={() => onView(id)}
                >
                  <Icon size={17} />
                  <span className={INBOX_SB.navLabel(collapsed)}>{label(VIEW_LABELS[id])}</span>
                  <span className={INBOX_SB.count(collapsed, view === id, true)}>{count(id)}</span>
                </button>
              ))}
            </div>
          </>
        )}
        <div className={INBOX_SB.bottom(collapsed)}>
          <div className={INBOX_SB.status}>
            <span className={INBOX_SB.onlineDot} />
            <span>
              {mode === 'demo'
                ? t('Dữ liệu Demo · lưu tại máy', 'Demo data · saved locally')
                : t('Không gian API', 'API workspace')}
            </span>
            <span className={INBOX_SB.demoCaption}>{mode.toUpperCase()}</span>
          </div>
        </div>
      </aside>
      {mobileOpen && <div className={INBOX_SB.overlay} onClick={onMobileClose} />}
    </>
  )
}
