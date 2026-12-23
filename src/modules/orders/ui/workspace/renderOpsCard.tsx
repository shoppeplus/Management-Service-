import { EmptyState, SearchToolbar } from '../../../../components/OperationsUI'
import type { LiveOrdersWorkspaceViewState } from './useLiveOrdersWorkspaceModel'
import { renderOrdersProductCell } from './renderOrdersProductCell'
import type { OrderStatus } from './orderTypes'
import { OPS } from '../../../../components/operationsClasses'
import { INV } from '../../../../components/inventoryShellClasses'

export function renderOpsCard(model: LiveOrdersWorkspaceViewState) {
  const {
    t,
    data,
    search,
    setSearch,
    warehouseFilter,
    setWarehouseFilter,
    statusFilter,
    setStatusFilter,
    orders,
    statusLabel,
  } = model
  if (!data) return null
  const { page = 1, pages = 1, total = orders.length } = data.workspace ?? {}
  return (
    <section className={`${OPS.card} orders-card`}>
      <div className={OPS.cardHeading}>
        <div>
          <h2>{t('Danh sách đơn hàng', 'Order list')}</h2>
          <span className={OPS.muted}>{t(`${total} đơn hàng`, `${total} orders`)}</span>
        </div>
      </div>
      <SearchToolbar
        value={search}
        onChange={setSearch}
        placeholder={t('Tìm mã đơn, khách hàng, SKU…', 'Search order, customer or SKU…')}
      >
        <select
          className={OPS.filterSelect}
          aria-label={t('Lọc kho', 'Filter warehouse')}
          value={warehouseFilter}
          onChange={(event) => setWarehouseFilter(event.target.value)}
        >
          <option value="">{t('Tất cả kho', 'All warehouses')}</option>
          {data.warehouses.map((warehouse) => (
            <option key={warehouse.id} value={warehouse.id}>
              {warehouse.name}
            </option>
          ))}
        </select>
        <select
          className={OPS.filterSelect}
          aria-label={t('Lọc trạng thái đơn hàng', 'Filter order status')}
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as OrderStatus | 'all')}
        >
          <option value="all">{t('Mọi trạng thái', 'All statuses')}</option>
          {(['draft', 'confirmed', 'fulfilled', 'returned', 'cancelled'] as OrderStatus[]).map(
            (status) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ),
          )}
        </select>
      </SearchToolbar>
      {orders.length ? (
        <div className={OPS.tableWrap}>
          <table className={OPS.table}>
            <thead>
              <tr>
                <th>{t('Mã đơn', 'Order')}</th>
                <th>{t('Khách hàng', 'Customer')}</th>
                <th>{t('Kho', 'Warehouse')}</th>
                <th>{t('Sản phẩm', 'Products')}</th>
                <th>{t('Giá trị đơn', 'Order value')}</th>
                <th>{t('Trạng thái', 'Status')}</th>
                <th>{t('Thao tác', 'Actions')}</th>
              </tr>
            </thead>
            {renderOrdersProductCell(model)}
          </table>
        </div>
      ) : (
        <EmptyState
          message={t('Không có đơn hàng phù hợp.', 'No matching orders.')}
          onClear={() => {
            setSearch('')
            setWarehouseFilter('')
            setStatusFilter('all')
          }}
        />
      )}
      {pages > 1 && (
        <nav className={INV.pagination} aria-label={t('Phân trang đơn hàng', 'Order pagination')}>
          <button
            className="button button-secondary"
            disabled={model.busy || model.loading || page === 1}
            onClick={() => model.setPage(page - 1)}
          >
            {t('Trang trước', 'Previous')}
          </button>
          <span aria-live="polite">
            {t('Trang', 'Page')} {page} / {pages}
          </span>
          <button
            className="button button-secondary"
            disabled={model.busy || model.loading || page >= pages}
            onClick={() => model.setPage(page + 1)}
          >
            {t('Trang sau', 'Next')}
          </button>
        </nav>
      )}
    </section>
  )
}
