import { useEffect, useState } from 'react'
import {
  Briefcase,
  ChevronRight,
  Inbox,
  LayoutDashboard,
  Link2,
  Menu,
  Package,
  ShieldCheck,
  Warehouse,
  X,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { CHANNELS } from '../../lib/inbox'
import type { Channel } from '../../types/inbox'
import { useI18n } from '../../i18n'
import { canAccessModule, useAppAccess } from '../../lib/access'
import { TASK_SCOPE_MODULES } from './navLinks'
import { ChannelIcon } from '../shared'
import { NotificationBell } from '../notifications/NotificationBell'
import { CH_BAR } from '../navigationClasses'
import { OPS } from '../operationsClasses'

const liveChannels = new Set<Channel>(['tiktok', 'messenger'])

const mobileNavLinks = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Inbox', path: '/inbox', icon: Inbox },
  { name: 'Products', path: '/products', icon: Package },
  { name: 'Inventory', path: '/inventory', icon: Warehouse },
  { name: 'Team & Jobs', path: '/team-jobs', icon: Briefcase },
  { name: 'Admin', path: '/admin', icon: ShieldCheck },
] as const

export function ChannelBar({
  channel,
  onChannel,
  mode,
  onConnections,
  canManageConnections = true,
}: {
  channel: Channel | 'all'
  onChannel: (channel: Channel | 'all') => void
  mode: 'demo' | 'live'
  onConnections: () => void
  canManageConnections?: boolean
}) {
  const { locale, setLocale, t, label } = useI18n()
  const access = useAppAccess()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false)
    }
    const onResize = () => {
      if (window.innerWidth > 640) setMobileMenuOpen(false)
    }
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
    }
  }, [mobileMenuOpen])
  const visibleChannels = CHANNELS.filter((c) => mode === 'demo' || liveChannels.has(c.id))
  const visibleMobileLinks = mobileNavLinks.filter(
    ({ name }) => TASK_SCOPE_MODULES.has(name) && canAccessModule(name, access),
  )
  return (
    <header className={CH_BAR.header}>
      <div className={CH_BAR.brand}>
        <button
          type="button"
          className={OPS.mobileToggle}
          aria-label={t('Mở điều hướng', 'Open navigation')}
          aria-expanded={mobileMenuOpen}
          aria-controls="inbox-mobile-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          <Menu size={20} />
        </button>
        <h1 className="sr-only">{label('Inbox')}</h1>
        <span className="ommi-logo-frame" aria-hidden="true">
          <img src="/ommi-x-mark.png" alt="" />
        </span>
        <span className={CH_BAR.brandName}>Ommi-X</span>
        <span className={CH_BAR.divider} />
        <span className={CH_BAR.workspaceLabel}>
          {t('Không gian làm việc', 'Workspace')} <ChevronRight size={12} />{' '}
          <strong>{label('Inbox')}</strong>
        </span>
      </div>
      <div className={CH_BAR.integrations} aria-label={t('Lọc theo kênh', 'Filter by channel')}>
        {visibleChannels.map((c) => (
          <button
            key={c.id}
            className={CH_BAR.integrationBtn(channel === c.id)}
            aria-label={t(`Lọc ${label(c.label)}`, `Filter ${c.label}`)}
            aria-pressed={channel === c.id}
            title={`${label(c.label)} · ${mode === 'demo' ? t('Kết nối mô phỏng', 'Simulated connection') : t('Chưa xác minh kết nối', 'Connection unverified')}`}
            onClick={() => onChannel(channel === c.id ? 'all' : c.id)}
          >
            <ChannelIcon channel={c.id} size={20} />
            <span className={CH_BAR.connectionDot(mode === 'live')} />
          </button>
        ))}
        {canManageConnections && (
          <button
            className={CH_BAR.manageBtn}
            onClick={onConnections}
            aria-label={t('Quản lý nguồn tin nhắn', 'Manage message sources')}
            title={t('Quản lý nguồn tin nhắn', 'Manage message sources')}
          >
            <Link2 size={19} />
          </button>
        )}
      </div>
      <div className="col-start-2 row-start-1 inline-flex shrink-0 items-center gap-2 lg:gap-3">
        <div className={CH_BAR.envPill}>
          <span className={CH_BAR.envDot} />
          {mode === 'demo'
            ? t('Không gian Demo', 'Demo workspace')
            : t('Không gian trực tiếp', 'Live workspace')}
        </div>
        <NotificationBell mode={mode} />
        <div
          className="language-switch"
          role="group"
          aria-label={t('Ngôn ngữ giao diện', 'Interface language')}
        >
          <button
            type="button"
            lang="vi"
            aria-label="Tiếng Việt"
            title="Tiếng Việt"
            aria-pressed={locale === 'vi'}
            onClick={() => setLocale('vi')}
          >
            VI
          </button>
          <button
            type="button"
            lang="en"
            aria-label="English"
            title="English"
            aria-pressed={locale === 'en'}
            onClick={() => setLocale('en')}
          >
            EN
          </button>
        </div>
      </div>
      {mobileMenuOpen && (
        <>
          <button
            type="button"
            className={OPS.mobileBackdrop}
            aria-label={t('Đóng điều hướng', 'Close navigation')}
            onClick={() => setMobileMenuOpen(false)}
          />
          <nav
            id="inbox-mobile-navigation"
            className={OPS.mobileNav}
            aria-label={t('Điều hướng phân hệ', 'Module navigation')}
          >
            <div className={OPS.mobileNavHeader}>
              <h2>Ommi-X</h2>
              <button
                type="button"
                className={OPS.mobileClose}
                aria-label={t('Đóng điều hướng', 'Close navigation')}
                onClick={() => setMobileMenuOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className={OPS.moduleLinks}>
              {visibleMobileLinks.map(({ name, path, icon: Icon }) => (
                <NavLink
                  key={name}
                  to={path}
                  end={name !== 'Admin'}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{label(name)}</span>
                </NavLink>
              ))}
            </div>
          </nav>
        </>
      )}
    </header>
  )
}
