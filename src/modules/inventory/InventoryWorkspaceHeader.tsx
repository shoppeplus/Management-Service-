import { Building2, Download, FileUp, Plus, RefreshCw } from 'lucide-react'
import type { InventoryPageId } from './InventoryWorkspaceRoutes'
import type { useInventoryPageController } from './useInventoryPageController'
import { INV_WS } from '../../components/inventoryShellClasses'

type Controller = ReturnType<typeof useInventoryPageController>

const titles: Record<InventoryPageId, [string, string]> = {
  overview: ['Tổng quan kho', 'Inventory overview'],
  stock: ['Tồn kho & vị trí kệ', 'Stock & shelf locations'],
  fulfillment: ['Đóng gói & hàng hoàn', 'Fulfillment & returns'],
  documents: ['Phiếu kho', 'Stock documents'],
  purchasing: ['Mua hàng', 'Purchasing'],
  channels: ['Đồng bộ tồn sàn', 'Marketplace stock sync'],
  audit: ['Kiểm kê & sổ cái', 'Counts & ledger'],
  settings: ['Thiết lập kho', 'Warehouse settings'],
}

export function InventoryWorkspaceHeader({
  page,
  controller,
  onExport,
}: {
  page: InventoryPageId
  controller: Controller
  onExport: () => void
}) {
  const { data, t } = controller
  const can = (permission: string) => Boolean(data?.permissions.includes(permission))
  const showDataActions = Boolean(data && (page === 'overview' || page === 'stock'))

  return (
    <header className={INV_WS.header}>
      <div className={INV_WS.heading}>
        <h1>{t(...titles[page])}</h1>
        {data && (
          <p className={INV_WS.tenant}>
            <Building2 size={14} aria-hidden="true" />
            {data.tenant.name}
          </p>
        )}
      </div>
      <div className={INV_WS.headerActions}>
        {showDataActions && data && (
          <button
            type="button"
            className="button button-secondary"
            disabled={controller.busy || controller.loading}
            onClick={onExport}
          >
            <Download size={15} /> {t('Xuất dữ liệu', 'Export data')}
          </button>
        )}
        {showDataActions && (can('sku.import') || can('document.create')) && data && (
          <button
            type="button"
            className="button button-secondary"
            disabled={
              controller.busy ||
              controller.loading ||
              !data.warehouses.some((warehouse) => warehouse.active)
            }
            onClick={() => controller.setProductImportOpen(true)}
          >
            <FileUp size={15} aria-hidden="true" /> {t('Nhập từ Excel', 'Import from Excel')}
          </button>
        )}
        {page === 'documents' && can('document.create') && (
          <button
            type="button"
            className="button button-primary"
            disabled={controller.busy || controller.loading || !controller.inventoryEnabled}
            onClick={() => controller.setForm('document')}
          >
            <Plus size={15} /> {t('Tạo phiếu kho', 'Create stock document')}
          </button>
        )}
        {page === 'purchasing' && can('purchaseOrder.create') && (
          <button
            type="button"
            className="button button-primary"
            disabled={controller.busy || controller.loading || !controller.inventoryEnabled}
            onClick={() => {
              controller.setRestockRequestForOrder(null)
              controller.setPurchaseOrderCreateOpen(true)
            }}
          >
            <Plus size={15} /> {t('Tạo đơn mua', 'Create purchase order')}
          </button>
        )}
        {data && page !== 'channels' && (
          <button
            type="button"
            className={INV_WS.reloadBtn}
            aria-label={t('Tải lại', 'Reload')}
            title={t('Tải lại', 'Reload')}
            disabled={controller.busy || controller.loading}
            onClick={() => void controller.refresh()}
          >
            <RefreshCw size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  )
}
