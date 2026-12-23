import { normalizeSearch } from '../../lib/operationDomain'
import { createCatalogWorkbook, readCatalogWorkbook } from '../../lib/excelCatalogCodec'
import { parseVndInteger, rowsFromSheet } from '../../lib/excelCatalogValidator'

export interface ProductImportRow {
  sku: string
  name: string
  unit?: string
  category?: string
  price?: number
  quantity: number
  cost?: number
  reorderPoint?: number
  maxStock?: number
  leadTimeDays?: number
  serialTracked?: boolean
  warrantyMonths?: number
  imageUrl?: string
  description?: string
  sourceUrl?: string
}

const columns: { key: keyof ProductImportRow; title: string; aliases: string[] }[] = [
  { key: 'sku', title: 'SKU *', aliases: ['sku', 'ma sku'] },
  { key: 'name', title: 'Tên sản phẩm *', aliases: ['ten san pham', 'name', 'product name'] },
  { key: 'unit', title: 'Đơn vị', aliases: ['don vi', 'unit'] },
  { key: 'category', title: 'Danh mục', aliases: ['danh muc', 'danh muc cha', 'category'] },
  { key: 'price', title: 'Giá bán (VND)', aliases: ['gia ban vnd', 'price'] },
  {
    key: 'quantity',
    title: 'Tồn đầu kỳ',
    aliases: ['ton dau ky', 'so luong ton', 'quantity', 'opening quantity'],
  },
  { key: 'cost', title: 'Giá vốn (VND)', aliases: ['gia von vnd', 'cost', 'unit cost'] },
  {
    key: 'reorderPoint',
    title: 'Tồn tối thiểu',
    aliases: ['ton toi thieu', 'reorderpoint', 'minimum stock'],
  },
  { key: 'maxStock', title: 'Tồn tối đa', aliases: ['ton toi da', 'maxstock', 'maximum stock'] },
  {
    key: 'leadTimeDays',
    title: 'Thời gian nhập (ngày)',
    aliases: ['thoi gian nhap ngay', 'thoi gian nhap', 'leadtimedays', 'lead time days'],
  },
  {
    key: 'serialTracked',
    title: 'Theo dõi serial',
    aliases: ['theo doi serial', 'serialtracked', 'track serial'],
  },
  {
    key: 'warrantyMonths',
    title: 'Bảo hành (tháng)',
    aliases: ['bao hanh thang', 'warrantymonths', 'warranty months'],
  },
  {
    key: 'imageUrl',
    title: 'URL hình ảnh',
    aliases: ['url hinh anh', 'url anh', 'imageurl', 'image url'],
  },
  { key: 'description', title: 'Mô tả', aliases: ['mo ta', 'description'] },
  { key: 'sourceUrl', title: 'URL nguồn', aliases: ['url nguon', 'sourceurl', 'source url'] },
]

const normalizedHeader = (value: string) =>
  normalizeSearch(value).replace(/\*/g, '').replace(/[()]/g, '').replace(/\s+/g, ' ').trim()

const delimiterFor = (line: string) => {
  const counts = { ',': 0, ';': 0, '\t': 0 }
  let quoted = false
  for (let index = 0; index < line.length; index++) {
    if (line[index] === '"' && line[index + 1] === '"') index++
    else if (line[index] === '"') quoted = !quoted
    else if (!quoted && line[index] in counts) counts[line[index] as keyof typeof counts]++
  }
  return Object.entries(counts).sort((left, right) => right[1] - left[1])[0][0]
}

function parseRecords(source: string, delimiter: string) {
  const records: string[][] = []
  let record: string[] = []
  let value = ''
  let quoted = false
  for (let index = 0; index < source.length; index++) {
    const character = source[index]
    if (character === '"' && quoted && source[index + 1] === '"') {
      value += '"'
      index++
    } else if (character === '"') quoted = !quoted
    else if (!quoted && character === delimiter) {
      record.push(value)
      value = ''
    } else if (!quoted && (character === '\n' || character === '\r')) {
      if (character === '\r' && source[index + 1] === '\n') index++
      record.push(value)
      if (record.some((cell) => cell.trim())) records.push(record)
      record = []
      value = ''
    } else value += character
  }
  record.push(value)
  if (record.some((cell) => cell.trim())) records.push(record)
  if (quoted) throw new Error('Dấu ngoặc kép trong file CSV chưa được đóng.')
  return records
}

export function parseProductCsv(source: string): ProductImportRow[] {
  const content = source.replace(/^\uFEFF/, '')
  const firstLine = content.split(/\r?\n/, 1)[0] ?? ''
  const records = parseRecords(content, delimiterFor(firstLine))
  if (records.length < 2) throw new Error('File cần có hàng tiêu đề và ít nhất một sản phẩm.')
  const headerKeys = records[0].map((header) => {
    const normalized = normalizedHeader(header)
    return columns.find((column) => column.aliases.includes(normalized))?.key
  })
  const skuIndex = headerKeys.indexOf('sku')
  const nameIndex = headerKeys.indexOf('name')
  if (skuIndex < 0 || nameIndex < 0) throw new Error('File cần có cột SKU và Tên sản phẩm.')
  if (records.length - 1 > 500) throw new Error('Mỗi lần chỉ nhập tối đa 500 sản phẩm.')

  const seen = new Set<string>()
  return records.slice(1).map((cells, rowIndex) => {
    const rowNumber = rowIndex + 2
    const value = (key: keyof ProductImportRow) => {
      const index = headerKeys.indexOf(key)
      return index < 0 ? '' : (cells[index] ?? '').trim()
    }
    const sku = value('sku').toUpperCase()
    const name = value('name')
    if (!sku || !name) throw new Error(`Dòng ${rowNumber}: SKU và tên sản phẩm là bắt buộc.`)
    if (seen.has(sku)) throw new Error(`Dòng ${rowNumber}: SKU ${sku} bị lặp trong file.`)
    seen.add(sku)
    const integer = (key: keyof ProductImportRow, label: string) => {
      const raw = value(key)
      if (!raw) return undefined
      const parsed = parseVndInteger(raw)
      if (parsed.error) throw new Error(`Dòng ${rowNumber}: ${label} ${parsed.error}`)
      return parsed.value
    }
    const quantity = integer('quantity', 'Tồn đầu kỳ') ?? 0
    const cost = integer('cost', 'Giá vốn')
    if (quantity > 0 && cost === undefined)
      throw new Error(`Dòng ${rowNumber}: cần nhập giá vốn khi tồn đầu kỳ lớn hơn 0.`)
    const serialValue = normalizeSearch(value('serialTracked'))
    let serialTracked: boolean | undefined
    if (serialValue) {
      if (['1', 'true', 'yes', 'co', 'x'].includes(serialValue)) serialTracked = true
      else if (['0', 'false', 'no', 'khong'].includes(serialValue)) serialTracked = false
      else throw new Error(`Dòng ${rowNumber}: theo dõi serial chỉ nhận Có/Không.`)
    }
    const row: ProductImportRow = {
      sku,
      name,
      quantity,
      ...(value('unit') ? { unit: value('unit') } : {}),
      ...(value('category') ? { category: value('category') } : {}),
      ...(integer('price', 'Giá bán') !== undefined ? { price: integer('price', 'Giá bán') } : {}),
      ...(cost === undefined ? {} : { cost }),
      ...(integer('reorderPoint', 'Tồn tối thiểu') !== undefined
        ? { reorderPoint: integer('reorderPoint', 'Tồn tối thiểu') }
        : {}),
      ...(integer('maxStock', 'Tồn tối đa') !== undefined
        ? { maxStock: integer('maxStock', 'Tồn tối đa') }
        : {}),
      ...(integer('leadTimeDays', 'Thời gian nhập') !== undefined
        ? { leadTimeDays: integer('leadTimeDays', 'Thời gian nhập') }
        : {}),
      ...(serialTracked === undefined ? {} : { serialTracked }),
      ...(integer('warrantyMonths', 'Bảo hành') !== undefined
        ? { warrantyMonths: integer('warrantyMonths', 'Bảo hành') }
        : {}),
      ...(value('imageUrl') ? { imageUrl: value('imageUrl') } : {}),
      ...(value('description') ? { description: value('description') } : {}),
      ...(value('sourceUrl') ? { sourceUrl: value('sourceUrl') } : {}),
    }
    return row
  })
}

export function createProductXlsxTemplate() {
  return createCatalogWorkbook({ warehouses: [], categories: [] })
}

export function parseProductXlsx(input: ArrayBuffer | Uint8Array): ProductImportRow[] {
  const rows = rowsFromSheet(readCatalogWorkbook(input).sheets[0].rows)
  const value = (row: Record<string, unknown>, key: string) => String(row[key] ?? '').trim()
  const integer = (row: Record<string, unknown>, key: string, label: string) => {
    const parsed = parseVndInteger(row[key])
    if (parsed.error) throw new Error(`${label}: ${parsed.error}`)
    return parsed.value
  }
  return rows.map((row) => {
    const quantity = integer(row, 'quantity', 'Số lượng tồn') ?? 0
    const cost = integer(row, 'cost', 'Giá vốn')
    if (quantity > 0 && cost === undefined)
      throw new Error('Cần nhập giá vốn khi tồn đầu kỳ lớn hơn 0.')
    return {
      sku: value(row, 'sku').toUpperCase(),
      name: value(row, 'name'),
      category: [value(row, 'category'), value(row, 'subCategory')].filter(Boolean).join(' / '),
      unit: value(row, 'unit') || 'Cái',
      quantity,
      ...(integer(row, 'price', 'Giá bán') === undefined
        ? {}
        : { price: integer(row, 'price', 'Giá bán') }),
      ...(cost === undefined ? {} : { cost }),
      ...(value(row, 'imageUrl') ? { imageUrl: value(row, 'imageUrl') } : {}),
      ...(value(row, 'description') ? { description: value(row, 'description') } : {}),
    }
  })
}
