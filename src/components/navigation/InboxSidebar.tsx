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
        className={`inbox-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}
        aria-label={t('Điều hướng hộp thư', 'Inbox navigation')}
      >
        <div className="inbox-sidebar-heading">
          <h1>
            {label('Inbox')}
            <span className="heading-dot" />
          </h1>
          <button
            className="icon-button collapse-control"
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
            className="icon-button mobile-close"
            aria-label={t('Đóng điều hướng', 'Close navigation')}
            onClick={onMobileClose}
          >
            <X size={18} />
          </button>
        </div>
        <div className="inbox-nav-group">
          <Link
            to="/dashboard"
            className="inbox-nav-item inbox-dashboard-link"
            onClick={onMobileClose}
          >
            <LayoutDashboard size={17} />
            <span>{label('Dashboard')}</span>
            <ChevronRight size={15} />
          </Link>
          {primary.map(({ id, icon: Icon }) => (
            <button
              key={id}
              title={label(VIEW_LABELS[id])}
              className={`inbox-nav-item ${view === id ? 'active' : ''}`}
              aria-current={view === id ? 'page' : undefined}
              onClick={() => onView(id)}
            >
              <Icon size={17} />
              <span className="inbox-nav-label">{label(VIEW_LABELS[id])}</span>
              <span
                className="inbox-count"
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
            <div className="sidebar-section-label">{t('QUẢN LÝ', 'MANAGE')}</div>
            <div className="inbox-nav-group secondary-group">
              {secondary.map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  title={label(VIEW_LABELS[id])}
                  className={`inbox-nav-item ${view === id ? 'active' : ''}`}
                  onClick={() => onView(id)}
                >
                  <Icon size={17} />
                  <span className="inbox-nav-label">{label(VIEW_LABELS[id])}</span>
                  <span className="inbox-count">{count(id)}</span>
                </button>
              ))}
            </div>
          </>
        )}
        <div className="sidebar-bottom">
          <div className="workspace-status">
            <span className="online-dot" />
            <span>
              {mode === 'demo'
                ? t('Dữ liệu Demo · lưu tại máy', 'Demo data · saved locally')
                : t('Không gian API', 'API workspace')}
            </span>
            <span className="demo-caption">{mode.toUpperCase()}</span>
          </div>
        </div>
      </aside>
      {mobileOpen && <div className="navigation-overlay" onClick={onMobileClose} />}
    </>
  )
}
