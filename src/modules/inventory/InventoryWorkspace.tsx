import { CatalogDialog } from './CatalogDialog'
import { useCallback, useMemo, useState } from 'react'
import { Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { AlertTriangle, Check, RefreshCw } from 'lucide-react'
import { useI18n } from '../../i18n'
import { useCatalogCategoryTree } from '../../lib/useCatalogCategoryTree'
import { InventoryExportModal } from './export/InventoryExportModal'
import { InventoryDialogs } from './InventoryDialogs'
import { InventoryContextualFilters } from './InventoryContextualFilters'
import { InventorySubNavigation } from './InventorySubNavigation'
import { InventoryFulfillmentPanel } from './InventoryFulfillmentPanel'
import { SetupPanels } from './InventorySetupPanels'
import { StockAndDocumentsPanels } from './InventoryTabStockDocuments'
import { HistoryPanels } from './InventoryHistoryPanels'
import { OperationalPanels } from './InventoryOperationalPanels'
import { PurchaseOrdersPanel } from './InventoryPurchaseOrdersPanel'
import { InventoryWorkspaceHeader } from './InventoryWorkspaceHeader'
import { InventoryWorkspaceOverview } from './InventoryWorkspaceOverview'
import { ImportApprovalQueue } from '../../components/catalog-import/ImportApprovalQueue'
import { MarketplaceInventoryPanel } from './MarketplaceInventoryPanel'
import { WarrantyAgingPanel } from './WarrantyAgingPanel'
import { InventoryLotsPage } from './InventoryLotsPage'
import { OPS } from '../../components/operationsClasses'
import { INV, INV_WS } from '../../components/inventoryShellClasses'
import { canAccessInventoryPage, getInventoryPage, stockLotsPath } from './InventoryWorkspaceRoutes'
import { useInventoryDerived } from './useInventoryDerived'
import type { InventoryPanel } from './useInventoryPageController'
import type { useInventoryPageController } from './useInventoryPageController'
import type { WarrantyAgingSummary } from '../../types/inventory'

type Controller = ReturnType<typeof useInventoryPageController>

const auditTabs = ['counts', 'reservations', 'serials', 'history'] as const
type AuditTab = (typeof auditTabs)[number]

export function InventoryWorkspace({ controller }: { controller: Controller }) {
  const { pathname } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const { t } = useI18n()
  const { categories } = useCatalogCategoryTree()
  const [exportOpen, setExportOpen] = useState(false)
  const [pendingImports, setPendingImports] = useState<number | null>(null)
  const [importError, setImportError] = useState('')
  const [warrantySummary, setWarrantySummary] = useState<WarrantyAgingSummary | null>(null)
  const [warrantyError, setWarrantyError] = useState('')
  const [marketplaceRiskCount, setMarketplaceRiskCount] = useState<number | null>(null)
  const [marketplaceError, setMarketplaceError] = useState('')
  const page = getInventoryPage(pathname)
  const data = controller.data
  const permissions = data?.permissions
  const requestedAuditTab = searchParams.get('tab')
  const auditTab: AuditTab = auditTabs.includes(requestedAuditTab as AuditTab)
    ? (requestedAuditTab as AuditTab)
    : 'counts'
  const onPendingCount = useCallback((value: number | null) => setPendingImports(value), [])
  const onImportError = useCallback((value: string) => setImportError(value), [])
  const onWarrantySummary = useCallback(
    (value: WarrantyAgingSummary | null) => setWarrantySummary(value),
    [],
  )
  const onWarrantyError = useCallback((value: string) => setWarrantyError(value), [])
  const onMarketplaceRisk = useCallback(
    (value: number | null) => setMarketplaceRiskCount(value),
    [],
  )
  const onMarketplaceError = useCallback((value: string) => setMarketplaceError(value), [])
  const changeAuditTab = (value: AuditTab) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', value)
    setSearchParams(next, { replace: true })
  }

  const filters = useMemo(
    () => ({
      warehouseFilter: controller.warehouseFilter,
      categoryFilter: page === 'stock' ? controller.categoryFilter : '',
      search: page === 'stock' ? controller.search : '',
      from: page === 'documents' || page === 'audit' ? controller.from : '',
      to: page === 'documents' || page === 'audit' ? controller.to : '',
    }),
    [
      controller.categoryFilter,
      controller.from,
      controller.search,
      controller.to,
      controller.warehouseFilter,
      page,
    ],
  )
  const derived = useInventoryDerived(data, filters, t)
  const viewPanel: InventoryPanel =
    page === 'documents'
      ? 'documents'
      : page === 'purchasing'
        ? 'purchaseOrders'
        : page === 'settings'
          ? 'warehouses'
          : page === 'audit'
            ? auditTab
            : 'stock'
  const viewController = { ...controller, panel: viewPanel }
  const pageAllowed = page ? canAccessInventoryPage(page, permissions ?? []) : false

  if (!page) return <Navigate to="/inventory" replace />
  if (data && !pageAllowed) return <Navigate to="/inventory" replace />

  if (data && pathname.replace(/\/+$/, '') === stockLotsPath) {
    return <InventoryLotsPage controller={controller} derived={derived} />
  }

  return (
    <main
      className={`${OPS.page} ${INV.page}`}
      aria-label={t('Quản lý kho', 'Inventory management')}
    >
      <InventoryWorkspaceHeader
        page={page}
        controller={controller}
        onExport={() => setExportOpen(true)}
      />
      {data && (
        <>
          <InventorySubNavigation data={data} page={page} />
          {page !== 'overview' && (page !== 'audit' || auditTab === 'history') && (
            <InventoryContextualFilters page={page} controller={controller} />
          )}
        </>
      )}
      {controller.error && (
        <div className={INV.error} role="alert">
          <AlertTriangle size={17} />
          <span>{controller.error}</span>
        </div>
      )}
      {controller.notice && (
        <div className={INV.success} role="status">
          <Check size={17} />
          <span>{controller.notice}</span>
        </div>
      )}
      {controller.loading && data && (
        <p className={INV.note} role="status">
          {t('Đang tải từ máy chủ kho…', 'Loading from inventory server…')}
        </p>
      )}
      {!data ? (
        <section className={`${INV.panel} p-5`}>
          {controller.loading ? (
            <p className={INV.note} role="status">
              {t('Đang kiểm tra phiên đăng nhập…', 'Checking your session…')}
            </p>
          ) : (
            <>
              <p className={INV.note}>
                {t('Chưa thể tải dữ liệu kho.', 'Inventory data could not be loaded.')}
              </p>
              {controller.connectionFailed && (
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={controller.busy}
                  onClick={() => void controller.refresh()}
                >
                  <RefreshCw size={15} /> {t('Thử kết nối lại', 'Retry connection')}
                </button>
              )}
            </>
          )}
        </section>
      ) : (
        <>
          {page === 'audit' && (
            <nav
              className={INV_WS.segmented}
              aria-label={t('Đối soát kho', 'Stock audit sections')}
            >
              {auditTabs.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={auditTab === tab}
                  onClick={() => changeAuditTab(tab)}
                >
                  {t(
                    {
                      counts: 'Kiểm kê',
                      reservations: 'Giữ chỗ',
                      serials: 'Serial & bảo hành',
                      history: 'Sổ cái & Nhật ký',
                    }[tab],
                    {
                      counts: 'Counts',
                      reservations: 'Reservations',
                      serials: 'Serials & Warranty',
                      history: 'Ledger & Audit',
                    }[tab],
                  )}
                </button>
              ))}
            </nav>
          )}
          <ImportApprovalQueue
            hidden={page !== 'stock'}
            compact
            onPendingCount={onPendingCount}
            onErrorChange={onImportError}
            onChanged={() => void controller.refresh()}
          />
          {canAccessInventoryPage('channels', data.permissions) && (
            <MarketplaceInventoryPanel
              hidden={page !== 'channels'}
              warehouses={data.warehouses}
              categories={categories}
              onRiskCount={onMarketplaceRisk}
              onErrorChange={onMarketplaceError}
              onChanged={() => void controller.refresh()}
            />
          )}
          {canAccessInventoryPage('audit', data.permissions) && (
            <WarrantyAgingPanel
              hidden={page !== 'audit' || auditTab !== 'serials'}
              onSummaryChange={onWarrantySummary}
              onErrorChange={onWarrantyError}
            />
          )}
          {page === 'overview' && (
            <InventoryWorkspaceOverview
              controller={controller}
              derived={derived}
              pendingImports={pendingImports}
              importError={importError}
              warrantySummary={warrantySummary}
              warrantyError={warrantyError}
              marketplaceRiskCount={marketplaceRiskCount}
              marketplaceError={marketplaceError}
            />
          )}
          {page === 'stock' && (
            <StockAndDocumentsPanels controller={viewController} derived={derived} />
          )}
          {page === 'fulfillment' && <InventoryFulfillmentPanel controller={controller} />}
          {page === 'documents' && (
            <StockAndDocumentsPanels controller={viewController} derived={derived} />
          )}
          {page === 'purchasing' && (
            <PurchaseOrdersPanel controller={viewController} derived={derived} />
          )}
          {page === 'audit' &&
            (auditTab === 'history' ? (
              <HistoryPanels controller={viewController} derived={derived} />
            ) : (
              <OperationalPanels controller={viewController} derived={derived} />
            ))}
          {page === 'settings' && <SetupPanels controller={viewController} derived={derived} />}
          {data.workspace?.page && data.workspace.pages && data.workspace.pages > 1 && (
            <nav className={INV.pagination} aria-label={t('Phân trang', 'Pagination')}>
              <button
                className="button button-secondary"
                disabled={controller.busy || controller.loading || data.workspace.page === 1}
                onClick={() => controller.setPage((data.workspace?.page ?? 1) - 1)}
              >
                {t('Trang trước', 'Previous')}
              </button>
              <span aria-live="polite">
                {t('Trang', 'Page')} {data.workspace.page} / {data.workspace.pages} ·{' '}
                {data.workspace.total} {t('kết quả', 'results')}
              </span>
              <button
                className="button button-secondary"
                disabled={
                  controller.busy ||
                  controller.loading ||
                  data.workspace.page >= data.workspace.pages
                }
                onClick={() => controller.setPage((data.workspace?.page ?? 1) + 1)}
              >
                {t('Trang sau', 'Next')}
              </button>
            </nav>
          )}
          <InventoryDialogs controller={controller} derived={derived} categories={categories} />
          {exportOpen && (
            <CatalogDialog data={data} close={() => setExportOpen(false)}>
              {(catalog) => (
                <InventoryExportModal
                  data={catalog}
                  categories={categories}
                  initialFilters={{
                    warehouseId: controller.warehouseFilter,
                    category: page === 'stock' ? controller.categoryFilter : '',
                    search: page === 'stock' ? controller.search : '',
                    fromDate: '',
                    toDate: '',
                  }}
                  close={() => setExportOpen(false)}
                />
              )}
            </CatalogDialog>
          )}
        </>
      )}
    </main>
  )
}
