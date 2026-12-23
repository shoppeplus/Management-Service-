import {
  datasetLabels,
  orderedVisibleColumns,
  type ExportDatasetKey,
  type ExportFilters,
  type ExportResult,
} from './exportSchema'
import type {
  WarehouseExportCell,
  WarehouseExportRow,
  WarehouseExportSheet,
  WarehouseExportWorkbook,
} from '../../../lib/warehouseExportWriter'

const stockStateLabels: Record<ExportFilters['stockState'], string> = {
  all: 'Tất cả',
  in_stock: 'Còn hàng',
  low_stock: 'Sắp hết hàng',
  out_of_stock: 'Hết hàng',
  stale: 'Chậm luân chuyển',
}

const filterLabel = (filters: ExportFilters) => [
  ['Kho', filters.warehouseId || 'Tất cả'],
  ['Nhóm hàng', filters.category || 'Tất cả'],
  ['Từ khóa', filters.search || 'Không'],
  ['Từ ngày', filters.fromDate || 'Không'],
  ['Đến ngày', filters.toDate || 'Không'],
  [
    'Trạng thái tồn',
    filters.lowOrStale ? 'Sắp hết hoặc chậm luân chuyển' : stockStateLabels[filters.stockState],
  ],
  ['Gộp theo SKU', filters.groupBySku ? 'Có' : 'Không'],
]

export function createWorkbookInput(
  result: ExportResult,
  selected: ExportDatasetKey[],
  columns: Partial<Record<ExportDatasetKey, string[]>>,
  filters: ExportFilters,
): WarehouseExportWorkbook {
  const report: WarehouseExportCell[][] = [
    ['Thông tin báo cáo', 'Giá trị'],
    ['Doanh nghiệp', result.tenantName],
    ['Người xuất', result.actor.name],
    ['Vai trò', result.actor.role],
    ['Thời điểm xuất (ISO)', result.generatedAt],
    ['Thời điểm xuất (giờ địa phương)', new Date(result.generatedAt).toLocaleString()],
    ...filterLabel(filters),
    [],
    ['Bảng dữ liệu', 'Số dòng khớp', 'Đã cắt ngưỡng 10.000'],
    ...selected.map((key) => [
      datasetLabels[key],
      result.datasets[key]?.totalRows ?? 0,
      result.datasets[key]?.truncated ? 'Có' : 'Không',
    ]),
  ]
  const sheets: WarehouseExportSheet[] = selected.map((key) => {
    const activeColumns = orderedVisibleColumns(key, columns[key], result.canViewCost)
    return {
      name: datasetLabels[key],
      columns: activeColumns,
      rows: result.datasets[key]?.rows ?? [],
    }
  })
  return { report, sheets }
}

export const selectedRows = (
  result: ExportResult,
  key: ExportDatasetKey,
  columns: Partial<Record<ExportDatasetKey, string[]>>,
): WarehouseExportRow[] => {
  const visible = new Set(columns[key] ?? [])
  return (result.datasets[key]?.rows ?? []).map((row) =>
    Object.fromEntries([...visible].map((column) => [column, row[column]])),
  )
}

export function createCatalogExportRows(
  result: ExportResult,
  canViewCost: boolean,
): (string | number)[][] {
  return (result.datasets.sku_catalog?.rows ?? []).map((row) => [
    String(row.sku ?? ''),
    String(row.name ?? ''),
    String(row.category ?? ''),
    String(row.subCategory ?? ''),
    String(row.fulfillmentMode ?? 'stocked'),
    String(row.unit ?? 'Cái'),
    typeof row.price === 'number' ? row.price : '',
    typeof row.onHand === 'number' ? row.onHand : 0,
    canViewCost && typeof row.cost === 'number' ? row.cost : '',
    typeof row.reorderPoint === 'number' ? row.reorderPoint : 0,
    typeof row.maxStock === 'number' ? row.maxStock : 1000000000,
    typeof row.leadTimeDays === 'number' ? row.leadTimeDays : 0,
    row.serialTracked ? 'Có' : 'Không',
    typeof row.warrantyMonths === 'number' ? row.warrantyMonths : 0,
    String(row.imageUrl ?? ''),
    String(row.description ?? ''),
  ])
}
