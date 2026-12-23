import {
  BarChart3,
  Briefcase,
  CircleHelp,
  Calculator,
  Headphones,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Package,
  Pin,
  Settings,
  ShieldCheck,
  ShoppingBag,
  TrendingUp,
  Truck,
  Users,
  Warehouse,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import AccountMenu from './AccountMenu'
import { ADMIN_NAV_LINKS, TASK_SCOPE_ADMIN_LINKS, TASK_SCOPE_MODULES } from './navigation/navLinks'
import { useI18n } from '../i18n'
import { canAccessModule, getDefaultRoute, useAppAccess } from '../lib/access'
import { inventoryService } from '../services/inventory'
import { InventorySidebarSubmenu } from './navigation/InventorySidebarSubmenu'
import { NAV } from './navigationClasses'

export { ChannelBar } from './navigation/ChannelBar'
export { InboxSidebar } from './navigation/InboxSidebar'

const moduleLinks: { name: string; path: string; icon: LucideIcon }[] = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Inbox', path: '/inbox', icon: Inbox },
  { name: 'CRM', path: '/customers', icon: Users },
  { name: 'Customer Care', path: '/care', icon: Headphones },
  { name: 'Orders', path: '/orders', icon: ShoppingBag },
  { name: 'Logistics', path: '/logistics', icon: Truck },
  { name: 'Products', path: '/products', icon: Package },
  { name: 'Inventory', path: '/inventory', icon: Warehouse },
  { name: 'Market Intelligence', path: '/market-intelligence', icon: TrendingUp },
  { name: 'Reports', path: '/reports', icon: BarChart3 },
  { name: 'Accounting', path: '/accounting', icon: Calculator },
  { name: 'Team & Jobs', path: '/team-jobs', icon: Briefcase },
  { name: 'Leader Plans', path: '/leader-plans', icon: ListChecks },
  { name: 'Admin', path: '/admin', icon: ShieldCheck },
]

export function MainSidebar({
  onModule,
  onHelp,
  activeModule = 'Inbox',
  adminMode = false,
  topbarNavigation = false,
  mode = 'demo',
}: {
  onModule: (module: string) => void
  onHelp: () => void
  mode: 'demo' | 'live'
  activeModule?: string
  adminMode?: boolean
  topbarNavigation?: boolean
}) {
  const { t, label } = useI18n()
  const [warrantyBadge, setWarrantyBadge] = useState<number | null>(0)
  useEffect(() => {
    if (mode !== 'live') return
    let mounted = true
    void inventoryService
      .warrantyAging({ limit: 1000 })
      .then((result) => {
        if (mounted) setWarrantyBadge(result.summary.badgeCount)
      })
      .catch(() => {
        if (mounted) setWarrantyBadge(null)
      })
    return () => {
      mounted = false
    }
  }, [mode])
  const access = useAppAccess()
  const { pathname } = useLocation()
  const [expanded, setExpanded] = useState(false)
  const [pinned, setPinned] = useState(false)
  useEffect(() => {
    if (!pinned) return
    const releaseOnNarrowScreen = () => {
      if (window.innerWidth < 1200) setPinned(false)
    }
    window.addEventListener('resize', releaseOnNarrowScreen)
    return () => window.removeEventListener('resize', releaseOnNarrowScreen)
  }, [pinned])
  const [accountOpen, setAccountOpen] = useState(false)
  const collapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isExpanded = expanded || accountOpen || pinned
  const clearCollapseTimer = () => {
    if (collapseTimer.current) clearTimeout(collapseTimer.current)
    collapseTimer.current = null
  }
  const scheduleCollapse = () => {
    clearCollapseTimer()
    collapseTimer.current = setTimeout(() => {
      setExpanded(false)
      collapseTimer.current = null
    }, 90)
  }
  useEffect(() => () => clearCollapseTimer(), [])
  const visibleModules = moduleLinks.filter(
    ({ name }) =>
      TASK_SCOPE_MODULES.has(name) &&
      canAccessModule(name, access) &&
      (!adminMode || name === 'Admin') &&
      (!topbarNavigation || adminMode || !['Admin', 'Reports'].includes(name)),
  )
  const visibleAdminLinks = ADMIN_NAV_LINKS.filter(({ path }) => TASK_SCOPE_ADMIN_LINKS.has(path))
  return (
    <nav
      className={NAV.sidebar(isExpanded)}
      data-pinned={pinned}
      aria-label={t('Điều hướng chính', 'Main navigation')}
      onMouseEnter={() => {
        if (window.innerWidth <= 640) return
        clearCollapseTimer()
        setExpanded(true)
      }}
      onMouseLeave={scheduleCollapse}
      onFocusCapture={(event) => {
        // Returning from a popover should not cancel a pending mouse-leave collapse.
        if (
          event.relatedTarget instanceof Element &&
          event.relatedTarget.closest('[role="dialog"]')?.id ===
            event.target.getAttribute('aria-controls')
        )
          return
        if (
          window.innerWidth <= 640 ||
          !(event.target instanceof HTMLElement) ||
          !event.target.matches(':focus-visible')
        )
          return
        clearCollapseTimer()
        setExpanded(true)
      }}
      onBlurCapture={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        )
          return
        clearCollapseTimer()
        setExpanded(false)
      }}
    >
      <div className={NAV.top(isExpanded)}>
        <Link
          to={adminMode ? '/admin' : getDefaultRoute(access)}
          className={NAV.brandMark(isExpanded)}
          aria-label="Ommi-X"
          title="Ommi-X"
        >
          <span className="ommi-logo-frame" aria-hidden="true">
            <img src="/ommi-x-mark.png" alt="" />
          </span>
          <span className={NAV.brandText(isExpanded)}>Ommi-X</span>
        </Link>
        {isExpanded && (
          <button
            type="button"
            className={NAV.pinButton}
            aria-pressed={pinned}
            aria-label={t('Ghim menu', 'Pin sidebar')}
            title={pinned ? t('Bỏ ghim menu', 'Unpin sidebar') : t('Ghim menu', 'Pin sidebar')}
            onClick={() => setPinned(!pinned)}
          >
            <Pin size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <div className={NAV.moduleNav(isExpanded)}>
        {adminMode
          ? visibleAdminLinks.map(({ path, label: names, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end
                aria-label={t(names[0], names[1])}
                title={t(names[0], names[1])}
                className={({ isActive }) => NAV.moduleLink(isExpanded, isActive)}
              >
                <Icon size={18} />
                <span>{t(names[0], names[1])}</span>
              </NavLink>
            ))
          : visibleModules.map(({ name, path, icon: Icon }) => {
              if (name === 'Inventory') {
                const inInventory = pathname === path || pathname.startsWith(path + '/')
                return (
                  <InventorySidebarSubmenu
                    key={inInventory ? 'inventory-active' : 'inventory'}
                    expanded={isExpanded}
                    active={inInventory}
                    onExpand={() => {
                      clearCollapseTimer()
                      setExpanded(true)
                    }}
                    icon={Icon}
                    permissions={access.permissions}
                    warrantyBadge={mode === 'live' ? warrantyBadge : 0}
                  />
                )
              }
              const active =
                name === 'Admin'
                  ? pathname.startsWith(path)
                  : name === 'Inbox'
                    ? activeModule === name && pathname === path
                    : activeModule === name || pathname === path
              const moduleLabel = label(name)
              return (
                <div key={name} className={NAV.moduleLinkWrapper}>
                  <NavLink
                    to={path}
                    end={name !== 'Admin'}
                    aria-label={moduleLabel}
                    title={moduleLabel}
                    aria-current={active ? 'page' : undefined}
                    className={NAV.moduleLink(isExpanded, active)}
                    onClick={(event) => {
                      if (name === 'Inbox' && pathname === path) {
                        event.preventDefault()
                        onModule(name)
                      }
                    }}
                  >
                    <Icon size={18} />
                    <span>{moduleLabel}</span>
                  </NavLink>
                </div>
              )
            })}
      </div>
      <div className={NAV.navBottom(isExpanded)}>
        <button
          className={`${NAV.moduleLink(isExpanded, false, false)} font-[inherit]`}
          aria-label={t('Trợ giúp và phím tắt', 'Help and shortcuts')}
          title={t('Trợ giúp', 'Help')}
          onClick={onHelp}
        >
          <CircleHelp size={18} />
          <span>{t('Trợ giúp', 'Help')}</span>
        </button>
        {canAccessModule('Admin', access) && (
          <button
            className={`${NAV.moduleLink(isExpanded, false, false)} font-[inherit]`}
            aria-label={label('Settings')}
            title={label('Settings')}
            onClick={() => onModule('Settings')}
          >
            <Settings size={18} />
            <span>{label('Settings')}</span>
          </button>
        )}
        <AccountMenu expanded={isExpanded} onOpenChange={setAccountOpen} />
      </div>
    </nav>
  )
}
