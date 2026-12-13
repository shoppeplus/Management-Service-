import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import type { CategoryBranch } from '../types/productCatalog'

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

const escapeXml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

const columnName = (index: number) => {
  let number = index + 1
  let name = ''
  while (number > 0) {
    number--
    name = String.fromCharCode(65 + (number % 26)) + name
    number = Math.floor(number / 26)
  }
  return name
}

const cellXml = (value: string | number, column: number, row: number) =>
  typeof value === 'number'
    ? `<c r="${columnName(column)}${row}" t="n"><v>${value}</v></c>`
    : `<c r="${columnName(column)}${row}" t="inlineStr" s="${row === 1 ? 1 : 0}"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`

function worksheetXml(rows: (string | number)[][]) {
  const contents = rows
    .map(
      (row, rowIndex) =>
        `<row r="${rowIndex + 1}">${row.map((cell, columnIndex) => cellXml(cell, columnIndex, rowIndex + 1)).join('')}</row>`,
    )
    .join('')
  const lastColumn = columnName(Math.max(0, (rows[0]?.length ?? 1) - 1))
  const lastRow = Math.max(1, rows.length)
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><sheetData>${contents}</sheetData><autoFilter ref="A1:${lastColumn}${lastRow}"/></worksheet>`
}

function makeWorkbookSheets(input: CatalogWorkbookInput) {
  const firstParent = input.categories[0]
  const firstChild = firstParent?.children[0]
  const dataRows: (string | number)[][] = [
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
  return [
    { name: '1_Du_Lieu_Nhap', rows: dataRows },
    { name: '2_Danh_Muc_Va_Kho', rows: referenceRows },
    { name: '3_Quy_Tac_Kiem_Duyet', rows: ruleRows },
  ]
}

function zipWorkbook(sheets: { name: string; rows: (string | number)[][] }[]) {
  const sheetOverrides = sheets
    .map(
      (_, index) =>
        `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join('')
  const sheetLinks = sheets
    .map(
      (_, index) =>
        `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
    )
    .join('')
  const sheetNames = sheets
    .map(
      (sheet, index) =>
        `<sheet name="${sheet.name}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
    )
    .join('')
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheetOverrides}</Types>`,
    ),
    '_rels/.rels': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    ),
    'xl/workbook.xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetNames}</sheets></workbook>`,
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheetLinks}<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    'xl/styles.xml': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF6157D8"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs></styleSheet>',
    ),
  }
  sheets.forEach((sheet, index) => {
    files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(worksheetXml(sheet.rows))
  })
  return zipSync(files)
}

export function createCatalogWorkbook(input: CatalogWorkbookInput): Uint8Array {
  return zipWorkbook(makeWorkbookSheets(input))
}

export function createCatalogIssuesWorkbook(
  input: CatalogWorkbookInput,
  rows: (string | number)[][],
): Uint8Array {
  const sheets = makeWorkbookSheets(input)
  sheets[0] = {
    name: sheets[0].name,
    rows: [[...CATALOG_HEADERS, 'Chi tiết lỗi / Cảnh báo'], ...rows],
  }
  return zipWorkbook(sheets)
}

const parseXml = (bytes: Uint8Array) => {
  const xml = new DOMParser().parseFromString(strFromU8(bytes), 'application/xml')
  if (xml.getElementsByTagName('parsererror').length)
    throw new Error('Cấu trúc trang tính Excel không hợp lệ.')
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
  if (bytes.length > 10 * 1024 * 1024) throw new Error('File Excel vượt dung lượng tối đa 10 MB.')
  let expandedSize = 0
  let oversizedEntry = false
  const files = unzipSync(bytes, {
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
  if (oversizedEntry) throw new Error('Nội dung Excel sau giải nén vượt giới hạn an toàn.')
  const workbookBytes = files['xl/workbook.xml']
  const relationshipBytes = files['xl/_rels/workbook.xml.rels']
  if (!workbookBytes || !relationshipBytes) throw new Error('File Excel không có workbook hợp lệ.')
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
    if (!target) throw new Error(`Không tìm thấy trang tính ${name}.`)
    const path = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^xl\//, '')}`
    const bytes = files[path]
    if (!bytes) throw new Error(`Không tìm thấy dữ liệu trang tính ${name}.`)
    return { name, rows: worksheetRows(bytes, shared) }
  })
  const expectedNames = ['1_Du_Lieu_Nhap', '2_Danh_Muc_Va_Kho', '3_Quy_Tac_Kiem_Duyet']
  if (
    sheets.length !== expectedNames.length ||
    sheets.some((sheet, index) => sheet.name !== expectedNames[index])
  )
    throw new Error('Mẫu Excel cần đủ 3 trang tính đúng thứ tự.')
  return { sheets }
}
