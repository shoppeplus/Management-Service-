import { useMemo, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Modal } from '../../../components/shared'
import { useI18n } from '../../../i18n'
import {
  createWarehouseCsv,
  createWarehouseJson,
  createWarehouseWorkbook,
} from '../../../lib/warehouseExportWriter'
import type { InventorySnapshot } from '../types'
import { ExportBuilderControls } from './ExportBuilderControls'
import { ExportModalFooter, type ExportFileFormat } from './ExportModalFooter'
import { ExportPreviewPanel } from './ExportPreviewPanel'
import { ExportQuickPresets } from './ExportQuickPresets'
import {
  availableDatasets,
  exportColumns,
  orderedVisibleColumns,
  quickPresets,
  readSavedExportColumns,
  saveExportColumns,
  visibleColumns,
  type ExportDatasetKey,
  type ExportFilters,
} from './exportSchema'
import { createWorkbookInput, selectedRows } from './exportRowsBuilder'
import { queryWarehouseExport } from './exportService'
import { useExportPreview } from './useExportPreview'
import './inventory-export.css'
import './inventory-export-columns.css'
import './inventory-export-preview.css'
import './inventory-export-footer.css'

type Props = {
  data: InventorySnapshot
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

export function InventoryExportModal({ data, initialFilters, close }: Props) {
  const { t } = useI18n()
  const available = useMemo(
    () => availableDatasets(data.permissions, data.actor.role),
    [data.permissions, data.actor.role],
  )
  const snapshotCanViewCost =
    data.balances.some(
      (row) => typeof row.inventoryValue === 'number' || typeof row.averageCost === 'number',
    ) || data.skus.some((sku) => 'cost' in sku)
  const [selected, setSelected] = useState<ExportDatasetKey[]>(() =>
    available.filter((key) => ['stock_balances', 'sku_catalog'].includes(key)),
  )
  const [activePreset, setActivePreset] = useState('stock-summary')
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
    setActivePreset(id)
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
      for (const dataset of next)
        nextColumns[dataset] =
          preset.columns?.[dataset] ??
          visibleColumns(dataset, canViewCost).map((column) => column.key)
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

  const exportFile = async () => {
    if (selected.some((dataset) => !(columns[dataset]?.length ?? 0))) {
      setError('Chọn ít nhất một cột cho mỗi bảng dữ liệu.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const exportDatasets = format === 'xlsx' ? selected : [activeDataset]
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
        const workbook = createWarehouseWorkbook(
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
      title={t('Xuất dữ liệu kho tùy chỉnh', 'Export warehouse data')}
      wide
      className="inv-export-modal"
      onClose={close}
    >
      <div className="inv-export-shell">
        <div className="inv-export-scroll">
          <ExportQuickPresets
            available={available}
            activePreset={activePreset}
            onSelect={applyPreset}
          />

          <ExportBuilderControls
            available={available}
            selected={selected}
            onDatasetsChange={(next) => {
              setActivePreset('')
              setSelected(next)
            }}
            activeDataset={activeDataset}
            onActiveDatasetChange={setActiveDataset}
            filters={filters}
            onFiltersChange={(next) => {
              setActivePreset('')
              setFilters(next)
            }}
            warehouses={data.warehouses}
            categories={categories}
            canViewCost={canViewCost}
            columns={columns}
            onColumnsChange={(value) => {
              setActivePreset('')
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

          {error && (
            <div className="inv-export-error" role="alert">
              <div className="inv-export-error-text">
                <AlertTriangle size={16} aria-hidden="true" />
                <strong>{error}</strong>
              </div>
            </div>
          )}
        </div>

        <ExportModalFooter
          format={format}
          onFormatChange={setFormat}
          busy={busy}
          canExport={Boolean(preview) && !previewError && selected.length > 0}
          notice={notice}
          onSaveColumns={() => {
            const saved = saveExportColumns(data.actor.userId, columns)
            setNotice(
              saved
                ? 'Đã lưu cấu hình cột yêu thích.'
                : 'Không thể lưu cấu hình cột trong trình duyệt này.',
            )
          }}
          close={close}
          onExport={() => void exportFile()}
        />
      </div>
    </Modal>
  )
}
