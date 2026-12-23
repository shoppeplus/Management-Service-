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
import { OPS } from '../../../../components/operationsClasses'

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
  const counts = data?.workspace?.counts
  return (
    <main className={`${OPS.page} orders-page`} aria-label={t('Đơn hàng', 'Orders')}>
      <ModulePageHeader
        eyebrow={t('QUẢN LÝ ĐƠN HÀNG', 'SMARTSALES / ORDERS')}
        title={t('Đơn hàng', 'Orders')}
        description={t(
          'Quản lý đơn bán và tình trạng xử lý. Sản phẩm, giá bán và số lượng khả dụng được lấy trực tiếp từ danh mục kho.',
          'Manage sales orders and their progress. Products, selling prices and available quantities come directly from inventory.',
        )}
        action={
          <div className="flex items-center gap-2 max-[760px]:w-full max-[760px]:[&>button]:flex-1 max-[760px]:[&>button]:justify-center">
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
        <div
          className="mb-4 flex items-start gap-[9px] rounded-[8px] border border-[#f0cbd0] bg-[#fff5f6] px-[13px] py-[11px] text-[12px] leading-[1.5] text-[#a93c4b] [&_svg]:mt-[1px] [&_svg]:shrink-0"
          role="alert"
        >
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div
          className="mb-4 flex items-start gap-[9px] rounded-[8px] border border-[#cce5d6] bg-[#f4fbf6] px-[13px] py-[11px] text-[12px] leading-[1.5] text-[#327151] [&_svg]:mt-[1px] [&_svg]:shrink-0"
          role="status"
        >
          <Check size={16} />
          <span>{notice}</span>
        </div>
      )}
      {!data ? (
        <section
          className={`${OPS.card} grid min-h-[140px] place-items-center text-[12px] text-[#858b9d]`}
          aria-live="polite"
        >
          {loading
            ? t('Đang tải đơn hàng…', 'Loading orders…')
            : t('Chưa thể tải dữ liệu đơn hàng.', 'Order data is unavailable.')}
        </section>
      ) : (
        <>
          {loading && (
            <p className={OPS.muted} role="status">
              {t('Đang đồng bộ dữ liệu…', 'Syncing data…')}
            </p>
          )}
          <Metrics
            items={[
              {
                label: t('Tất cả đơn', 'All orders'),
                value: counts?.all ?? data.salesOrders.length,
                icon: ShoppingBag,
              },
              {
                label: t('Đơn nháp', 'Draft orders'),
                value:
                  counts?.draft ??
                  data.salesOrders.filter((order) => order.status === 'draft').length,
                icon: ClipboardList,
                color: 'amber',
              },
              {
                label: t('Đã giữ hàng', 'Reserved'),
                value:
                  counts?.confirmed ??
                  data.salesOrders.filter((order) => order.status === 'confirmed').length,
                icon: PackageCheck,
                color: 'blue',
              },
              {
                label: t('Đã xuất kho', 'Fulfilled'),
                value:
                  counts?.shipped ??
                  data.salesOrders.filter((order) =>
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
