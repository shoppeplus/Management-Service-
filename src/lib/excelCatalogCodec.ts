import { CatalogFileError } from './catalogFileError'
import { strFromU8, unzipSync } from 'fflate'
import type { CategoryBranch } from '../types/productCatalog'
import {
  buildStyledWorkbook,
  EXCEL_STYLE,
  type ExcelCellValue,
  type StyledWorksheetInput,
} from './excelStyles'

export const CATALOG_HEADERS = [
  'SKU',
  'Tên sản phẩm',
  'Danh mục Cha',
  'Danh mục Con',
  'Loại hình',
  'Đơn vị',
  'Giá bán VND',
  'Số lượng tồn',
  'Giá vốn VND',
  'Tồn tối thiểu',
  'Tồn tối đa',
  'Thời gian nhập',
  'Theo dõi Serial',
  'Bảo hành tháng',
  'URL ảnh',
  'Mô tả',
] as const

export interface WorkbookWarehouse {
  code: string
  name: string
}

export interface CatalogWorkbookInput {
  warehouses: WorkbookWarehouse[]
  categories: CategoryBranch[]
}

export interface CatalogWorkbookSheet {
  name: string
  rows: string[][]
}

const CATALOG_CENTER_COLS = new Set([4, 5, 12])
const CATALOG_MIN_WIDTHS = new Map<number, number>([
  [0, 16],
  [1, 28],
  [2, 20],
  [3, 18],
  [4, 14],
  [5, 12],
  [6, 16],
  [7, 15],
  [8, 16],
  [9, 15],
  [10, 15],
  [11, 16],
  [12, 16],
  [13, 16],
  [14, 24],
  [15, 34],
  [16, 40],
])
const CATALOG_MAX_WIDTHS = new Map<number, number>([
  [1, 42],
  [14, 36],
  [15, 48],
  [16, 54],
])

function makeWorkbookSheets(
  input: CatalogWorkbookInput,
  options?: {
    dataRows?: (string | number)[][]
    hasIssuesColumn?: boolean
    escapeFormulas?: boolean
  },
): StyledWorksheetInput[] {
  const firstParent = input.categories[0]
  const firstChild = firstParent?.children[0]
  const defaultDataRows: (string | number)[][] = [
    [...CATALOG_HEADERS],
    [
      'DEMO-001',
      'Sản phẩm mẫu 1',
      firstParent?.name ?? 'Chọn danh mục',
      firstChild?.name ?? '',
      'stocked',
      'Cái',
      250000,
      10,
      150000,
      2,
      30,
      7,
      'Không',
      12,
      '',
      'Dòng mẫu để tham khảo, hãy thay bằng dữ liệu thật.',
    ],
    [
      'DEMO-002',
      'Sản phẩm mẫu 2',
      firstParent?.name ?? 'Chọn danh mục',
      firstChild?.name ?? '',
      'preorder',
      'Cái',
      490000,
      0,
      '',
      0,
      10,
      14,
      'Không',
      0,
      '',
      'Ví dụ hàng đặt trước.',
    ],
  ]
  const referenceRows: (string | number)[][] = [
    ['Kho đang hoạt động', 'Mã kho', 'Tên kho'],
    ...input.warehouses.map((row) => ['Kho', row.code, row.name]),
    ['', '', ''],
    ['Danh mục Cha', 'Danh mục Con', 'Mã danh mục'],
    ...input.categories.flatMap((parent) =>
      parent.children.length
        ? parent.children.map((child) => [parent.name, child.name, child.code])
        : [[parent.name, '', parent.code]],
    ),
  ]
  const ruleRows: (string | number)[][] = [
    ['Chế độ nhập', 'Cách dùng', 'Lưu ý kiểm duyệt'],
    [
      'opening_stock',
      'Tạo SKU mới và nhập tồn đầu kỳ',
      'SKU chưa tồn tại; số lượng lớn hơn 0 bắt buộc có giá vốn.',
    ],
    [
      'update_catalog',
      'Cập nhật thông tin SKU đã có',
      'Không làm thay đổi số dư tồn kho hiện tại.',
    ],
    [
      'reconcile_stock',
      'Đối chiếu tồn thực tế và điều chỉnh chênh lệch',
      'Số lượng tồn là mục tiêu kiểm kê, không phải lượng cộng thêm.',
    ],
    ['Quy tắc tiền', 'Giá trị VND phải là số nguyên', 'Không nhập số âm hoặc số thập phân.'],
    ['Mức xanh', 'Dòng hợp lệ', 'Có thể gửi để chờ duyệt.'],
    ['Mức vàng', 'Có cảnh báo', 'Có thể gửi; người duyệt cần xem cảnh báo.'],
    ['Mức đỏ', 'Có lỗi chặn', 'Không gửi được; sửa lỗi rồi kiểm tra lại.'],
  ]
  const categorySectionRow = input.warehouses.length + 2
  const dataSheet: StyledWorksheetInput = {
    name: '1_Du_Lieu_Nhap',
    rows: options?.dataRows ?? defaultDataRows,
    tabColor: 'FF4338CA',
    freezeHeader: true,
    autoFilter: true,
    escapeFormulas: options?.escapeFormulas ?? false,
    centerColumns: CATALOG_CENTER_COLS,
    minWidths: CATALOG_MIN_WIDTHS,
    maxWidths: CATALOG_MAX_WIDTHS,
    resolveStyle: options?.hasIssuesColumn
      ? (rowIndex, colIndex) => {
          if (rowIndex > 0 && colIndex === 16) return EXCEL_STYLE.ISSUE_CELL
          return undefined
        }
      : undefined,
  }
  const referenceSheet: StyledWorksheetInput = {
    name: '2_Danh_Muc_Va_Kho',
    rows: referenceRows,
    tabColor: 'FF0F766E',
    freezeHeader: true,
    autoFilter: false,
    minWidths: new Map([
      [0, 24],
      [1, 24],
      [2, 28],
    ]),
    resolveStyle: (rowIndex, colIndex, _value, row) => {
      if (rowIndex === 0) return EXCEL_STYLE.HEADER
      if (row.every((cell) => cell === '')) return EXCEL_STYLE.DEFAULT
      if (rowIndex === categorySectionRow) return EXCEL_STYLE.SUBHEADER
      const alt = rowIndex % 2 === 0
      if (rowIndex < categorySectionRow && colIndex < 2)
        return alt ? EXCEL_STYLE.DATA_CENTER_ALT : EXCEL_STYLE.DATA_CENTER
      return alt ? EXCEL_STYLE.DATA_TEXT_ALT : EXCEL_STYLE.DATA_TEXT
    },
    resolveRowHeight: (rowIndex, row) => {
      if (rowIndex === 0) return 30
      if (row.every((cell) => cell === '')) return 12
      if (rowIndex === categorySectionRow) return 26
      return undefined
    },
  }
  const ruleSheet: StyledWorksheetInput = {
    name: '3_Quy_Tac_Kiem_Duyet',
    rows: ruleRows,
    tabColor: 'FF475569',
    freezeHeader: true,
    autoFilter: false,
    minWidths: new Map([
      [0, 22],
      [1, 36],
      [2, 48],
    ]),
    maxWidths: new Map([
      [1, 44],
      [2, 58],
    ]),
    resolveStyle: (rowIndex, colIndex, value: ExcelCellValue) => {
      if (rowIndex === 0) return EXCEL_STYLE.HEADER
      if (colIndex === 0) {
        const label = String(value ?? '')
        if (label === 'Mức xanh') return EXCEL_STYLE.BADGE_SUCCESS
        if (label === 'Mức vàng') return EXCEL_STYLE.BADGE_WARNING
        if (label === 'Mức đỏ') return EXCEL_STYLE.BADGE_ERROR
        return EXCEL_STYLE.META_KEY
      }
      return rowIndex % 2 === 0 ? EXCEL_STYLE.DATA_TEXT_ALT : EXCEL_STYLE.DATA_TEXT
    },
  }
  return [dataSheet, referenceSheet, ruleSheet]
}

export function createCatalogWorkbook(input: CatalogWorkbookInput): Uint8Array {
  return buildStyledWorkbook(makeWorkbookSheets(input))
}

export function createCatalogExportWorkbook(
  input: CatalogWorkbookInput,
  rows: (string | number)[][],
): Uint8Array {
  return buildStyledWorkbook(
    makeWorkbookSheets(input, {
      dataRows: [[...CATALOG_HEADERS], ...rows],
      escapeFormulas: true,
    }),
  )
}

export function createCatalogIssuesWorkbook(
  input: CatalogWorkbookInput,
  rows: (string | number)[][],
): Uint8Array {
  return buildStyledWorkbook(
    makeWorkbookSheets(input, {
      dataRows: [[...CATALOG_HEADERS, 'Chi tiết lỗi / Cảnh báo'], ...rows],
      hasIssuesColumn: true,
      escapeFormulas: true,
    }),
  )
}

const parseXml = (bytes: Uint8Array) => {
  const xml = new DOMParser().parseFromString(strFromU8(bytes), 'application/xml')
  if (xml.getElementsByTagName('parsererror').length) throw new CatalogFileError('sheet')
  return xml
}

function worksheetRows(bytes: Uint8Array, shared: string[]) {
  const xml = parseXml(bytes)
  return Array.from(xml.getElementsByTagName('row')).map((row) => {
    const cells: string[] = []
    for (const cell of Array.from(row.getElementsByTagName('c'))) {
      const letters = cell.getAttribute('r')?.match(/^[A-Z]+/i)?.[0]
      if (!letters) continue
      const index =
        [...letters.toUpperCase()].reduce(
          (sum, letter) => sum * 26 + letter.charCodeAt(0) - 64,
          0,
        ) - 1
      const type = cell.getAttribute('t')
      const value =
        type === 'inlineStr'
          ? Array.from(cell.getElementsByTagName('t'))
              .map((text) => text.textContent ?? '')
              .join('')
          : (cell.getElementsByTagName('v')[0]?.textContent ?? '')
      cells[index] = type === 's' ? (shared[Number(value)] ?? '') : value
    }
    return cells.map((cell) => cell ?? '')
  })
}

export function readCatalogWorkbook(input: ArrayBuffer | Uint8Array) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  if (bytes.length > 10 * 1024 * 1024) throw new CatalogFileError('size')
  let expandedSize = 0
  let oversizedEntry = false
  let files: ReturnType<typeof unzipSync>
  try {
    files = unzipSync(bytes, {
      filter: (file) => {
        if (
          file.originalSize > 8 * 1024 * 1024 ||
          expandedSize + file.originalSize > 32 * 1024 * 1024
        ) {
          oversizedEntry = true
          return false
        }
        expandedSize += file.originalSize
        return true
      },
    })
  } catch {
    throw new CatalogFileError('invalid')
  }
  if (oversizedEntry) throw new CatalogFileError('expanded')
  const workbookBytes = files['xl/workbook.xml']
  const relationshipBytes = files['xl/_rels/workbook.xml.rels']
  if (!workbookBytes || !relationshipBytes) throw new CatalogFileError('invalid')
  const workbook = parseXml(workbookBytes)
  const relationships = parseXml(relationshipBytes)
  const targets = new Map(
    Array.from(relationships.getElementsByTagName('Relationship')).map((link) => [
      link.getAttribute('Id') ?? '',
      link.getAttribute('Target') ?? '',
    ]),
  )
  const shared = files['xl/sharedStrings.xml']
    ? Array.from(parseXml(files['xl/sharedStrings.xml']).getElementsByTagName('si')).map((item) =>
        Array.from(item.getElementsByTagName('t'))
          .map((text) => text.textContent ?? '')
          .join(''),
      )
    : []
  const sheets = Array.from(workbook.getElementsByTagName('sheet')).map((sheet) => {
    const name = sheet.getAttribute('name') ?? ''
    const relation = sheet.getAttribute('r:id') ?? ''
    const target = targets.get(relation)
    if (!target) throw new CatalogFileError('sheet')
    const path = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^xl\//, '')}`
    const bytes = files[path]
    if (!bytes) throw new CatalogFileError('sheet')
    return { name, rows: worksheetRows(bytes, shared) }
  })
  const expectedNames = ['1_Du_Lieu_Nhap', '2_Danh_Muc_Va_Kho', '3_Quy_Tac_Kiem_Duyet']
  const isCatalogTemplate =
    sheets.length === expectedNames.length &&
    sheets.every((sheet, index) => sheet.name === expectedNames[index])
  if (isCatalogTemplate) return { sheets }
  const exportedSkuSheet =
    sheets[0]?.name === '0_Thong_Tin_Bao_Cao'
      ? sheets.find((sheet) => sheet.name === 'Danh mục SKU')
      : undefined
  if (exportedSkuSheet) {
    return {
      sheets: [exportedSkuSheet, ...sheets.filter((sheet) => sheet !== exportedSkuSheet)],
    }
  }
  throw new CatalogFileError('template')
}
