import {
  buildStyledWorkbook,
  escapeFormula,
  EXCEL_STYLE,
  type ExcelCellValue,
  type StyledWorksheetInput,
} from './excelStyles'

export type WarehouseExportCell = ExcelCellValue
export type WarehouseExportRow = Record<string, WarehouseExportCell>
export interface WarehouseExportColumn {
  key: string
  label: string
}
export interface WarehouseExportSheet {
  name: string
  columns: WarehouseExportColumn[]
  rows: WarehouseExportRow[]
}
export interface WarehouseExportWorkbook {
  report: WarehouseExportCell[][]
  sheets: WarehouseExportSheet[]
}

const SHEET_TAB_COLORS = [
  'FF4338CA',
  'FF0284C7',
  'FF0D9488',
  'FF059669',
  'FF7C3AED',
  'FFD97706',
  'FFBE185D',
]

const CENTER_COLUMN_KEYS = new Set([
  'unit',
  'fulfillmentMode',
  'status',
  'type',
  'kind',
  'recordType',
  'active',
  'stale',
  'serialTracked',
])

const safeCsvCell = (value: WarehouseExportCell) =>
  typeof value === 'string'
    ? escapeFormula(value)
    : typeof value === 'boolean'
      ? value
        ? 'Có'
        : 'Không'
      : value

const safeSheetNames = (names: string[]) => {
  const used = new Set<string>()
  return names.map((value, index) => {
    const base = (
      value
        .replace(/[:\\/?*]/g, '_')
        .replace(/\[/g, '_')
        .replace(/\]/g, '_')
        .replace(/^'+|'+$/g, '')
        .trim() || `Sheet${index + 1}`
    ).slice(0, 31)
    let name = base
    let suffix = 1
    while (used.has(name.toLocaleLowerCase())) {
      const ending = `_${suffix++}`
      name = `${base.slice(0, 31 - ending.length)}${ending}`
    }
    used.add(name.toLocaleLowerCase())
    return name
  })
}

const buildReportSheet = (name: string, report: WarehouseExportCell[][]): StyledWorksheetInput => {
  const emptyRowIndex = report.findIndex(
    (row) => row.length === 0 || row.every((cell) => cell === '' || cell == null),
  )
  const summaryHeaderRow = emptyRowIndex >= 0 ? emptyRowIndex + 1 : -1
  const maxCols = report.reduce((max, row) => Math.max(max, row.length), 2)
  const paddedRows = report.map((row, index) => {
    if (index === emptyRowIndex) return []
    if (index === 0 && row.length < maxCols) {
      return [...row, ...Array.from({ length: maxCols - row.length }, () => '')]
    }
    return row
  })
  return {
    name,
    rows: paddedRows,
    tabColor: 'FF1E293B',
    freezeHeader: false,
    autoFilter: false,
    escapeFormulas: true,
    formatBooleans: true,
    minWidths: new Map([
      [0, 30],
      [1, 28],
      [2, 24],
    ]),
    resolveStyle: (rowIndex, colIndex, value, row) => {
      if (rowIndex === 0) return EXCEL_STYLE.HEADER
      if (rowIndex === emptyRowIndex || row.length === 0) return EXCEL_STYLE.DEFAULT
      if (rowIndex === summaryHeaderRow) return EXCEL_STYLE.SUBHEADER
      if (summaryHeaderRow > 0 && rowIndex > summaryHeaderRow) {
        const alt = (rowIndex - summaryHeaderRow) % 2 === 0
        if (typeof value === 'number') return alt ? EXCEL_STYLE.DATA_NUM_ALT : EXCEL_STYLE.DATA_NUM
        if (colIndex === 2) return alt ? EXCEL_STYLE.DATA_CENTER_ALT : EXCEL_STYLE.DATA_CENTER
        return alt ? EXCEL_STYLE.DATA_TEXT_ALT : EXCEL_STYLE.DATA_TEXT
      }
      if (colIndex === 0) return EXCEL_STYLE.META_KEY
      return typeof value === 'number' ? EXCEL_STYLE.DATA_NUM : EXCEL_STYLE.DATA_TEXT
    },
    resolveRowHeight: (rowIndex) => {
      if (rowIndex === 0) return 30
      if (rowIndex === emptyRowIndex) return 12
      if (rowIndex === summaryHeaderRow) return 26
      return undefined
    },
  }
}

const buildDataSheet = (
  name: string,
  sheet: WarehouseExportSheet,
  index: number,
): StyledWorksheetInput => {
  const centerColumns = new Set<number>()
  const minWidths = new Map<number, number>()
  sheet.columns.forEach((column, colIndex) => {
    if (CENTER_COLUMN_KEYS.has(column.key)) centerColumns.add(colIndex)
    if (column.key === 'name' || column.key === 'description') minWidths.set(colIndex, 26)
    else if (column.key === 'sku' || column.key === 'documentNumber') minWidths.set(colIndex, 16)
  })
  return {
    name,
    rows: [
      sheet.columns.map((column) => column.label),
      ...sheet.rows.map((row) => sheet.columns.map((column) => row[column.key])),
    ],
    tabColor: SHEET_TAB_COLORS[index % SHEET_TAB_COLORS.length],
    freezeHeader: true,
    autoFilter: true,
    escapeFormulas: true,
    formatBooleans: true,
    centerColumns,
    minWidths,
  }
}

export const createWarehouseWorkbook = (input: WarehouseExportWorkbook) => {
  const names = safeSheetNames(['0_Thong_Tin_Bao_Cao', ...input.sheets.map((sheet) => sheet.name)])
  const sheets: StyledWorksheetInput[] = [
    buildReportSheet(names[0], input.report),
    ...input.sheets.map((sheet, index) => buildDataSheet(names[index + 1], sheet, index)),
  ]
  return buildStyledWorkbook(sheets)
}

export function createWarehouseCsv(columns: WarehouseExportColumn[], rows: WarehouseExportRow[]) {
  const quote = (value: WarehouseExportCell) => {
    const text = String(safeCsvCell(value) ?? '')
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  const lines = [
    columns.map((column) => quote(column.label)).join(','),
    ...rows.map((row) => columns.map((column) => quote(row[column.key])).join(',')),
  ]
  return `\uFEFF${lines.join('\r\n')}`
}

export const createWarehouseJson = (rows: WarehouseExportRow[]) => JSON.stringify(rows, null, 2)
