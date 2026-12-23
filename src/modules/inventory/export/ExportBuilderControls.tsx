import { useId, useRef, useState } from 'react'
import { Layers, RotateCcw, SlidersHorizontal, Columns3, Check, ChevronRight } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { ExportColumnPicker } from './ExportColumnPicker'
import {
  datasetLabels,
  orderedVisibleColumns,
  type ExportDatasetKey,
  type ExportFilters,
} from './exportSchema'
import {
  exportActionButtonBase,
  exportCheckboxClass,
  exportControlInputClass,
  exportFieldClass,
  exportNativeSelectClass,
  exportToolbarButtonClass,
} from './classes'

export function ExportBuilderControls({
  available,
  selected,
  onDatasetsChange,
  activeDataset,
  onActiveDatasetChange,
  filters,
  onFiltersChange,
  onSaveColumns,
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
  onSaveColumns: () => void
  categories: string[]
  canViewCost: boolean
  columns: Partial<Record<ExportDatasetKey, string[]>>
  onColumnsChange: (value: string[]) => void
}) {
  const { t } = useI18n()
  const [editor, setEditor] = useState<'filters' | 'datasets' | 'columns' | null>(null)
  const panelId = useId()
  const activeTrigger = useRef<HTMLButtonElement>(null)
  const states = {
    all: t('Tất cả trạng thái', 'All statuses'),
    in_stock: t('Còn hàng', 'In stock'),
    low_stock: t('Sắp hết hàng', 'Low stock'),
    out_of_stock: t('Hết hàng', 'Out of stock'),
    stale: t('Chậm luân chuyển', 'Slow-moving'),
    lowOrStale: t('Sắp hết hoặc chậm luân chuyển', 'Low or slow-moving'),
  }
  const stockState = filters.lowOrStale ? 'lowOrStale' : filters.stockState
  const applied = [
    filters.category,
    filters.search,
    filters.fromDate && t('Từ ', 'From ') + filters.fromDate,
    filters.toDate && t('Đến ', 'To ') + filters.toDate,
    stockState !== 'all' && states[stockState],
    filters.groupBySku && t('Gộp theo SKU', 'Grouped by SKU'),
  ].filter(Boolean)
  const count = (dataset: ExportDatasetKey) =>
    orderedVisibleColumns(dataset, columns[dataset], canViewCost).length
  const actions = [
    ['filters', SlidersHorizontal, t('Bộ lọc', 'Filters'), applied.length || null],
    ['datasets', Layers, t('Chọn bảng', 'Tables'), selected.length],
    ['columns', Columns3, t('Chọn cột', 'Columns'), count(activeDataset)],
  ] as const
  const toggleDataset = (dataset: ExportDatasetKey, checked: boolean) => {
    const next = checked ? [...selected, dataset] : selected.filter((key) => key !== dataset)
    onDatasetsChange(next)
    if (checked) onActiveDatasetChange(dataset)
    else if (activeDataset === dataset && next[0]) onActiveDatasetChange(next[0])
  }

  return (
    <div className="mt-6 mb-3 max-[560px]:mt-[18px]">
      <div className="flex flex-wrap items-center justify-between gap-[10px]">
        <h3 className="text-[15px] font-bold text-ink-primary max-[560px]:w-full">
          {t('Xem trước', 'Preview')}
        </h3>
        <div className="flex gap-2 max-[560px]:w-full max-[560px]:gap-1">
          {actions.map(([key, Icon, label, value]) => (
            <button
              key={key}
              type="button"
              className={exportToolbarButtonClass}
              ref={editor === key ? activeTrigger : undefined}
              aria-expanded={editor === key}
              aria-controls={editor === key ? panelId : undefined}
              onClick={() => setEditor(editor === key ? null : key)}
            >
              <Icon size={15} aria-hidden="true" />
              {label}
              {value !== null && (
                <span className="rounded-[5px] bg-[#f1f3f8] px-[5px] py-[1px] text-[11px] text-[#676b82] max-[370px]:hidden">
                  {value}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      {editor !== 'filters' && applied.length > 0 && (
        <button
          type="button"
          className="mt-2 block text-left text-[12px] text-brand-primary [overflow-wrap:anywhere] hover:underline"
          onClick={() => setEditor('filters')}
        >
          {t('Đang áp dụng', 'Applied')} · {applied.join(' · ')}
        </button>
      )}
      {editor && (
        <div
          className="mt-3 rounded-[12px] border border-surface-border bg-[#f9faff] px-4 pt-[14px] pb-[10px] max-[560px]:p-[10px]"
          id={panelId}
        >
          {editor === 'datasets' && (
            <section role="group" aria-label={t('Bảng dữ liệu', 'Data tables')}>
              <div className="grid grid-cols-2 gap-x-6 max-[740px]:grid-cols-1">
                {available.map((dataset) => {
                  const checked = selected.includes(dataset)
                  return (
                    <div
                      key={dataset}
                      className="flex items-center gap-[6px] border-b border-surface-border"
                    >
                      <label className="flex min-h-[38px] flex-1 cursor-pointer flex-row items-center gap-[9px] text-[13px] font-medium">
                        <input
                          type="checkbox"
                          className={exportCheckboxClass}
                          checked={checked}
                          disabled={checked && selected.length === 1}
                          onChange={(event) => toggleDataset(dataset, event.target.checked)}
                        />
                        {datasetLabels[dataset]}
                      </label>
                      {checked && (
                        <button
                          type="button"
                          className={`${exportActionButtonBase} px-1 text-brand-primary hover:underline`}
                          aria-label={
                            t('Chọn cột cho ', 'Edit columns for ') + datasetLabels[dataset]
                          }
                          onClick={() => {
                            onActiveDatasetChange(dataset)
                            setEditor('columns')
                          }}
                        >
                          {count(dataset)} {t('cột', 'columns')}
                          <ChevronRight size={14} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )}
          {editor === 'filters' && (
            <section
              className="grid grid-cols-3 gap-[14px] max-[740px]:grid-cols-2 max-[740px]:gap-3 max-[370px]:grid-cols-1"
              role="group"
              aria-label={t('Bộ lọc dữ liệu', 'Data filters')}
            >
              <label className={exportFieldClass}>
                {t('SKU hoặc tên hàng', 'SKU or product name')}
                <input
                  type="search"
                  className={exportControlInputClass}
                  value={filters.search ?? ''}
                  maxLength={200}
                  placeholder={t('Tìm sản phẩm…', 'Find products…')}
                  onChange={(event) =>
                    onFiltersChange({ ...filters, search: event.target.value || undefined })
                  }
                />
              </label>
              <label className={exportFieldClass}>
                {t('Nhóm hàng', 'Category')}
                <select
                  className={exportNativeSelectClass}
                  value={filters.category ?? ''}
                  onChange={(event) =>
                    onFiltersChange({ ...filters, category: event.target.value || undefined })
                  }
                >
                  <option value="">{t('Tất cả nhóm hàng', 'All categories')}</option>
                  {categories.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </label>
              <label className={`${exportFieldClass} max-[560px]:col-span-full`}>
                {t('Trạng thái tồn', 'Stock status')}
                <select
                  className={exportNativeSelectClass}
                  value={stockState}
                  onChange={(event) => {
                    const value = event.target.value as keyof typeof states
                    onFiltersChange({
                      ...filters,
                      stockState: value === 'lowOrStale' ? 'all' : value,
                      lowOrStale: value === 'lowOrStale',
                    })
                  }}
                >
                  {Object.entries(states).map(([key, name]) => (
                    <option key={key} value={key}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label className={exportFieldClass}>
                {t('Từ ngày', 'From date')}
                <input
                  type="date"
                  className={exportControlInputClass}
                  value={filters.fromDate ?? ''}
                  max={filters.toDate || undefined}
                  onChange={(event) =>
                    onFiltersChange({ ...filters, fromDate: event.target.value || undefined })
                  }
                />
              </label>
              <label className={exportFieldClass}>
                {t('Đến ngày', 'To date')}
                <input
                  type="date"
                  className={exportControlInputClass}
                  value={filters.toDate ?? ''}
                  min={filters.fromDate || undefined}
                  onChange={(event) =>
                    onFiltersChange({ ...filters, toDate: event.target.value || undefined })
                  }
                />
              </label>
              <label className="flex min-h-[38px] cursor-pointer flex-row items-center gap-[9px] self-end text-[13px] font-medium max-[560px]:col-span-full">
                <input
                  type="checkbox"
                  className={exportCheckboxClass}
                  checked={filters.groupBySku}
                  onChange={(event) =>
                    onFiltersChange({ ...filters, groupBySku: event.target.checked })
                  }
                />
                {t('Gộp tồn theo SKU', 'Group stock by SKU')}
              </label>
            </section>
          )}
          {editor === 'columns' && (
            <ExportColumnPicker
              key={activeDataset}
              selected={selected}
              onActiveDatasetChange={onActiveDatasetChange}
              activeDataset={activeDataset}
              canViewCost={canViewCost}
              selectedColumns={columns[activeDataset] ?? []}
              onColumnsChange={onColumnsChange}
            />
          )}
          <div className="mt-[10px] flex flex-wrap items-center justify-between gap-[10px]">
            {editor === 'filters' && (
              <button
                type="button"
                className={`${exportActionButtonBase} hover:border-[#c8c3fb] hover:bg-brand-primary-light hover:text-brand-primary`}
                disabled={!applied.length}
                onClick={() =>
                  onFiltersChange({
                    warehouseId: filters.warehouseId,
                    stockState: 'all',
                    groupBySku: false,
                    lowOrStale: false,
                  })
                }
              >
                <RotateCcw size={14} aria-hidden="true" />
                {t('Xóa bộ lọc', 'Clear filters')}
              </button>
            )}
            {editor === 'columns' && (
              <button
                type="button"
                className={`${exportActionButtonBase} hover:border-[#c8c3fb] hover:bg-brand-primary-light hover:text-brand-primary`}
                disabled={!count(activeDataset)}
                onClick={onSaveColumns}
              >
                {t('Lưu cột yêu thích', 'Save preferred columns')}
              </button>
            )}
            <button
              type="button"
              className={`${exportActionButtonBase} ml-auto border border-[var(--control-border)] bg-white text-brand-primary hover:border-[#c8c3fb] hover:bg-brand-primary-light`}
              onClick={() => {
                activeTrigger.current?.focus()
                setEditor(null)
              }}
            >
              <Check size={15} aria-hidden="true" />
              {t('Xong', 'Done')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
