import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  PackageCheck,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShoppingCart,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import type { WarrantyAgingSummary } from '../../types/inventory'
import { InventoryContextualFilters } from './InventoryContextualFilters'
import { canAccessInventoryPage } from './InventoryWorkspaceRoutes'
import type { useInventoryDerived } from './useInventoryDerived'
import type { useInventoryPageController } from './useInventoryPageController'
import { INV_WS } from '../../components/inventoryShellClasses'

type Controller = ReturnType<typeof useInventoryPageController>
type Derived = ReturnType<typeof useInventoryDerived>

export function InventoryWorkspaceOverview({
  controller,
  derived,
  pendingImports,
  importError,
  warrantySummary,
  warrantyError,
  marketplaceRiskCount,
  marketplaceError,
}: {
  controller: Controller
  derived: Derived
  pendingImports: number | null
  importError: string
  warrantySummary: WarrantyAgingSummary | null
  warrantyError: string
  marketplaceRiskCount: number | null
  marketplaceError: string
}) {
  const { data, t, locale } = controller
  if (!data) return null
  const format = new Intl.NumberFormat(locale)
  const summary = data.workspace?.summary
  const lowCount = summary?.low ?? derived.lowSkus.length
  const metrics = [
    {
      label: t('Tồn thực tế', 'On hand'),
      value: summary?.onHand ?? derived.balances.reduce((sum, row) => sum + row.onHand, 0),
    },
    {
      label: t('Đã giữ chỗ', 'Reserved'),
      value: summary?.reserved ?? derived.balances.reduce((sum, row) => sum + row.reserved, 0),
    },
    {
      label: t('Khả dụng', 'Available'),
      value: summary?.available ?? derived.balances.reduce((sum, row) => sum + row.available, 0),
    },
  ]
  const counts = data.workspace?.counts
  const openRestockCount = data.purchaseRequests.filter((req) => req.status === 'open').length
  const can = (permission: string) => data.permissions.includes(permission)
  const tasks = [
    {
      title: t('Yêu cầu nhập bổ sung (đơn thiếu hàng)', 'Open restock requests (shortages)'),
      href: '/inventory/purchasing',
      icon: ShoppingCart,
      count: openRestockCount,
      visible: canAccessInventoryPage('purchasing', data.permissions),
    },
    {
      title: t('Đơn chờ đóng gói', 'Orders awaiting packing'),
      href: '/inventory/fulfillment',
      icon: PackageCheck,
      count:
        counts?.confirmed ??
        data.salesOrders.filter((order) => order.status === 'confirmed').length,
      visible: data.permissions.includes('salesOrder.fulfill'),
    },
    {
      title: t('Phiếu kho nháp', 'Draft stock documents'),
      href: '/inventory/documents',
      icon: FileText,
      count: counts?.documents ?? data.documents.filter((doc) => doc.status === 'draft').length,
      visible: canAccessInventoryPage('documents', data.permissions),
    },
    {
      title: t('Đơn mua đang xử lý', 'Open purchase orders'),
      href: '/inventory/purchasing',
      icon: ShoppingCart,
      count:
        counts?.purchases ??
        data.purchaseOrders.filter((order) =>
          ['draft', 'approved', 'partial'].includes(order.status),
        ).length,
      visible: canAccessInventoryPage('purchasing', data.permissions),
    },
    {
      title: t('Lô Excel chờ duyệt', 'Imports awaiting approval'),
      href: '/inventory/stock',
      icon: FileSpreadsheet,
      count: pendingImports,
      error: importError,
      visible: ['sku.import', 'document.create', 'document.approve'].some((p) =>
        data.permissions.includes(p),
      ),
    },
    {
      title: t('Giữ hàng quá hạn', 'Expired reservations'),
      href: '/inventory/audit?tab=reservations',
      icon: ClipboardCheck,
      count: counts?.expired ?? derived.expiredReservationCount,
      visible:
        data.permissions.includes('reservation.release') ||
        (data.permissions.includes('reservation.expireStale') &&
          canAccessInventoryPage('audit', data.permissions)),
    },
    {
      title: t('Lô bảo hành đã hết hạn hoặc sắp hết hạn', 'Expired or critical warranty lots'),
      href: '/inventory/audit?tab=serials',
      icon: ShieldAlert,
      count: warrantySummary
        ? warrantySummary.expiredLotCount + warrantySummary.criticalLotCount
        : null,
      error: warrantyError,
      visible: canAccessInventoryPage('audit', data.permissions),
    },
    {
      title: t('Tồn kho lệch trên sàn', 'Marketplace stock discrepancies'),
      href: '/inventory/channels',
      icon: RefreshCw,
      count: marketplaceRiskCount,
      error: marketplaceError,
      visible: canAccessInventoryPage('channels', data.permissions),
    },
  ].filter((task) => task.visible)
  const pending = tasks.some((task) => task.count === null && !task.error)
  const attention = tasks.filter((task) => task.error || (task.count ?? 0) > 0)

  return (
    <div className={INV_WS.overview}>
      <section
        className="col-span-full grid grid-cols-4 gap-3 max-[1000px]:grid-cols-2 max-[520px]:grid-cols-1"
        aria-label={t('Thao tác nhanh kho', 'Quick inventory actions')}
      >
        <Link
          to="/inventory/stock"
          className="flex items-center gap-3 rounded-[10px] border border-[#e7eaf2] bg-white px-4 py-3.5 text-left shadow-[0_2px_4px_#30344305] transition hover:border-[#cfc7ed] hover:bg-[#fbf9ff]"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[9px] bg-[#f0edfc] text-brand-primary">
            <Boxes size={18} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <strong className="block text-[13px] text-ink-primary">
              {t('Xem tồn kho', 'View stock')}
            </strong>
            <small className="block text-[11.5px] text-ink-muted">
              {t('Kiểm tra số lượng từng mã hàng', 'Check quantities by SKU')}
            </small>
          </span>
        </Link>
        {can('document.create') && (
          <button
            type="button"
            disabled={controller.busy || controller.loading || !controller.inventoryEnabled}
            onClick={() => controller.setForm('document')}
            className="flex items-center gap-3 rounded-[10px] border border-[#e7eaf2] bg-white px-4 py-3.5 text-left shadow-[0_2px_4px_#30344305] transition hover:border-[#cfc7ed] hover:bg-[#fbf9ff]"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[9px] bg-[#eefaf2] text-[#226e45]">
              <Plus size={18} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <strong className="block text-[13px] text-ink-primary">
                {t('Nhập / Xuất kho', 'Stock in / out')}
              </strong>
              <small className="block text-[11.5px] text-ink-muted">
                {t('Lập phiếu nhập, xuất, chuyển kho', 'Create receipt, issue or transfer')}
              </small>
            </span>
          </button>
        )}
        {canAccessInventoryPage('purchasing', data.permissions) && (
          <Link
            to="/inventory/purchasing"
            className="flex items-center gap-3 rounded-[10px] border border-[#e7eaf2] bg-white px-4 py-3.5 text-left shadow-[0_2px_4px_#30344305] transition hover:border-[#cfc7ed] hover:bg-[#fbf9ff]"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[9px] bg-[#fff4ea] text-[#a84909]">
              <ShoppingCart size={18} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <strong className="block text-[13px] text-ink-primary">
                {t('Nhập hàng & Bổ sung', 'Restock & purchasing')}
              </strong>
              <small className="block text-[11.5px] text-ink-muted">
                {openRestockCount > 0
                  ? t(
                      `${openRestockCount} yêu cầu đang chờ nhập`,
                      `${openRestockCount} open requests`,
                    )
                  : t('Đơn mua và hàng thiếu từ đơn khách', 'Purchase orders & shortages')}
              </small>
            </span>
          </Link>
        )}
        {(can('sku.import') || can('document.create')) && (
          <button
            type="button"
            disabled={
              controller.busy ||
              controller.loading ||
              !data.warehouses.some((warehouse) => warehouse.active)
            }
            onClick={() => controller.setProductImportOpen(true)}
            className="flex items-center gap-3 rounded-[10px] border border-[#e7eaf2] bg-white px-4 py-3.5 text-left shadow-[0_2px_4px_#30344305] transition hover:border-[#cfc7ed] hover:bg-[#fbf9ff]"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[9px] bg-[#eef3fc] text-[#355ca8]">
              <FileSpreadsheet size={18} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <strong className="block text-[13px] text-ink-primary">
                {t('Nhập từ Excel', 'Import Excel')}
              </strong>
              <small className="block text-[11.5px] text-ink-muted">
                {t('Tải file tạo nhanh sản phẩm & tồn', 'Bulk upload SKUs & stock')}
              </small>
            </span>
          </button>
        )}
      </section>
      <section className={INV_WS.overviewCard} aria-labelledby="inv-stock-summary-title">
        <div className={INV_WS.overviewHead}>
          <h2 id="inv-stock-summary-title">{t('Tồn kho hiện tại', 'Current stock')}</h2>
          {data.warehouses.length > 1 || controller.warehouseFilter ? (
            <InventoryContextualFilters page="overview" controller={controller} />
          ) : (
            <span>{data.warehouses[0]?.name}</span>
          )}
        </div>
        <dl className={INV_WS.stockMetrics}>
          {metrics.map((metric) => (
            <div key={metric.label}>
              <dt>{metric.label}</dt>
              <dd>{format.format(metric.value)}</dd>
            </div>
          ))}
          <div>
            <dt>{t('SKU chạm ngưỡng nhập', 'SKUs at reorder point')}</dt>
            <dd>
              <Link
                to="/inventory/stock"
                aria-label={t(
                  `${lowCount} SKU chạm ngưỡng nhập, xem tồn kho`,
                  `${lowCount} SKUs at reorder point, view stock`,
                )}
                className={lowCount ? INV_WS.lowStock : undefined}
              >
                {format.format(lowCount)} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </dd>
          </div>
        </dl>
      </section>
      <section className={INV_WS.attention} aria-labelledby="inv-attention-title">
        <h2 id="inv-attention-title">{t('Việc cần xử lý', 'Needs attention')}</h2>
        {attention.length > 0 && (
          <ul>
            {attention.map(({ title, count, href, icon: Icon, error }) => (
              <li key={href + title}>
                <Link to={href}>
                  <span className={INV_WS.taskIcon}>
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span className={INV_WS.taskName}>
                    {title}
                    {error && <small role="alert">{error}</small>}
                  </span>
                  {error ? (
                    <AlertTriangle size={17} aria-hidden="true" />
                  ) : (
                    <strong>{format.format(count ?? 0)}</strong>
                  )}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {pending ? (
          <p className={INV_WS.taskStatus} role="status">
            {t('Đang kiểm tra cảnh báo…', 'Checking alerts…')}
          </p>
        ) : (
          attention.length === 0 && (
            <p className={INV_WS.taskStatus} role="status">
              <CheckCircle2 size={18} aria-hidden="true" />
              {t('Hiện không có việc cần xử lý.', 'No tasks need attention.')}
            </p>
          )
        )}
      </section>
    </div>
  )
}
