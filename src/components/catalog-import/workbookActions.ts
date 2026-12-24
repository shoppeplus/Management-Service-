import { createCatalogIssuesWorkbook, createCatalogWorkbook } from '../../lib/excelCatalogCodec'
import type { CatalogImportMode, ValidatedCatalogRow } from '../../lib/excelCatalogValidator'
import type { CategoryBranch } from '../../types/productCatalog'
import type { ImportWarehouse } from './types'

export const catalogImportModes: {
  value: CatalogImportMode
  vi: string
  en: string
}[] = [
  {
    value: 'opening_stock',
    vi: 'Tạo sản phẩm mới + tồn đầu kỳ',
    en: 'Create new products + opening stock',
  },
  { value: 'update_catalog', vi: 'Cập nhật thông tin sản phẩm', en: 'Update product details' },
  { value: 'reconcile_stock', vi: 'Kiểm kê và cân bằng tồn', en: 'Reconcile stock count' },
]

export function downloadWorkbook(bytes: Uint8Array, name: string) {
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export function createTemplateWorkbook(
  warehouses: ImportWarehouse[],
  categories: CategoryBranch[],
) {
  return createCatalogWorkbook({
    warehouses: warehouses
      .filter((item) => Boolean(item.active))
      .map(({ code, name }) => ({
        code,
        name,
      })),
    categories,
  })
}

export function createIssuesWorkbook(
  warehouses: ImportWarehouse[],
  categories: CategoryBranch[],
  rows: ValidatedCatalogRow[],
) {
  const issueRows = rows
    .filter((row) => row.severity !== 'valid')
    .map(({ data, issues, warnings }) => [
      data.sku,
      data.name,
      data.category,
      data.subCategory,
      data.fulfillmentMode,
      data.unit,
      data.price ?? '',
      data.quantity,
      data.cost ?? '',
      data.reorderPoint,
      data.maxStock,
      data.leadTimeDays,
      data.serialTracked ? 'Có' : 'Không',
      data.warrantyMonths,
      data.imageUrl ?? '',
      data.description ?? '',
      [...issues, ...warnings].join(' · '),
    ])
  return createCatalogIssuesWorkbook(
    {
      warehouses: warehouses
        .filter((item) => Boolean(item.active))
        .map(({ code, name }) => ({ code, name })),
      categories,
    },
    issueRows,
  )
}
