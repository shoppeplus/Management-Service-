import { Layers, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { ExportColumnPicker } from './ExportColumnPicker'
import { datasetLabels, type ExportDatasetKey, type ExportFilters } from './exportSchema'

export function ExportBuilderControls({
  available,
  selected,
  onDatasetsChange,
  activeDataset,
  onActiveDatasetChange,
  filters,
  onFiltersChange,
  warehouses,
  categories,
  canViewCost,
  columns,
  onColumnsChange,
}: {
  available: ExportDatasetKey[]
  selected: ExportDatasetKey[]
  onDatasetsChange: (datasets: ExportDatasetKey[]) => void
  activeDataset: ExportDatasetKey
  onActiveDatasetChange: (dataset: ExportDatasetKey) => void
  filters: ExportFilters
  onFiltersChange: (filters: ExportFilters) => void
  warehouses: { id: string; name: string }[]
  categories: string[]
  canViewCost: boolean
  columns: Partial<Record<ExportDatasetKey, string[]>>
  onColumnsChange: (value: string[]) => void
}) {
  const setFilter = <K extends keyof ExportFilters>(key: K, value: ExportFilters[K]) =>
    onFiltersChange({ ...filters, [key]: value })
  const hasCustomFilters = Boolean(
    filters.warehouseId ||
    filters.category ||
    filters.search ||
    filters.fromDate ||
    filters.toDate ||
    filters.stockState !== 'all' ||
    filters.lowOrStale ||
    filters.groupBySku,
  )

  const toggleDataset = (dataset: ExportDatasetKey, checked: boolean) => {
    const next = checked
      ? [...selected, dataset]
      : selected.filter((candidate) => candidate !== dataset)
    onDatasetsChange(next)
    if (checked) onActiveDatasetChange(dataset)
    else if (activeDataset === dataset && next[0]) onActiveDatasetChange(next[0])
  }

  return (
    <div className="inv-export-controls">
      <section className="inv-export-card" role="group" aria-label="Bảng dữ liệu">
        <header className="inv-export-card-head">
          <div className="inv-export-card-title">
            <Layers size={15} aria-hidden="true" />
            <span>Bảng dữ liệu</span>
          </div>
          <span className="inv-export-badge">
            {selected.length}/{available.length} đã chọn
          </span>
        </header>
        <div className="inv-export-card-content inv-export-datasets">
          {available.map((dataset) => {
            const isChecked = selected.includes(dataset)
            const isActive = activeDataset === dataset
            const colCount = (columns[dataset] ?? []).length
            return (
              <div
                key={dataset}
                className="inv-export-dataset-row"
                data-checked={isChecked || undefined}
                data-active={isActive || undefined}
              >
                <label className="inv-export-dataset-label">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(event) => toggleDataset(dataset, event.target.checked)}
                  />
                  <span>{datasetLabels[dataset]}</span>
                </label>
                {isChecked && (
                  <button
                    type="button"
                    className="inv-export-dataset-focus"
                    aria-label={`Chọn cột cho ${datasetLabels[dataset]}`}
                    onClick={() => onActiveDatasetChange(dataset)}
                  >
                    {colCount} cột
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section className="inv-export-card" role="group" aria-label="Bộ lọc dữ liệu">
        <header className="inv-export-card-head">
          <div className="inv-export-card-title">
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>Bộ lọc dữ liệu</span>
          </div>
          {hasCustomFilters && (
            <button
              type="button"
              className="inv-export-link-btn"
              onClick={() =>
                onFiltersChange({
                  stockState: 'all',
                  groupBySku: false,
                  lowOrStale: false,
                })
              }
            >
              <RotateCcw size={12} aria-hidden="true" />
              Đặt lại
            </button>
          )}
        </header>
        <div className="inv-export-card-content inv-export-filters">
          <label className="inv-export-field">
            <span>Kho</span>
            <select
              value={filters.warehouseId ?? ''}
              onChange={(event) => setFilter('warehouseId', event.target.value || undefined)}
            >
              <option value="">Tất cả kho</option>
              {warehouses.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.name}
                </option>
              ))}
            </select>
          </label>
          <label className="inv-export-field">
            <span>Nhóm hàng</span>
            <select
              value={filters.category ?? ''}
              onChange={(event) => setFilter('category', event.target.value || undefined)}
            >
              <option value="">Tất cả nhóm hàng</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <label className="inv-export-field">
            <span>Từ khóa SKU / tên</span>
            <input
              value={filters.search ?? ''}
              maxLength={200}
              placeholder="VD: SKU-001, tên hàng…"
              onChange={(event) => setFilter('search', event.target.value || undefined)}
            />
          </label>
          <label className="inv-export-field">
            <span>Trạng thái tồn</span>
            <select
              value={filters.stockState}
              onChange={(event) =>
                setFilter('stockState', event.target.value as ExportFilters['stockState'])
              }
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="in_stock">Còn tồn kho</option>
              <option value="low_stock">Chạm ngưỡng sắp hết</option>
              <option value="out_of_stock">Hết hàng</option>
              <option value="stale">Chậm luân chuyển</option>
            </select>
          </label>
          <label className="inv-export-field">
            <span>Từ ngày</span>
            <input
              type="date"
              value={filters.fromDate ?? ''}
              max={filters.toDate || undefined}
              onChange={(event) => setFilter('fromDate', event.target.value || undefined)}
            />
          </label>
          <label className="inv-export-field">
            <span>Đến ngày</span>
            <input
              type="date"
              value={filters.toDate ?? ''}
              min={filters.fromDate || undefined}
              onChange={(event) => setFilter('toDate', event.target.value || undefined)}
            />
          </label>
          <div className="inv-export-toggles">
            <label className="inv-export-toggle" data-checked={filters.lowOrStale || undefined}>
              <input
                type="checkbox"
                checked={filters.lowOrStale}
                onChange={(event) => setFilter('lowOrStale', event.target.checked)}
              />
              <span>Sắp hết hoặc chậm luân chuyển</span>
            </label>
            <label className="inv-export-toggle" data-checked={filters.groupBySku || undefined}>
              <input
                type="checkbox"
                checked={filters.groupBySku}
                onChange={(event) => setFilter('groupBySku', event.target.checked)}
              />
              <span>Gộp tổng tồn theo SKU</span>
            </label>
          </div>
        </div>
      </section>

      <ExportColumnPicker
        activeDataset={activeDataset}
        canViewCost={canViewCost}
        selectedColumns={columns[activeDataset] ?? []}
        onColumnsChange={onColumnsChange}
      />
    </div>
  )
}
