import { Search } from 'lucide-react'
import type { InventoryPageId } from './InventoryWorkspaceRoutes'
import type { useInventoryPageController } from './useInventoryPageController'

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
  const categories =
    page === 'stock' ? [...new Set(data.skus.map((sku) => sku.category).filter(Boolean))] : []
  const showCategory =
    page === 'stock' &&
    (controller.categoryFilter ||
      categories.length > 1 ||
      (categories.length === 1 && data.skus.some((sku) => !sku.category)))
  const showDates = page === 'documents' || page === 'audit'

  if (!showSearch && !showWarehouse && !showDates) return null
  return (
    <fieldset
      className={`inv-filters inv-contextual-filters inv-contextual-${page}`}
      disabled={busy || loading}
      aria-label={t('Bộ lọc theo ngữ cảnh', 'Contextual filters')}
    >
      {showSearch && (
        <label className="inv-search">
          <Search size={16} />
          <input
            aria-label={t('Tìm tên hàng hoặc SKU', 'Search item or SKU')}
            placeholder={t('Tìm tên hàng hoặc SKU…', 'Search item or SKU…')}
            value={controller.search}
            onChange={(event) => controller.setSearch(event.target.value)}
          />
        </label>
      )}
      {showWarehouse && (
        <label className="inv-warehouse-filter">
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
