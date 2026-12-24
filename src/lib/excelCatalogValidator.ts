import { CatalogFileError } from './catalogFileError'
import { foldCatalogText, matchesLabel } from './catalogBranches'
import type { CategoryBranch } from '../types/productCatalog'

export type CatalogImportMode = 'opening_stock' | 'update_catalog' | 'reconcile_stock'
export type RowSeverity = 'valid' | 'warning' | 'error'

export interface CatalogImportRow {
  sku: string
  name: string
  category: string
  subCategory: string
  fulfillmentMode: 'stocked' | 'bundle' | 'preorder' | 'gift'
  unit: string
  price?: number
  quantity: number
  cost?: number
  reorderPoint: number
  maxStock: number
  leadTimeDays: number
  serialTracked: boolean
  warrantyMonths: number
  imageUrl?: string
  description?: string
}

export interface ValidatedCatalogRow {
  line: number
  data: CatalogImportRow
  severity: RowSeverity
  issues: string[]
  warnings: string[]
}

export interface ExistingCatalogSku {
  sku: string
  cost?: number
  onHand?: number
}

export function parseVndInteger(input: unknown): { value?: number; error?: string } {
  if (input === null || input === undefined || input === '') return {}
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return { error: 'Phải nhập một số nguyên VND hợp lệ.' }
    if (input < 0) return { error: 'Giá trị VND không được âm.' }
    if (!Number.isSafeInteger(input)) return { error: 'Giá trị VND phải là số nguyên.' }
    return { value: input }
  }
  if (typeof input !== 'string') return { error: 'Giá trị VND không hợp lệ.' }
  let text = input
    .trim()
    .replace(/(?:vnd|đ|₫)/gi, '')
    .replace(/\s/g, '')
  if (!text) return {}
  const negative = text.startsWith('-') || /^\(.*\)$/.test(text)
  if (negative) return { error: 'Giá trị VND không được âm.' }
  text = text.replace(/^\+/, '')
  const grouped = /^\d{1,3}(?:[.,]\d{3})+$/.test(text)
  if (grouped) text = text.replace(/[.,]/g, '')
  else if (/^\d+[.,]\d+$/.test(text)) text = text.replace(',', '.')
  else if (!/^\d+$/.test(text)) return { error: 'Giá trị VND không hợp lệ.' }
  const number = Number(text)
  if (!Number.isSafeInteger(number)) return { error: 'Giá trị VND phải là số nguyên an toàn.' }
  if (number < 0) return { error: 'Giá trị VND không được âm.' }
  return { value: number }
}

const headers = new Map<string, keyof CatalogImportRow>([
  ['sku', 'sku'],
  ['ma sku', 'sku'],
  ['ten san pham', 'name'],
  ['danh muc cha', 'category'],
  ['nhom hang', 'category'],
  ['danh muc con', 'subCategory'],
  ['loai hinh', 'fulfillmentMode'],
  ['don vi', 'unit'],
  ['gia ban vnd', 'price'],
  ['so luong ton', 'quantity'],
  ['ton thuc te', 'quantity'],
  ['gia von vnd', 'cost'],
  ['ton toi thieu', 'reorderPoint'],
  ['nguong nhap', 'reorderPoint'],
  ['ton toi da', 'maxStock'],
  ['thoi gian nhap', 'leadTimeDays'],
  ['theo doi serial', 'serialTracked'],
  ['bao hanh thang', 'warrantyMonths'],
  ['url anh', 'imageUrl'],
  ['mo ta', 'description'],
])

export function rowsFromSheet(rows: string[][]): Record<string, unknown>[] {
  if (rows.length - 1 > 500) throw new CatalogFileError('rows')
  const columnKeys = rows[0]?.map((header) => headers.get(foldCatalogText(header)))
  if (!columnKeys?.includes('sku') || !columnKeys.includes('name'))
    throw new CatalogFileError('columns')
  return rows
    .slice(1)
    .map((cells) =>
      Object.fromEntries(
        columnKeys.flatMap((key, index) => (key ? [[key, cells[index] ?? '']] : [])),
      ),
    )
}

const numberField = (
  row: Record<string, unknown>,
  key: string,
  label: string,
  issues: string[],
  defaultValue?: number,
) => {
  const result = parseVndInteger(row[key])
  if (result.error) issues.push(`${label}: ${result.error}`)
  return result.value ?? defaultValue
}

const modeFrom = (value: unknown) => {
  const normalized = foldCatalogText(String(value ?? 'stocked'))
  const modes: Record<string, CatalogImportRow['fulfillmentMode']> = {
    stocked: 'stocked',
    'hang kho': 'stocked',
    bundle: 'bundle',
    combo: 'bundle',
    preorder: 'preorder',
    'dat truoc': 'preorder',
    gift: 'gift',
    'qua tang': 'gift',
  }
  return modes[normalized]
}

const boolFrom = (value: unknown, issues: string[]) => {
  const normalized = foldCatalogText(String(value ?? ''))
  if (['1', 'true', 'yes', 'co', 'x'].includes(normalized)) return true
  if (['', '0', 'false', 'no', 'khong'].includes(normalized)) return false
  issues.push('Theo dõi Serial chỉ nhận Có hoặc Không.')
  return false
}

const resolveCategoryMatch = (row: CatalogImportRow, categories: CategoryBranch[]) => {
  if (!row.category) return { matched: false, parent: undefined, child: undefined }
  const parent = categories.find((item) => !item.parentId && matchesLabel(item, row.category))
  if (!parent) return { matched: false, parent: undefined, child: undefined }
  if (!row.subCategory) return { matched: true, parent, child: undefined }
  const child = parent.children.find((item) => matchesLabel(item, row.subCategory))
  return { matched: Boolean(child), parent, child }
}

function normalizeRow(raw: Record<string, unknown>, line: number): ValidatedCatalogRow {
  const issues: string[] = []
  const sku = String(raw.sku ?? '')
    .trim()
    .toUpperCase()
  const name = String(raw.name ?? '').trim()
  const mode = modeFrom(raw.fulfillmentMode)
  if (!sku) issues.push('Thiếu SKU.')
  if (sku.length > 50) issues.push('SKU tối đa 50 ký tự.')
  if (!name) issues.push('Thiếu tên sản phẩm.')
  if (name.length > 200) issues.push('Tên sản phẩm tối đa 200 ký tự.')
  if (!mode) issues.push('Loại hình không hợp lệ.')
  const price = numberField(raw, 'price', 'Giá bán', issues)
  const quantity = numberField(raw, 'quantity', 'Số lượng tồn', issues, 0) ?? 0
  const cost = numberField(raw, 'cost', 'Giá vốn', issues)
  const reorderPoint = numberField(raw, 'reorderPoint', 'Tồn tối thiểu', issues, 0) ?? 0
  const maxStock = numberField(raw, 'maxStock', 'Tồn tối đa', issues, 1000000000) ?? 1000000000
  const leadTimeDays = numberField(raw, 'leadTimeDays', 'Thời gian nhập', issues, 0) ?? 0
  const warrantyMonths = numberField(raw, 'warrantyMonths', 'Bảo hành', issues, 0) ?? 0
  const data: CatalogImportRow = {
    sku,
    name,
    category: String(raw.category ?? '').trim(),
    subCategory: String(raw.subCategory ?? '').trim(),
    fulfillmentMode: mode ?? 'stocked',
    unit: String(raw.unit ?? 'Cái').trim() || 'Cái',
    quantity,
    reorderPoint,
    maxStock,
    leadTimeDays,
    warrantyMonths,
    serialTracked: boolFrom(raw.serialTracked, issues),
    ...(price === undefined ? {} : { price }),
    ...(cost === undefined ? {} : { cost }),
    ...(raw.imageUrl ? { imageUrl: String(raw.imageUrl).trim() } : {}),
    ...(raw.description ? { description: String(raw.description).trim() } : {}),
  }
  return { line, data, severity: issues.length ? 'error' : 'valid', issues, warnings: [] }
}

export interface DefaultImportCategory {
  category: string
  subCategory?: string
}

export function validateCatalogRows(
  rawRows: Record<string, unknown>[],
  mode: CatalogImportMode,
  categories: CategoryBranch[],
  existingSkus: ExistingCatalogSku[],
  defaultCategory?: DefaultImportCategory,
) {
  const seen = new Set<string>()
  const existing = new Map(existingSkus.map((item) => [foldCatalogText(item.sku), item]))
  const fallbackCategory = defaultCategory?.category.trim() ?? ''
  const fallbackSubCategory = fallbackCategory ? (defaultCategory?.subCategory?.trim() ?? '') : ''
  const rows = rawRows.map((raw, index) => {
    const result = normalizeRow(raw, index + 2)
    if (
      mode === 'opening_stock' &&
      !result.data.category &&
      !result.data.subCategory &&
      fallbackCategory
    ) {
      result.data.category = fallbackCategory
      result.data.subCategory = fallbackSubCategory
    }
    const sku = foldCatalogText(result.data.sku)
    if (seen.has(sku)) result.issues.push('SKU bị lặp trong file.')
    seen.add(sku)
    if (mode !== 'reconcile_stock') {
      if (!result.data.category) {
        result.data.subCategory = ''
      } else {
        const match = resolveCategoryMatch(result.data, categories)
        if (match.matched && match.parent) {
          result.data.category = match.parent.name
          result.data.subCategory = match.child?.name ?? ''
        } else {
          result.data.category = ''
          result.data.subCategory = ''
        }
      }
    }
    const found = existing.get(sku)
    if (mode === 'opening_stock' && found)
      result.issues.push('SKU đã tồn tại; không thể dùng chế độ tồn đầu kỳ.')
    if (mode !== 'opening_stock' && !found)
      result.issues.push('SKU chưa tồn tại trong danh mục sản phẩm.')
    if (mode === 'opening_stock' && result.data.quantity > 0 && result.data.cost === undefined)
      result.issues.push('Tồn đầu kỳ lớn hơn 0 cần có giá vốn.')
    if (mode === 'opening_stock' && result.data.quantity > 0 && result.data.serialTracked)
      result.issues.push('SKU theo dõi serial cần danh sách serial riêng.')
    if (result.data.price == null || result.data.price === 0)
      result.warnings.push('Chưa đặt giá bán hoặc giá bán bằng 0.')
    const comparisonCost = result.data.cost ?? found?.cost
    if (
      result.data.price !== undefined &&
      comparisonCost !== undefined &&
      result.data.price < comparisonCost
    )
      result.warnings.push('Giá bán thấp hơn giá vốn.')
    if (result.data.quantity > result.data.maxStock)
      result.warnings.push('Số lượng vượt tồn tối đa.')
    if (mode === 'reconcile_stock' && found && found.onHand !== undefined) {
      if (Math.abs(result.data.quantity - found.onHand) > Math.max(1, result.data.maxStock))
        result.warnings.push('Độ lệch kiểm kê vượt ngưỡng tồn tối đa.')
    }
    result.severity = result.issues.length ? 'error' : result.warnings.length ? 'warning' : 'valid'
    return result
  })
  return {
    rows,
    validCount: rows.filter((row) => row.severity === 'valid').length,
    warningCount: rows.filter((row) => row.severity === 'warning').length,
    errorCount: rows.filter((row) => row.severity === 'error').length,
  }
}
