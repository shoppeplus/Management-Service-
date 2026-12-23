import { Search } from 'lucide-react'
import type { InventoryPageId } from './InventoryWorkspaceRoutes'
import type { useInventoryPageController } from './useInventoryPageController'
import { INV_WS } from '../../components/inventoryShellClasses'

type Controller = ReturnType<typeof useInventoryPageController>

export function InventoryContextualFilters({
  page,
  controller,
}: {
  page: InventoryPageId
  controller: Controller
}) {
  const { data, t, busy, loading } = controller
  if (!data || !['overview', 'stock', 'documents', 'audit', 'purchasing'].includes(page))
    return null
  const showSearch = page === 'stock'
  const showWarehouse = data.warehouses.length > 1 || Boolean(controller.warehouseFilter)
  const groups = data.workspace?.categories ?? [...new Set(data.skus.map((s) => s.category))]
  const categories = groups.filter(Boolean)
  const showCategory = page === 'stock' && (controller.categoryFilter || groups.length > 1)
  const showDates = page === 'documents' || page === 'audit'

  if (!showSearch && !showWarehouse && !showDates) return null
  const layoutClass =
    page === 'stock'
      ? INV_WS.filtersStock
      : page === 'purchasing'
        ? INV_WS.filtersPurchasing
        : page === 'overview'
          ? INV_WS.filtersOverview
          : INV_WS.filtersDefault
  return (
    <fieldset
      className={`${INV_WS.filtersBase} ${layoutClass}`}
      disabled={busy || (loading && !showSearch)}
      aria-label={t('Bộ lọc theo ngữ cảnh', 'Contextual filters')}
    >
      {showSearch && (
        <label className={INV_WS.filterSearch}>
          <span>{t('Tìm kiếm', 'Search')}</span>
          <div className="relative">
            <Search size={16} />
            <input
              aria-label={t('Tìm tên hàng hoặc SKU', 'Search item or SKU')}
              placeholder={t('Tìm tên hàng hoặc SKU…', 'Search item or SKU…')}
              maxLength={200}
              value={controller.search}
              onChange={(event) => controller.setSearch(event.target.value)}
            />
          </div>
        </label>
      )}
      {showWarehouse && (
        <label
          className={
            page === 'documents' || page === 'audit' ? 'max-[640px]:col-span-full' : undefined
          }
        >
          <span>{t('Kho', 'Warehouse')}</span>
          <select
            value={controller.warehouseFilter}
            onChange={(event) => controller.setWarehouseFilter(event.target.value)}
          >
            <option value="">{t('Tất cả kho', 'All warehouses')}</option>
            {data.warehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {showCategory && (
        <label>
          <span>{t('Nhóm hàng', 'Category')}</span>
          <select
            value={controller.categoryFilter}
            onChange={(event) => controller.setCategoryFilter(event.target.value)}
          >
            <option value="">{t('Tất cả nhóm', 'All categories')}</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
      )}
      {showDates && (
        <>
          <label>
            <span>{t('Từ ngày', 'From date')}</span>
            <input
              type="date"
              value={controller.from}
              max={controller.to || undefined}
              onChange={(event) => controller.setFrom(event.target.value)}
            />
          </label>
          <label>
            <span>{t('Đến ngày', 'To date')}</span>
            <input
              type="date"
              value={controller.to}
              min={controller.from || undefined}
              onChange={(event) => controller.setTo(event.target.value)}
            />
          </label>
        </>
      )}
    </fieldset>
  )
}
