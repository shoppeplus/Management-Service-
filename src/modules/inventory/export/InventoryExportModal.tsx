import { useMemo, useState } from 'react'
import { Modal } from '../../../components/shared'
import { useI18n } from '../../../i18n'
import { createCatalogExportWorkbook } from '../../../lib/excelCatalogCodec'
import {
  createWarehouseCsv,
  createWarehouseJson,
  createWarehouseWorkbook,
} from '../../../lib/warehouseExportWriter'
import type { CategoryBranch } from '../../../types/productCatalog'
import type { InventorySnapshot } from '../types'
import { ExportBuilderControls } from './ExportBuilderControls'
import { ExportModalFooter, type ExportFileFormat } from './ExportModalFooter'
import { ExportPreviewPanel } from './ExportPreviewPanel'
import { ExportQuickPresets } from './ExportQuickPresets'
import {
  availableDatasets,
  datasetLabels,
  exportColumns,
  orderedVisibleColumns,
  quickPresets,
  readSavedExportColumns,
  saveExportColumns,
  visibleColumns,
  type ExportDatasetKey,
  type ExportFilters,
} from './exportSchema'
import { createCatalogExportRows, createWorkbookInput, selectedRows } from './exportRowsBuilder'
import { queryWarehouseExport } from './exportService'
import { useExportPreview } from './useExportPreview'
import { exportModalClass, exportScrollbarClass } from './classes'

type Props = {
  data: InventorySnapshot
  categories?: CategoryBranch[]
  initialFilters: Pick<ExportFilters, 'warehouseId' | 'category' | 'search' | 'fromDate' | 'toDate'>
  close: () => void
}
const initialColumnMap = (available: ExportDatasetKey[], userId: string, cost: boolean) => {
  const saved = readSavedExportColumns(userId)
  return Object.fromEntries(
    available.map((dataset) => [
      dataset,
      (saved?.[dataset] ?? visibleColumns(dataset, cost).map((column) => column.key)).filter(
        (key) => visibleColumns(dataset, cost).some((column) => column.key === key),
      ),
    ]),
  ) as Partial<Record<ExportDatasetKey, string[]>>
}

export function InventoryExportModal({
  data,
  categories: categoryTree = [],
  initialFilters,
  close,
}: Props) {
  const { t } = useI18n()
  const available = useMemo(() => availableDatasets(data.permissions), [data.permissions])
  const snapshotCanViewCost =
    data.balances.some(
      (row) => typeof row.inventoryValue === 'number' || typeof row.averageCost === 'number',
    ) || data.skus.some((sku) => 'cost' in sku)
  const [selected, setSelected] = useState<ExportDatasetKey[]>(() =>
    available.filter((key) => ['stock_balances', 'sku_catalog'].includes(key)),
  )
  const [importTemplateMode, setImportTemplateMode] = useState(false)
  const [filters, setFilters] = useState<ExportFilters>({
    warehouseId: initialFilters.warehouseId || undefined,
    category: initialFilters.category || undefined,
    search: initialFilters.search || undefined,
    fromDate: initialFilters.fromDate || undefined,
    toDate: initialFilters.toDate || undefined,
    stockState: 'all',
    groupBySku: false,
    lowOrStale: false,
  })
  const [columns, setColumns] = useState(() =>
    initialColumnMap(available, data.actor.userId, snapshotCanViewCost),
  )
  const [activePreset, setActivePreset] = useState(() => {
    const custom = selected.some((key) => {
      const defaults = visibleColumns(key, snapshotCanViewCost)
      return (
        defaults.length !== columns[key]?.length ||
        defaults.some((column, i) => column.key !== columns[key]?.[i])
      )
    })
    return custom ? '' : 'stock-summary'
  })
  const [activeSelection, setActiveDataset] = useState<ExportDatasetKey>(
    () => selected[0] ?? available[0] ?? 'stock_balances',
  )
  const [format, setFormat] = useState<ExportFileFormat>('xlsx')
  const [previewRetry, setPreviewRetry] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const { preview, previewError, previewLoading } = useExportPreview(
    selected,
    filters,
    previewRetry,
  )
  const canViewCost = snapshotCanViewCost && preview?.canViewCost !== false
  const activeDataset = selected.includes(activeSelection)
    ? activeSelection
    : (selected[0] ?? available[0] ?? 'stock_balances')
  const activeColumns = orderedVisibleColumns(activeDataset, columns[activeDataset], canViewCost)
  const categories = [
    ...new Set(data.skus.flatMap((sku) => [sku.category, sku.subCategory ?? '']).filter(Boolean)),
  ].sort()

  const applyPreset = (id: string) => {
    const preset = quickPresets.find((item) => item.id === id)
    if (!preset) return
    const next = preset.datasets.filter((dataset) => available.includes(dataset))
    if (next.length !== preset.datasets.length) return
    setNotice('')
    setError('')
    if (preset.importTemplate) setFormat('xlsx')
    setActivePreset(id)
    setImportTemplateMode(Boolean(preset.importTemplate))
    setSelected(next)
    setActiveDataset(next[0])
    setFilters((current) => ({
      ...current,
      stockState: preset.stockState,
      groupBySku: preset.groupBySku,
      lowOrStale: preset.lowOrStale ?? false,
    }))
    setColumns((current) => {
      const nextColumns = { ...current }
      for (const dataset of next) {
        const allowedKeys = visibleColumns(dataset, canViewCost).map((column) => column.key)
        nextColumns[dataset] = preset.columns?.[dataset]
          ? preset.columns[dataset].filter((key) => allowedKeys.includes(key))
          : allowedKeys
      }
      return nextColumns
    })
  }

  const download = (blob: Blob, extension: ExportFileFormat) => {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `SmartSales-Kho-${new Date().toISOString().slice(0, 10)}.${extension}`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  const exportDatasets = format === 'xlsx' ? selected : [activeDataset]
  const emptyDataset = exportDatasets.find(
    (key) => !orderedVisibleColumns(key, columns[key], canViewCost).length,
  )
  const exportFile = async () => {
    if (emptyDataset || !preview || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await queryWarehouseExport({
        datasets: exportDatasets,
        filters,
        previewOnly: false,
      })
      const allowCosts = canViewCost && result.canViewCost
      const safeColumns = allowCosts
        ? columns
        : Object.fromEntries(
            Object.entries(columns).map(([dataset, keys]) => [
              dataset,
              keys?.filter(
                (key) =>
                  !exportColumns[dataset as ExportDatasetKey].find((column) => column.key === key)
                    ?.sensitive,
              ),
            ]),
          )
      if (format === 'xlsx') {
        const workbook =
          importTemplateMode && exportDatasets.length === 1 && exportDatasets[0] === 'sku_catalog'
            ? createCatalogExportWorkbook(
                {
                  warehouses: data.warehouses
                    .filter((item) => Boolean(item.active))
                    .map(({ code, name }) => ({ code, name })),
                  categories: categoryTree,
                },
                createCatalogExportRows(result, allowCosts),
              )
            : createWarehouseWorkbook(
                createWorkbookInput(result, exportDatasets, safeColumns, filters),
              )
        download(
          new Blob([workbook], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          }),
          'xlsx',
        )
      } else {
        const rows = selectedRows(result, activeDataset, safeColumns)
        const content =
          format === 'csv'
            ? createWarehouseCsv(
                orderedVisibleColumns(activeDataset, safeColumns[activeDataset], allowCosts),
                rows,
              )
            : createWarehouseJson(rows)
        download(
          new Blob([content], {
            type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8',
          }),
          format,
        )
      }
      setNotice(t('Đã tạo file xuất kho.', 'Warehouse export file created.'))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể xuất dữ liệu kho.')
    } finally {
      setBusy(false)
    }
  }

  const totalRows = preview?.datasets[activeDataset]?.totalRows ?? 0
  const previewRows = preview?.datasets[activeDataset]?.rows ?? []

  return (
    <Modal
      title={t('Xuất dữ liệu kho', 'Export warehouse data')}
      wide
      className={exportModalClass}
      onClose={close}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          className={`min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-5 pb-6 max-[560px]:p-[14px] ${exportScrollbarClass}`}
        >
          <fieldset
            className="m-0 min-w-0 border-0 p-0"
            disabled={busy}
            onChange={() => {
              setError('')
              setNotice('')
            }}
          >
            <ExportQuickPresets
              available={available}
              activePreset={activePreset}
              onSelect={applyPreset}
              warehouses={data.warehouses}
              warehouseId={filters.warehouseId}
              onWarehouseChange={(id) =>
                setFilters((current) => ({ ...current, warehouseId: id || undefined }))
              }
              format={format}
              onFormatChange={(next) => {
                setFormat(next)
                if (next !== 'xlsx' && importTemplateMode) {
                  setActivePreset('')
                  setImportTemplateMode(false)
                }
              }}
            />

            <ExportBuilderControls
              available={available}
              selected={selected}
              onDatasetsChange={(next) => {
                setActivePreset('')
                if (next.length !== 1 || next[0] !== 'sku_catalog') setImportTemplateMode(false)
                setSelected(next)
              }}
              activeDataset={activeDataset}
              onActiveDatasetChange={setActiveDataset}
              filters={filters}
              onFiltersChange={(next) => {
                if (
                  next.groupBySku !== filters.groupBySku ||
                  next.stockState !== filters.stockState ||
                  next.lowOrStale !== filters.lowOrStale
                )
                  setActivePreset('')
                setFilters(next)
              }}
              categories={categories}
              canViewCost={canViewCost}
              columns={columns}
              onSaveColumns={() => {
                const saved = saveExportColumns(
                  data.actor.userId,
                  Object.fromEntries(Object.entries(columns).filter(([, keys]) => keys?.length)),
                )
                setError(
                  saved
                    ? ''
                    : t(
                        'Không thể lưu cột trong trình duyệt này.',
                        'Unable to save columns in this browser.',
                      ),
                )
                setNotice(saved ? t('Đã lưu cột yêu thích.', 'Preferred columns saved.') : '')
              }}
              onColumnsChange={(value) => {
                setActivePreset('')
                setImportTemplateMode(false)
                setColumns((current) => ({ ...current, [activeDataset]: value }))
              }}
            />

            <ExportPreviewPanel
              selected={selected}
              activeDataset={activeDataset}
              onActiveDatasetChange={setActiveDataset}
              previewLoading={previewLoading}
              previewError={previewError}
              onRetry={() => setPreviewRetry((value) => value + 1)}
              rows={previewRows}
              totalRows={totalRows}
              columns={activeColumns}
              truncated={Boolean(preview?.datasets[activeDataset]?.truncated)}
            />
          </fieldset>
        </div>
        <ExportModalFooter
          format={format}
          selectedCount={selected.length}
          activeDataset={activeDataset}
          busy={busy}
          canExport={Boolean(preview) && !previewError && !emptyDataset && selected.length > 0}
          notice={notice}
          error={
            error ||
            (emptyDataset
              ? t(
                  `Chọn ít nhất một cột cho bảng ${datasetLabels[emptyDataset]}.`,
                  `Select a column for ${datasetLabels[emptyDataset]}.`,
                )
              : '')
          }
          close={close}
          onExport={() => void exportFile()}
        />
      </div>
    </Modal>
  )
}
