import { AlertTriangle, Check, RefreshCw, ShieldCheck } from 'lucide-react'
import { ModulePageHeader } from '../../components/OperationsUI'
import './inventory.css'
import { InventoryCatalogPanel, InventoryOverview } from './InventoryCatalogAndOverview'
import { InventoryDialogs } from './InventoryDialogs'
import { HistoryPanels } from './InventoryHistoryPanels'
import { OperationalPanels } from './InventoryOperationalPanels'
import { PurchaseOrdersPanel } from './InventoryPurchaseOrdersPanel'
import { SetupPanels } from './InventorySetupPanels'
import { StockAndDocumentsPanels } from './InventoryTabStockDocuments'
import { useInventoryDerived } from './useInventoryDerived'
import { useInventoryPageController } from './useInventoryPageController'

export default function InventoryPage({ catalogOnly = false }: { catalogOnly?: boolean }) {
  const controller = useInventoryPageController({ catalogOnly })
  const { data, loading, busy, error, notice, connectionFailed, tab, setTab, t, refresh } =
    controller
  const can = (action: string) => Boolean(data?.permissions.includes(action))
  const derived = useInventoryDerived(
    data,
    {
      warehouseFilter: controller.warehouseFilter,
      categoryFilter: controller.categoryFilter,
      search: controller.search,
      from: controller.from,
      to: controller.to,
    },
    t,
    can,
  )

  return (
    <main
      className={`ops-page inventory-page ${catalogOnly ? 'inventory-catalog-page' : ''}`}
      aria-label={
        catalogOnly ? t('Sản phẩm', 'Products') : t('Quản lý kho', 'Inventory management')
      }
    >
      <ModulePageHeader
        eyebrow={catalogOnly ? 'SMARTSALES / CATALOG' : 'SMARTSALES / INVENTORY'}
        title={catalogOnly ? t('Sản phẩm', 'Products') : t('Quản lý kho hàng', 'Inventory')}
        description={
          catalogOnly
            ? t(
                'Quản lý danh mục hàng hóa, giá bán và tình trạng tồn kho trong một nơi.',
                'Manage your item catalog, selling prices and stock availability in one place.',
              )
            : t(
                'Theo dõi hàng hóa, nhập xuất, đơn mua và tồn kho trên cùng một màn hình.',
                'Track products, receipts, issues, purchase orders and stock in one workspace.',
              )
        }
        action={
          <div className="inv-actions">
            <button
              className="button button-secondary"
              disabled={busy || loading}
              onClick={() => void refresh()}
            >
              <RefreshCw size={15} />
              {t('Tải lại', 'Reload')}
            </button>
          </div>
        }
      />
      {error && (
        <div className="inv-error" role="alert">
          <AlertTriangle size={17} />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="inv-success" role="status">
          <Check size={17} />
          <span>{notice}</span>
        </div>
      )}
      {loading && data && (
        <p className="inv-note" role="status">
          {t('Đang tải từ máy chủ kho…', 'Loading from inventory server…')}
        </p>
      )}
      {!data ? (
        <section className="inv-panel inv-unavailable">
          {loading ? (
            <p className="inv-note" role="status">
              {t('Đang kiểm tra phiên đăng nhập…', 'Checking your session…')}
            </p>
          ) : (
            <>
              <p className="inv-note">
                {t('Chưa thể tải dữ liệu kho.', 'Inventory data could not be loaded.')}
              </p>
              {connectionFailed && (
                <button
                  className="button button-secondary"
                  disabled={busy}
                  onClick={() => void refresh()}
                >
                  <RefreshCw size={15} />
                  {t('Thử kết nối lại', 'Retry connection')}
                </button>
              )}
            </>
          )}
        </section>
      ) : (
        <>
          <div className="inv-tenant">
            <span>
              <ShieldCheck size={15} />
              <strong>{data.tenant.name}</strong>
            </span>
            <span>
              {t('Quyền', 'Role')}: {data.actor.role}
            </span>
            <span>{t('API kho · dữ liệu máy chủ', 'Inventory API · server data')}</span>
          </div>
          <InventoryOverview controller={controller} derived={derived} />
          {catalogOnly ? (
            <InventoryCatalogPanel controller={controller} derived={derived} />
          ) : (
            <>
              <nav className="inv-tabs" aria-label={t('Chức năng kho', 'Inventory sections')}>
                {derived.inventoryTabs.map(([key, label]) => (
                  <button
                    key={key}
                    aria-current={tab === key ? 'page' : undefined}
                    disabled={busy || loading}
                    onClick={() => setTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </nav>
              {tab === 'stock' || tab === 'documents' ? (
                <StockAndDocumentsPanels controller={controller} derived={derived} />
              ) : null}
              {tab === 'purchaseOrders' && (
                <PurchaseOrdersPanel controller={controller} derived={derived} />
              )}
              {tab === 'warehouses' && <SetupPanels controller={controller} derived={derived} />}
              {tab === 'reservations' || tab === 'counts' || tab === 'serials' ? (
                <OperationalPanels controller={controller} derived={derived} />
              ) : null}
              {tab === 'history' && <HistoryPanels controller={controller} derived={derived} />}
            </>
          )}
          <InventoryDialogs controller={controller} derived={derived} />
        </>
      )}
    </main>
  )
}
