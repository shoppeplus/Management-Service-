import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  BarChart3,
  Briefcase,
  Calculator,
  Headphones,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  Menu,
  MessageSquare,
  ShoppingBag,
  ShieldCheck,
  Package,
  Settings,
  Truck,
  TrendingUp,
  Users,
  X,
  Warehouse,
} from 'lucide-react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { MainSidebar } from '../../components/Navigation'
import { ADMIN_NAV_LINKS } from '../../components/navigation/navLinks'
import { useI18n } from '../../i18n'
import { APP_MODE } from '../../services/inboxService'
import OperationsProvider from './OperationsProvider'
import { MODULE_ROUTES, OPERATIONS_MODULES } from '../../lib/routes'
import { Modal } from '../../components/shared'
import IntegrationSettingsPanel from '../../components/IntegrationSettingsPanel'
import { canAccessModule, getDefaultRoute, isAdministrator, useAppAccess } from '../../lib/access'
import { WorkspaceDialog } from './WorkspaceDialog'

const icons = {
  Admin: ShieldCheck,
  Dashboard: LayoutDashboard,
  CRM: Users,
  'Customer Care': Headphones,
  Orders: ShoppingBag,
  Logistics: Truck,
  Inventory: Warehouse,
  Products: Package,
  'Market Intelligence': TrendingUp,
  Reports: BarChart3,
  Accounting: Calculator,
  'Team & Jobs': Briefcase,
  'Leader Plans': ListChecks,
}
export default function OperationsLayout() {
  const { t, label, locale, setLocale } = useI18n()
  const access = useAppAccess()
  const location = useLocation()
  const navigate = useNavigate()
  const [menu, setMenu] = useState(false)
  const menuTrigger = useRef<HTMLButtonElement>(null)
  const mobileNav = useRef<HTMLElement>(null)
  const [dialog, setDialog] = useState<string | null>(null)
  const current =
    OPERATIONS_MODULES.find((module) => location.pathname.startsWith(module.path)) ||
    OPERATIONS_MODULES[0]
  const currentName = current.name
  const allowed = canAccessModule(currentName, access)
  const inventoryRoute = currentName === 'Inventory' || currentName === 'Products'
  const marketRoute = currentName === 'Market Intelligence'
  const accountingRoute = currentName === 'Accounting'
  const teamJobsRoute = currentName === 'Team & Jobs'
  const leaderPlansRoute = currentName === 'Leader Plans'
  const teamScopedReadRoute =
    access.role === 'manager' && ['Dashboard', 'Reports'].includes(currentName)
  const adminWorkspace = ['Admin', 'Market Intelligence'].includes(currentName)
  useEffect(() => {
    document.title = `${label(currentName)} · Ommi-X`
  }, [currentName, label])
  useEffect(() => {
    if (!menu) return
    const trigger = menuTrigger.current
    const controls = mobileNav.current?.querySelectorAll<HTMLElement>('button, a[href]')
    const first = controls?.[0]
    const last = controls?.[controls.length - 1]
    first?.focus()
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(false)
      if (event.key !== 'Tab') return
      if (document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault()
        const next = event.shiftKey ? last : first
        next?.focus()
      }
    }
    const closeOnDesktop = () => {
      if (window.innerWidth > 640) setMenu(false)
    }
    document.addEventListener('keydown', handleKey)
    window.addEventListener('resize', closeOnDesktop)
    return () => {
      document.removeEventListener('keydown', handleKey)
      window.removeEventListener('resize', closeOnDesktop)
      trigger?.focus()
    }
  }, [menu])
  const navigateModule = (name: string) => {
    const path = MODULE_ROUTES[name]
    if (path) navigate(path)
    else setDialog(name)
  }
  if (!allowed) return <Navigate to={getDefaultRoute(access)} replace />
  return (
    <div className={`app-shell ops-shell ${isAdministrator(access) ? 'admin-navigation' : ''}`}>
      <MainSidebar
        activeModule={currentName}
        onModule={navigateModule}
        onHelp={() => setDialog('help')}
        mode={APP_MODE}
        adminMode={adminWorkspace}
        topbarNavigation={!adminWorkspace}
      />
      <div className="main-area">
        <header className="ops-topbar">
          <div className="ops-brand">
            <button
              className="icon-button ops-mobile-toggle"
              ref={menuTrigger}
              aria-label={t('Mở điều hướng', 'Open navigation')}
              aria-expanded={menu}
              aria-controls="operations-navigation"
              onClick={() => setMenu(!menu)}
            >
              <Menu size={20} />
            </button>
            <span className="ommi-logo-frame" aria-hidden="true">
              <img src="/ommi-x-mark.png" alt="" />
            </span>
            <Link to={adminWorkspace ? '/admin' : getDefaultRoute(access)} aria-label="Ommi-X">
              Ommi-X
            </Link>
            <span className="ops-top-divider" />
            <span className="ops-top-context">
              {adminWorkspace
                ? t('Trung tâm quản trị', 'Administration center')
                : accountingRoute
                  ? t('Trung tâm kế toán', 'Accounting workspace')
                  : t('Trung tâm vận hành', 'Operations workspace')}
            </span>
            {adminWorkspace && (
              <nav
                className="ops-top-module-links"
                aria-label={t('Điều hướng nhanh', 'Quick navigation')}
              >
                <NavLink to="/dashboard" end>
                  <LayoutDashboard size={16} />
                  {t('Vận hành', 'Operations')}
                </NavLink>
                {canAccessModule('Team & Jobs', access) && (
                  <NavLink to="/team-jobs" end>
                    <Briefcase size={16} />
                    {t('Nhóm & Công việc', 'Team & Jobs')}
                  </NavLink>
                )}
              </nav>
            )}
            {!adminWorkspace && (
              <nav
                className="ops-top-module-links"
                aria-label={t('Điều hướng nhanh', 'Quick navigation')}
              >
                {canAccessModule('Reports', access) && (
                  <NavLink to="/reports" end>
                    <BarChart3 size={16} />
                    {t('Báo cáo', 'Reports')}
                  </NavLink>
                )}
                {canAccessModule('Admin', access) && (
                  <NavLink to="/admin" end>
                    <ShieldCheck size={16} />
                    {t('Quản trị', 'Administration')}
                  </NavLink>
                )}
              </nav>
            )}
          </div>
          <div className="ops-top-actions">
            <span
              className="ops-demo-mode"
              title={
                inventoryRoute
                  ? t('Kho · API độc lập', 'Inventory · independent API')
                  : marketRoute
                    ? t('AI thị trường · Gemini Search', 'Market AI · Gemini Search')
                    : accountingRoute
                      ? t('Kế toán · sổ sách & duyệt mua', 'Accounting · books & purchase review')
                      : APP_MODE === 'demo'
                        ? t('Demo · dữ liệu cục bộ', 'Demo · local data')
                        : t('Trực tiếp · qua API', 'Live · API adapter')
              }
            >
              <span aria-hidden="true" />
              <span className="ops-mode-full">
                {inventoryRoute
                  ? t('Kho · API độc lập', 'Inventory · independent API')
                  : marketRoute
                    ? t('AI thị trường · Gemini Search', 'Market AI · Gemini Search')
                    : accountingRoute
                      ? t('Kế toán · sổ sách & duyệt mua', 'Accounting · books & purchase review')
                      : APP_MODE === 'demo'
                        ? t('Demo · dữ liệu cục bộ', 'Demo · local data')
                        : t('Trực tiếp · qua API', 'Live · API adapter')}
              </span>
              <span className="ops-mode-short">
                {inventoryRoute
                  ? 'API'
                  : marketRoute
                    ? 'AI'
                    : accountingRoute
                      ? t('KT', 'Acct')
                      : APP_MODE === 'demo'
                        ? 'Demo'
                        : 'Live'}
              </span>
            </span>
            <div
              className="language-switch"
              role="group"
              aria-label={t('Ngôn ngữ giao diện', 'Interface language')}
            >
              <button
                lang="vi"
                aria-label="Tiếng Việt"
                aria-pressed={locale === 'vi'}
                onClick={() => setLocale('vi')}
              >
                VI
              </button>
              <button
                lang="en"
                aria-label="English"
                aria-pressed={locale === 'en'}
                onClick={() => setLocale('en')}
              >
                EN
              </button>
            </div>
            {canAccessModule('Inbox', access) && (
              <Link to="/inbox" className="ops-open-inbox">
                <MessageSquare size={14} />
                {t('Hộp thư', 'Inbox')}
                <ArrowUpRight size={13} />
              </Link>
            )}
          </div>
        </header>
        {menu && (
          <>
            <button
              type="button"
              className="ops-mobile-backdrop"
              tabIndex={-1}
              aria-label={t('Đóng lớp phủ điều hướng', 'Dismiss navigation overlay')}
              onClick={() => setMenu(false)}
            />
            <nav
              id="operations-navigation"
              ref={mobileNav}
              className="ops-mobile-navigation"
              aria-label={t('Các phân hệ vận hành', 'Operations modules')}
            >
              <div className="ops-mobile-navigation-header">
                <div>
                  <h2>
                    {adminWorkspace
                      ? t('Khu vực quản trị', 'Admin workspace')
                      : t('Điều hướng', 'Navigation')}
                  </h2>
                </div>
                <button
                  type="button"
                  className="icon-button ops-mobile-close"
                  aria-label={t('Đóng điều hướng', 'Close navigation')}
                  onClick={() => setMenu(false)}
                >
                  <X size={18} />
                </button>
              </div>
              <div className="ops-module-links">
                {currentName === 'Admin' && canAccessModule('Dashboard', access) && (
                  <Link to="/dashboard" onClick={() => setMenu(false)}>
                    <LayoutDashboard size={18} />
                    {label('Dashboard')}
                  </Link>
                )}
                {OPERATIONS_MODULES.filter(
                  (module) => currentName !== 'Admin' && canAccessModule(module.name, access),
                ).map((module) => {
                  const Icon =
                    module.path === '/employee-overview'
                      ? Users
                      : icons[module.name as keyof typeof icons]
                  const moduleLabel =
                    module.path === '/employee-overview'
                      ? t('Tổng quan nhân viên', 'Employee overview')
                      : module.name === 'Accounting'
                        ? t('Kế toán', 'Accounting')
                        : label(module.name)
                  return (
                    <NavLink key={module.path} to={module.path} onClick={() => setMenu(false)}>
                      <Icon size={18} />
                      {moduleLabel}
                    </NavLink>
                  )
                })}
                {currentName === 'Admin' &&
                  ADMIN_NAV_LINKS.map(({ path, label: names, icon: Icon }) => (
                    <NavLink key={path} to={path} end onClick={() => setMenu(false)}>
                      <Icon size={18} />
                      {t(names[0], names[1])}
                    </NavLink>
                  ))}
                {canAccessModule('Inbox', access) && (
                  <Link to="/inbox" onClick={() => setMenu(false)}>
                    <MessageSquare size={18} />
                    {label('Inbox')}
                  </Link>
                )}
              </div>
              <div className="ops-mobile-navigation-footer">
                {canAccessModule('Admin', access) && (
                  <button
                    className="ops-mobile-action"
                    onClick={() => {
                      setMenu(false)
                      setDialog('Settings')
                    }}
                  >
                    <Settings size={18} />
                    {label('Settings')}
                  </button>
                )}
                <button
                  className="ops-mobile-action"
                  onClick={() => {
                    setMenu(false)
                    setDialog('help')
                  }}
                >
                  <HelpCircle size={18} />
                  {t('Trợ giúp', 'Help')}
                </button>
              </div>
            </nav>
          </>
        )}
        <div className="ops-content">
          {inventoryRoute || marketRoute || accountingRoute || teamJobsRoute || leaderPlansRoute ? (
            <>
              <Outlet />
              {dialog && (
                <Modal
                  title={
                    dialog === 'Settings'
                      ? t('Cài đặt vận hành', 'Operations settings')
                      : dialog === 'help'
                        ? t('Các phân hệ Ommi-X', 'Ommi-X modules')
                        : marketRoute
                          ? t('Phân tích thị trường bằng AI', 'AI market intelligence')
                          : t('Quản lý kho', 'Inventory management')
                  }
                  wide={dialog === 'Settings'}
                  onClose={() => setDialog(null)}
                >
                  <div className="modal-body">
                    {dialog === 'Settings' ? (
                      <IntegrationSettingsPanel />
                    ) : (
                      <>
                        <p>
                          {dialog === 'help'
                            ? accountingRoute
                              ? t(
                                  'Đối chiếu nhà cung cấp, mặt hàng, số lượng và giá vốn trước khi duyệt. Quản lý kho chỉ nhận hàng sau khi đơn được duyệt; sổ kế toán chỉ ghi nhận bút toán đã ghi sổ.',
                                  'Verify supplier, items, quantities and costs before approval. The warehouse manager can receive goods only after approval; the ledger includes posted entries only.',
                                )
                              : leaderPlansRoute
                                ? t(
                                    'Lập kế hoạch tuần và tháng, liên kết công việc được giao và theo dõi kết quả thực tế của nhóm.',
                                    'Create weekly and monthly plans, link assigned jobs, and track your team’s actual results.',
                                  )
                                : t(
                                    'Bắt đầu từ hồ sơ khách hàng, tạo đơn hàng, xác nhận và đóng gói, sau đó tạo vận đơn. Mọi yêu cầu chăm sóc đều có thể liên kết khách hàng, đơn hàng và hội thoại.',
                                    'Start with a customer profile, create an order, confirm and pack it, then create a shipment. Support requests can be linked to customers, orders and conversations.',
                                  )
                            : marketRoute
                              ? t(
                                  'Phân tích thị trường cần API ở chế độ Live, phiên owner/admin và GEMINI_API_KEY được cấu hình trên máy chủ. Gemini tự tìm thông tin công khai trên web và trả về bản phân tích ngắn.',
                                  'Market intelligence requires the Live API, an owner/admin session, and GEMINI_API_KEY configured on the server. Gemini searches public web information and returns a concise analysis.',
                                )
                              : t(
                                  'Kho sử dụng API và phiên đăng nhập riêng. Tạo doanh nghiệp và quyền truy cập bằng công cụ quản trị server; mọi thay đổi tồn phải qua chứng từ. Xem docs/05-inventory-and-wms.md để cấu hình.',
                                  'Inventory uses its own API and login session. Provision a tenant and access through the server administration tool; all stock changes require documents. See docs/05-inventory-and-wms.md for setup.',
                                )}
                        </p>
                        <button className="button button-primary" onClick={() => setDialog(null)}>
                          {t('Đóng', 'Close')}
                        </button>
                      </>
                    )}
                  </div>
                </Modal>
              )}
            </>
          ) : (
            <OperationsProvider teamScope={teamScopedReadRoute}>
              <Outlet />
              {dialog && <WorkspaceDialog name={dialog} onClose={() => setDialog(null)} />}
            </OperationsProvider>
          )}
        </div>
      </div>
    </div>
  )
}
