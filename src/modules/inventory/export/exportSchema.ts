import type { WarehouseExportColumn, WarehouseExportRow } from '../../../lib/warehouseExportWriter'

export const exportDatasetKeys = [
  'stock_balances',
  'sku_catalog',
  'stock_documents',
  'ledger',
  'purchase_orders',
  'counts_and_reservations',
  'serials_and_warranties',
] as const
export type ExportDatasetKey = (typeof exportDatasetKeys)[number]
export type ExportValue = string | number | boolean | null
export type ExportRow = WarehouseExportRow
export type ExportColumn = WarehouseExportColumn & { sensitive?: boolean }
export type ExportFilters = {
  warehouseId?: string
  category?: string
  search?: string
  fromDate?: string
  toDate?: string
  stockState: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'stale'
  groupBySku: boolean
  lowOrStale: boolean
}
export type ExportResult = {
  tenantName: string
  actor: { userId: string; role: string; name: string }
  generatedAt: string
  canViewCost: boolean
  datasets: Partial<
    Record<ExportDatasetKey, { rows: ExportRow[]; totalRows: number; truncated: boolean }>
  >
}
export type ExportRequest = {
  datasets: ExportDatasetKey[]
  filters: ExportFilters
  previewOnly: boolean
}
export type QuickPreset = {
  id: string
  label: string
  labelEn: string
  datasets: ExportDatasetKey[]
  stockState: ExportFilters['stockState']
  groupBySku: boolean
  lowOrStale?: boolean
  importTemplate?: boolean
  columns?: Partial<Record<ExportDatasetKey, string[]>>
}

export const datasetLabels: Record<ExportDatasetKey, string> = {
  stock_balances: 'Tồn kho',
  sku_catalog: 'Danh mục SKU',
  stock_documents: 'Chứng từ kho',
  ledger: 'Sổ cái',
  purchase_orders: 'Đơn mua hàng',
  counts_and_reservations: 'Kiểm kê & giữ hàng',
  serials_and_warranties: 'Serial & bảo hành',
}

export const exportColumns: Record<ExportDatasetKey, ExportColumn[]> = {
  stock_balances: [
    { key: 'sku', label: 'Mã SKU' },
    { key: 'name', label: 'Tên sản phẩm' },
    { key: 'category', label: 'Nhóm hàng' },
    { key: 'subCategory', label: 'Danh mục con' },
    { key: 'warehouse', label: 'Kho' },
    { key: 'location', label: 'Vị trí' },
    { key: 'onHand', label: 'Tồn thực tế' },
    { key: 'reserved', label: 'Đang giữ' },
    { key: 'available', label: 'Tồn khả dụng' },
    { key: 'damaged', label: 'Hàng hỏng' },
    { key: 'warranty', label: 'Hàng bảo hành' },
    { key: 'averageCost', label: 'Giá vốn bình quân', sensitive: true },
    { key: 'inventoryValue', label: 'Giá trị tồn kho', sensitive: true },
    { key: 'stale', label: 'Chậm luân chuyển' },
  ],
  sku_catalog: [
    { key: 'sku', label: 'SKU' },
    { key: 'name', label: 'Tên sản phẩm' },
    { key: 'category', label: 'Danh mục Cha' },
    { key: 'subCategory', label: 'Danh mục Con' },
    { key: 'fulfillmentMode', label: 'Loại hình' },
    { key: 'unit', label: 'Đơn vị' },
    { key: 'price', label: 'Giá bán VND' },
    { key: 'onHand', label: 'Số lượng tồn' },
    { key: 'cost', label: 'Giá vốn VND', sensitive: true },
    { key: 'reorderPoint', label: 'Tồn tối thiểu' },
    { key: 'maxStock', label: 'Tồn tối đa' },
    { key: 'leadTimeDays', label: 'Thời gian nhập' },
    { key: 'serialTracked', label: 'Theo dõi Serial' },
    { key: 'warrantyMonths', label: 'Bảo hành tháng' },
    { key: 'imageUrl', label: 'URL ảnh' },
    { key: 'description', label: 'Mô tả' },
    { key: 'reserved', label: 'Đang giữ' },
    { key: 'available', label: 'Tồn khả dụng' },
    { key: 'active', label: 'Đang hoạt động' },
  ],
  stock_documents: [
    { key: 'documentNumber', label: 'Mã chứng từ' },
    { key: 'type', label: 'Loại' },
    { key: 'status', label: 'Trạng thái' },
    { key: 'warehouse', label: 'Kho' },
    { key: 'targetWarehouse', label: 'Kho đích' },
    { key: 'reference', label: 'Tham chiếu' },
    { key: 'reason', label: 'Lý do' },
    { key: 'createdAt', label: 'Ngày tạo' },
    { key: 'postedAt', label: 'Ngày ghi sổ' },
    { key: 'sku', label: 'Mã SKU' },
    { key: 'name', label: 'Tên sản phẩm' },
    { key: 'quantity', label: 'Số lượng' },
    { key: 'unitCost', label: 'Giá vốn đơn vị', sensitive: true },
    { key: 'inventoryValue', label: 'Giá trị chứng từ', sensitive: true },
  ],
  ledger: [
    { key: 'sequence', label: 'Số thứ tự' },
    { key: 'createdAt', label: 'Thời điểm' },
    { key: 'kind', label: 'Loại biến động' },
    { key: 'warehouse', label: 'Kho' },
    { key: 'location', label: 'Vị trí' },
    { key: 'sku', label: 'Mã SKU' },
    { key: 'name', label: 'Tên sản phẩm' },
    { key: 'category', label: 'Nhóm hàng' },
    { key: 'quantity', label: 'Số lượng' },
    { key: 'onHandAfter', label: 'Tồn sau giao dịch' },
    { key: 'reservationId', label: 'Mã giữ hàng' },
    { key: 'reservedDelta', label: 'Thay đổi lượng giữ' },
    { key: 'reservedAfter', label: 'Đang giữ sau giao dịch' },
    { key: 'valueChange', label: 'Thay đổi giá trị', sensitive: true },
    { key: 'valueAfter', label: 'Giá trị sau giao dịch', sensitive: true },
    { key: 'documentId', label: 'Mã chứng từ' },
  ],
  purchase_orders: [
    { key: 'number', label: 'Mã đơn mua' },
    { key: 'status', label: 'Trạng thái' },
    { key: 'warehouse', label: 'Kho' },
    { key: 'supplier', label: 'Nhà cung cấp' },
    { key: 'reference', label: 'Tham chiếu' },
    { key: 'createdAt', label: 'Ngày tạo' },
    { key: 'sku', label: 'Mã SKU' },
    { key: 'name', label: 'Tên sản phẩm' },
    { key: 'category', label: 'Nhóm hàng' },
    { key: 'quantity', label: 'Số lượng đặt' },
    { key: 'unitCost', label: 'Giá vốn đơn vị', sensitive: true },
    { key: 'receivedQuantity', label: 'Đã nhận' },
    { key: 'outstandingQuantity', label: 'Còn phải nhận' },
  ],
  counts_and_reservations: [
    { key: 'recordType', label: 'Loại bản ghi' },
    { key: 'id', label: 'Mã bản ghi' },
    { key: 'createdAt', label: 'Ngày tạo' },
    { key: 'warehouse', label: 'Kho' },
    { key: 'sku', label: 'Mã SKU' },
    { key: 'name', label: 'Tên sản phẩm' },
    { key: 'status', label: 'Trạng thái' },
    { key: 'expectedQuantity', label: 'Tồn hệ thống' },
    { key: 'countedQuantity', label: 'Tồn kiểm kê' },
    { key: 'quantity', label: 'Số lượng giữ' },
    { key: 'reference', label: 'Tham chiếu' },
  ],
  serials_and_warranties: [
    { key: 'recordType', label: 'Loại bản ghi' },
    { key: 'createdAt', label: 'Ngày tạo' },
    { key: 'serialNumber', label: 'Số serial' },
    { key: 'sku', label: 'Mã SKU' },
    { key: 'name', label: 'Tên sản phẩm' },
    { key: 'warehouse', label: 'Kho' },
    { key: 'status', label: 'Trạng thái' },
    { key: 'warrantyStartAt', label: 'Bắt đầu bảo hành' },
    { key: 'warrantyEndAt', label: 'Hết hạn bảo hành' },
    { key: 'customerName', label: 'Khách hàng' },
    { key: 'issue', label: 'Nội dung bảo hành' },
  ],
}

export const quickPresets: QuickPreset[] = [
  {
    id: 'stock-summary',
    label: 'Tồn kho tổng hợp',
    labelEn: 'Stock summary',
    datasets: ['stock_balances', 'sku_catalog'],
    stockState: 'all',
    groupBySku: false,
  },
  {
    id: 'sales-stock',
    label: 'Tồn bán hàng (không giá vốn)',
    labelEn: 'Sales stock (no costs)',
    datasets: ['sku_catalog'],
    stockState: 'all',
    groupBySku: true,
    columns: {
      sku_catalog: ['sku', 'name', 'category', 'price', 'available', 'reserved'],
    },
  },
  {
    id: 'ledger-reconciliation',
    label: 'Đối soát nhập, xuất và tồn kho',
    labelEn: 'Stock reconciliation and ledger',
    datasets: ['stock_balances', 'stock_documents', 'ledger'],
    stockState: 'all',
    groupBySku: false,
  },
  {
    id: 'replenishment',
    label: 'Hàng sắp hết và tồn đọng',
    labelEn: 'Low and slow-moving stock',
    datasets: ['stock_balances', 'purchase_orders'],
    stockState: 'all',
    groupBySku: true,
    lowOrStale: true,
  },
  {
    id: 'catalog-import-sync',
    label: 'Danh mục SKU để nhập lại',
    labelEn: 'SKU catalog for reimport',
    datasets: ['sku_catalog'],
    stockState: 'all',
    groupBySku: false,
    importTemplate: true,
    columns: {
      sku_catalog: [
        'sku',
        'name',
        'category',
        'subCategory',
        'fulfillmentMode',
        'unit',
        'price',
        'onHand',
        'cost',
        'reorderPoint',
        'maxStock',
        'leadTimeDays',
        'serialTracked',
        'warrantyMonths',
        'imageUrl',
        'description',
      ],
    },
  },
]

export function availableDatasets(permissions: string[]): ExportDatasetKey[] {
  return exportDatasetKeys.filter((dataset) => {
    if (['stock_balances', 'sku_catalog'].includes(dataset)) return true
    const allowed: Partial<Record<ExportDatasetKey, string[]>> = {
      stock_documents: ['document.', 'accounting.read'],
      ledger: ['document.', 'accounting.read'],
      purchase_orders: ['purchaseOrder.', 'accounting.read'],
      counts_and_reservations: ['count.', 'reservation.', 'accounting.read'],
      serials_and_warranties: ['warranty.', 'accounting.read'],
    }
    return permissions.some((permission) =>
      allowed[dataset]?.some((prefix) =>
        prefix.endsWith('.') ? permission.startsWith(prefix) : permission === prefix,
      ),
    )
  })
}

export function visibleColumns(key: ExportDatasetKey, canViewCost: boolean) {
  return exportColumns[key].filter((column) => canViewCost || !column.sensitive)
}

export function orderedVisibleColumns(
  key: ExportDatasetKey,
  selectedKeys: readonly string[] | undefined,
  canViewCost: boolean,
) {
  const allowed = new Map(visibleColumns(key, canViewCost).map((column) => [column.key, column]))
  return (selectedKeys ?? [])
    .map((columnKey) => allowed.get(columnKey))
    .filter((column): column is ExportColumn => Boolean(column))
}

export function readSavedExportColumns(userId: string) {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(`smartsales:inv-export-preset:${userId}`) ?? 'null',
    )
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    const parsed: Partial<Record<ExportDatasetKey, string[]>> = {}
    for (const key of exportDatasetKeys) {
      const selected = (value as Record<string, unknown>)[key]
      if (
        Array.isArray(selected) &&
        selected.every(
          (column) =>
            typeof column === 'string' &&
            exportColumns[key].some((candidate) => candidate.key === column),
        )
      )
        parsed[key] = selected
    }
    return parsed
  } catch {
    return null
  }
}

export function saveExportColumns(
  userId: string,
  columns: Partial<Record<ExportDatasetKey, string[]>>,
) {
  try {
    localStorage.setItem(`smartsales:inv-export-preset:${userId}`, JSON.stringify(columns))
    return true
  } catch {
    return false
  }
}
