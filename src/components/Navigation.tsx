import {
  BarChart3,
  Briefcase,
  ChevronRight,
  CircleHelp,
  Calculator,
  Headphones,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Package,
  PanelLeftClose,
  Settings,
  ShieldCheck,
  ShoppingBag,
  TrendingUp,
  Truck,
  Users,
  Warehouse,
  Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { LEADER_PLANS_ENABLED } from '../lib/featureFlags'
import AccountMenu from './AccountMenu'
import { ADMIN_NAV_LINKS } from './navigation/navLinks'
import { useI18n } from '../i18n'
import { canAccessModule, getDefaultRoute, useAppAccess } from '../lib/access'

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

// Temporary navigation scope for the team's seven active tasks.
const TASK_SCOPE_MODULES = new Set([
  'Dashboard',
  'Inbox',
  'Products',
  'Team & Jobs',
  ...(LEADER_PLANS_ENABLED ? ['Leader Plans'] : []),
  'Admin',
])
const TASK_SCOPE_ADMIN_LINKS = new Set([
  '/admin/work',
  '/admin/team',
  '/admin/channels',
  '/admin/employees',
  ...(LEADER_PLANS_ENABLED ? ['/admin/leader-plans'] : []),
])

const MODULE_MANAGED_ITEMS: Record<string, [string[], string[]]> = {
  Dashboard: [
    [
      'KPI doanh thu & đơn hàng',
      'Thống kê theo danh mục sản phẩm',
      'Việc cần xử lý theo tài khoản',
    ],
    ['Revenue & order KPIs', 'Category performance breakdown', 'Account-scoped action items'],
  ],
  Inbox: [
    ['Hộp thư TikTok Shop', 'Lọc theo danh mục sản phẩm', 'Chuyển đổi đa tài khoản TikTok Shop'],
    ['TikTok Shop inbox', 'Filter by product category', 'Multi-shop TikTok switching'],
  ],
  CRM: [
    ['Hồ sơ khách hàng 360°', 'Phân hạng thành viên', 'Lịch sử tương tác đa kênh'],
    ['Customer 360° profiles', 'Membership tiers', 'Cross-channel interaction history'],
  ],
  'Customer Care': [
    ['Phiếu hỗ trợ & SLA', 'Lịch hẹn chăm sóc sau bán', 'Xử lý khiếu nại đơn hàng'],
    ['Support tickets & SLA', 'Post-sale care follow-ups', 'Order issue resolution'],
  ],
  Orders: [
    ['Máy trạng thái đơn hàng (FSM)', 'Lên đơn & giữ tồn kho', 'Đối soát thanh toán COD'],
    [
      'Order state machine (FSM)',
      'Order creation & stock reservation',
      'COD payment reconciliation',
    ],
  ],
  Logistics: [
    ['Kết nối vận chuyển GHTK', 'Tính phí & đẩy mã vận đơn', 'Theo dõi hành trình giao nhận'],
    ['GHTK carrier integration', 'Shipping fee & waybill creation', 'Real-time delivery tracking'],
  ],
  Products: [
    ['Cây danh mục sản phẩm', 'Phân loại sản phẩm con', 'Phạm vi sản phẩm theo tài khoản'],
    ['Product category tree', 'Sub-product classification', 'Account-scoped products'],
  ],
  Inventory: [
    ['Sổ cái xuất nhập tồn (Ledger)', 'Đơn mua hàng (PO)', 'Cảnh báo định mức tồn kho'],
    ['Immutable inventory ledger', 'Purchase orders (PO)', 'Low-stock threshold alerts'],
  ],
  'Market Intelligence': [
    ['Xu hướng sản phẩm AI', 'Phân tích nhu cầu thị trường', 'Gợi ý nhập hàng'],
    ['AI product trends', 'Market demand analysis', 'Restock recommendations'],
  ],
  Reports: [
    ['Báo cáo doanh số đa kênh', 'Hiệu suất xử lý nhân sự', 'Phễu chuyển đổi đơn hàng'],
    ['Omnichannel sales reports', 'Team performance metrics', 'Order conversion funnel'],
  ],
  Accounting: [
    ['Sổ cái kế toán nội bộ', 'Duyệt chi đơn nhập hàng', 'Đối soát công nợ'],
    ['Internal accounting ledger', 'Purchase order approval', 'Balance reconciliation'],
  ],
  'Team & Jobs': [
    [
      'Phân nhóm Leader (F1) – Member (F2)',
      'Phạm vi danh mục sản phẩm',
      'Giao & báo cáo tiến độ công việc',
    ],
    [
      'Leader (F1) – Member (F2) hierarchy',
      'Product category scopes',
      'Job assignment & reporting',
    ],
  ],
  'Leader Plans': [
    ['Lập kế hoạch tuần / tháng', 'Gắn công việc thực tế', 'Theo dõi tiến độ nhóm'],
    ['Weekly / monthly plans', 'Link actual work jobs', 'Track team progress'],
  ],
  Admin: [
    ['Quản lý tài khoản F0 / F1 / F2', 'Giao việc cho F1 / F2', 'Cấu hình TikTok Shop'],
    [
      'F0 / F1 / F2 account hierarchy',
      'Assign tasks to F1 / F2',
      'TikTok Shop integration settings',
    ],
  ],
}

export function MainSidebar({
  onModule,
  onHelp,
  activeModule = 'Inbox',
  adminMode = false,
  topbarNavigation = false,
}: {
  onModule: (module: string) => void
  onHelp: () => void
  mode: 'demo' | 'live'
  activeModule?: string
  adminMode?: boolean
  topbarNavigation?: boolean
}) {
  const { locale, t, label } = useI18n()
  const access = useAppAccess()
  const { pathname } = useLocation()
  const [expanded, setExpanded] = useState(false)
  const [hoveredItem, setHoveredItem] = useState<string | null>(null)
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
      className={`main-sidebar ${expanded ? 'main-sidebar-expanded' : ''}`}
      aria-label={t('Điều hướng chính', 'Main navigation')}
    >
      <div className="main-sidebar-top">
        <Link
          to={adminMode ? '/admin' : getDefaultRoute(access)}
          className="brand-mark"
          aria-label="SmartSales Suite"
          title="SmartSales Suite"
        >
          <Zap size={26} fill="currentColor" strokeWidth={1.6} />
          <span>SmartSales</span>
        </Link>
        <button
          type="button"
          className="icon-button sidebar-slide-toggle"
          aria-label={
            expanded
              ? t('Thu gọn thanh tác vụ', 'Collapse taskbar')
              : t('Mở rộng thanh tác vụ', 'Expand taskbar')
          }
          aria-expanded={expanded}
          title={
            expanded
              ? t('Thu gọn thanh tác vụ', 'Collapse taskbar')
              : t('Mở rộng thanh tác vụ', 'Expand taskbar')
          }
          onClick={() => {
            setExpanded((prev) => !prev)
            setHoveredItem(null)
          }}
        >
          {expanded ? <PanelLeftClose size={16} /> : <ChevronRight size={16} />}
        </button>
      </div>
      <div className="module-navigation">
        {adminMode
          ? visibleAdminLinks.map(({ path, label: names, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end
                aria-label={t(names[0], names[1])}
                title={t(names[0], names[1])}
                className={({ isActive }) => `module-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span>{t(names[0], names[1])}</span>
              </NavLink>
            ))
          : visibleModules.map(({ name, path, icon: Icon }) => {
              const active =
                name === 'Admin'
                  ? pathname.startsWith(path)
                  : name === 'Inbox'
                    ? activeModule === name && pathname === path
                    : activeModule === name || pathname === path
              const moduleLabel = label(name)
              const managedList = MODULE_MANAGED_ITEMS[name]?.[locale === 'vi' ? 0 : 1] ?? []
              return (
                <div
                  key={name}
                  className="module-link-wrapper"
                  onMouseEnter={() => {
                    if (!expanded) setHoveredItem(name)
                  }}
                  onMouseLeave={() => {
                    if (!expanded) setHoveredItem(null)
                  }}
                >
                  <NavLink
                    to={path}
                    end={name !== 'Admin'}
                    aria-label={moduleLabel}
                    title={moduleLabel}
                    aria-current={active ? 'page' : undefined}
                    className={`module-link ${active ? 'active' : ''}`}
                    onClick={(event) => {
                      setHoveredItem(null)
                      if (name === 'Inbox' && pathname === path) {
                        event.preventDefault()
                        onModule(name)
                      }
                    }}
                  >
                    <Icon size={18} />
                    <span>{moduleLabel}</span>
                  </NavLink>
                  {!expanded && hoveredItem === name && managedList.length > 0 && (
                    <div className="sidebar-flyout-card" role="tooltip">
                      <strong>{moduleLabel}</strong>
                      <small>{t('Các mục đang quản lý', 'Managed sections')}</small>
                      <ul>
                        {managedList.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )
            })}
      </div>
      <div className="nav-bottom">
        <button
          className="module-link nav-action"
          aria-label={t('Trợ giúp và phím tắt', 'Help and shortcuts')}
          title={t('Trợ giúp', 'Help')}
          onClick={onHelp}
        >
          <CircleHelp size={18} />
          <span>{t('Trợ giúp', 'Help')}</span>
        </button>
        {canAccessModule('Admin', access) && (
          <button
            className="module-link nav-action"
            aria-label={label('Settings')}
            title={label('Settings')}
            onClick={() => onModule('Settings')}
          >
            <Settings size={18} />
            <span>{label('Settings')}</span>
          </button>
        )}
        <AccountMenu expanded={expanded} />
      </div>
    </nav>
  )
}
