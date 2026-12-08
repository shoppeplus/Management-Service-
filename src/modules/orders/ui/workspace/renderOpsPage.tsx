import {
  AlertTriangle,
  Check,
  ClipboardList,
  PackageCheck,
  Plus,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react'
import { Metrics, ModulePageHeader } from '../../../../components/OperationsUI'
import { SalesActionForm } from '../SalesOrderPanel'
import BusinessOrderCreateForm from '../../BusinessOrderCreateForm'
import type { LiveOrdersWorkspaceViewState } from './useLiveOrdersWorkspaceModel'
import { renderOpsCard } from './renderOpsCard'

export function renderOpsPage(model: LiveOrdersWorkspaceViewState) {
  const {
    t,
    inbox,
    operationsData,
    operationsBusy,
    data,
    loading,
    busy,
    error,
    notice,
    creating,
    setCreating,
    operation,
    setOperation,
    initialCustomerId,
    refresh,
    run,
    selectedOrder,
    can,
    closeCreate,
    createBusinessOrder,
  } = model
  return (
    <main className="ops-page orders-page" aria-label={t('Đơn hàng', 'Orders')}>
      <ModulePageHeader
        eyebrow="SMARTSALES / ORDERS"
        title={t('Đơn hàng', 'Orders')}
        description={t(
          'Quản lý đơn bán và tình trạng xử lý. Sản phẩm, giá bán và số lượng khả dụng được lấy trực tiếp từ danh mục kho.',
          'Manage sales orders and their progress. Products, selling prices and available quantities come directly from inventory.',
        )}
        action={
          <div className="orders-header-actions">
            <button
              className="button button-secondary"
              disabled={loading || busy}
              onClick={() => void refresh()}
            >
              <RefreshCw size={15} />
              {t('Tải lại', 'Reload')}
            </button>
            <button
              className="button button-primary"
              disabled={!data || loading || busy || !can('salesOrder.create')}
              onClick={() => setCreating(true)}
            >
              <Plus size={16} />
              {t('Tạo đơn hàng', 'Create order')}
            </button>
          </div>
        }
      />
      {error && (
        <div className="orders-notice orders-notice-error" role="alert">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="orders-notice orders-notice-success" role="status">
          <Check size={16} />
          <span>{notice}</span>
        </div>
      )}
      {!data ? (
        <section className="ops-card orders-loading" aria-live="polite">
          {loading
            ? t('Đang tải đơn hàng…', 'Loading orders…')
            : t('Chưa thể tải dữ liệu đơn hàng.', 'Order data is unavailable.')}
        </section>
      ) : (
        <>
          {loading && (
            <p className="ops-muted" role="status">
              {t('Đang đồng bộ dữ liệu…', 'Syncing data…')}
            </p>
          )}
          <Metrics
            items={[
              {
                label: t('Tất cả đơn', 'All orders'),
                value: data.salesOrders.length,
                icon: ShoppingBag,
              },
              {
                label: t('Đơn nháp', 'Draft orders'),
                value: data.salesOrders.filter((order) => order.status === 'draft').length,
                icon: ClipboardList,
                color: 'amber',
              },
              {
                label: t('Đã giữ hàng', 'Reserved'),
                value: data.salesOrders.filter((order) => order.status === 'confirmed').length,
                icon: PackageCheck,
                color: 'blue',
              },
              {
                label: t('Đã xuất kho', 'Fulfilled'),
                value: data.salesOrders.filter((order) =>
                  ['fulfilled', 'returned'].includes(order.status),
                ).length,
                icon: Check,
                color: 'green',
              },
            ]}
          />
          {renderOpsCard(model)}
        </>
      )}
      {data && creating && (
        <BusinessOrderCreateForm
          inventory={data}
          inbox={inbox}
          operations={operationsData}
          initialCustomerId={initialCustomerId}
          busy={busy || operationsBusy || loading}
          onClose={closeCreate}
          onCreate={createBusinessOrder}
        />
      )}
      {data && selectedOrder && operation && (
        <SalesActionForm
          key={`${selectedOrder.id}-${operation.kind}`}
          order={selectedOrder}
          data={data}
          kind={operation.kind}
          run={run}
          onClose={() => setOperation(null)}
        />
      )}
    </main>
  )
}
