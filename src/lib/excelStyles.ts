import { strToU8, zipSync } from 'fflate'

export type ExcelCellValue = string | number | boolean | null | undefined

export const EXCEL_STYLE = {
  DEFAULT: 0,
  HEADER: 1,
  DATA_TEXT: 2,
  DATA_TEXT_ALT: 3,
  DATA_NUM: 4,
  DATA_NUM_ALT: 5,
  DATA_CENTER: 6,
  DATA_CENTER_ALT: 7,
  SUBHEADER: 8,
  META_KEY: 9,
  BADGE_SUCCESS: 10,
  BADGE_WARNING: 11,
  BADGE_ERROR: 12,
  ISSUE_CELL: 13,
} as const

export type ExcelStyleId = (typeof EXCEL_STYLE)[keyof typeof EXCEL_STYLE]

export interface StyledWorksheetInput {
  name: string
  rows: ExcelCellValue[][]
  tabColor?: string
  freezeHeader?: boolean
  autoFilter?: boolean
  escapeFormulas?: boolean
  formatBooleans?: boolean
  centerColumns?: ReadonlySet<number>
  minWidths?: ReadonlyMap<number, number>
  maxWidths?: ReadonlyMap<number, number>
  resolveStyle?: (
    rowIndex: number,
    colIndex: number,
    value: ExcelCellValue,
    row: ExcelCellValue[],
  ) => ExcelStyleId | undefined
  resolveRowHeight?: (rowIndex: number, row: ExcelCellValue[]) => number | undefined
}

export const escapeXml = (value: string) =>
  Array.from(value)
    .filter((character) => {
      const codePoint = character.codePointAt(0) ?? 0
      return (
        codePoint === 9 ||
        codePoint === 10 ||
        codePoint === 13 ||
        (codePoint >= 32 && codePoint <= 0xd7ff) ||
        (codePoint >= 0xe000 && codePoint <= 0xfffd) ||
        (codePoint >= 0x10000 && codePoint <= 0x10ffff)
      )
    })
    .join('')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

export const escapeFormula = (value: string) => (/^[=+\-@\t\r]/.test(value) ? `'${value}` : value)

export const columnName = (index: number) => {
  let number = index + 1
  let name = ''
  while (number > 0) {
    number--
    name = String.fromCharCode(65 + (number % 26)) + name
    number = Math.floor(number / 26)
  }
  return name
}

const normalizeCell = (
  value: ExcelCellValue,
  escapeFormulas: boolean,
  formatBooleans: boolean,
): string | number => {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'boolean') return formatBooleans ? (value ? 'Có' : 'Không') : String(value)
  if (value === null || value === undefined) return ''
  const text = String(value)
  return escapeFormulas ? escapeFormula(text) : text
}

const formattedWidth = (value: string | number): number => {
  if (typeof value === 'number') {
    const digits = String(Math.trunc(Math.abs(value))).length
    return digits + Math.floor((digits - 1) / 3) + (value < 0 ? 1 : 0) + 4
  }
  const longest = value.split(/\r?\n/).reduce((best, line) => Math.max(best, line.length), 0)
  return Math.ceil(longest * 1.15) + 4
}

const computeColumnWidths = (sheet: StyledWorksheetInput, normalized: (string | number)[][]) => {
  const columnCount = normalized.reduce((max, row) => Math.max(max, row.length), 1)
  const widths = Array.from({ length: columnCount }, (_, col) => sheet.minWidths?.get(col) ?? 12)
  for (let rowIndex = 0; rowIndex < normalized.length; rowIndex++) {
    const row = normalized[rowIndex]
    const headerBoost = rowIndex === 0 ? 3 : 0
    for (let col = 0; col < row.length; col++) {
      const cap = sheet.maxWidths?.get(col) ?? 46
      const needed = formattedWidth(row[col]) + headerBoost
      if (needed > widths[col]) widths[col] = Math.min(cap, needed)
    }
  }
  return widths
}

const defaultStyleFor = (
  rowIndex: number,
  colIndex: number,
  rawValue: ExcelCellValue,
  normalizedValue: string | number,
  centerColumns?: ReadonlySet<number>,
): ExcelStyleId => {
  if (rowIndex === 0) return EXCEL_STYLE.HEADER
  const alt = rowIndex % 2 === 0
  if (typeof normalizedValue === 'number')
    return alt ? EXCEL_STYLE.DATA_NUM_ALT : EXCEL_STYLE.DATA_NUM
  if (typeof rawValue === 'boolean' || centerColumns?.has(colIndex))
    return alt ? EXCEL_STYLE.DATA_CENTER_ALT : EXCEL_STYLE.DATA_CENTER
  return alt ? EXCEL_STYLE.DATA_TEXT_ALT : EXCEL_STYLE.DATA_TEXT
}

const estimateRowHeight = (
  rowIndex: number,
  row: (string | number)[],
  widths: number[],
): number => {
  if (rowIndex === 0) return 30
  if (!row.length || row.every((cell) => cell === '')) return 12
  let maxLines = 1
  for (let col = 0; col < row.length; col++) {
    const cell = row[col]
    if (typeof cell !== 'string' || !cell) continue
    const usableWidth = Math.max(10, (widths[col] ?? 16) - 3)
    const lines = cell
      .split(/\r?\n/)
      .reduce((sum, part) => sum + Math.max(1, Math.ceil(part.length / usableWidth)), 0)
    if (lines > maxLines) maxLines = lines
  }
  return Math.min(76, Math.max(22, maxLines * 16 + 6))
}

const buildCellXml = (
  value: string | number,
  colIndex: number,
  rowNumber: number,
  styleId: ExcelStyleId,
) => {
  const address = `${columnName(colIndex)}${rowNumber}`
  return typeof value === 'number'
    ? `<c r="${address}" t="n" s="${styleId}"><v>${value}</v></c>`
    : `<c r="${address}" t="inlineStr" s="${styleId}"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`
}

const buildWorksheetXml = (sheet: StyledWorksheetInput) => {
  const escapeFormulas = sheet.escapeFormulas ?? false
  const formatBooleans = sheet.formatBooleans ?? true
  const normalized = sheet.rows.map((row) =>
    row.map((cell) => normalizeCell(cell, escapeFormulas, formatBooleans)),
  )
  const widths = computeColumnWidths(sheet, normalized)
  const colsXml = `<cols>${widths
    .map(
      (width, index) =>
        `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
    )
    .join('')}</cols>`
  const rowsXml = normalized
    .map((row, rowIndex) => {
      const rawRow = sheet.rows[rowIndex]
      const height =
        sheet.resolveRowHeight?.(rowIndex, rawRow) ?? estimateRowHeight(rowIndex, row, widths)
      const cells = row
        .map((value, colIndex) => {
          const style =
            sheet.resolveStyle?.(rowIndex, colIndex, rawRow[colIndex], rawRow) ??
            defaultStyleFor(rowIndex, colIndex, rawRow[colIndex], value, sheet.centerColumns)
          return buildCellXml(value, colIndex, rowIndex + 1, style)
        })
        .join('')
      return `<row r="${rowIndex + 1}" ht="${height}" customHeight="1">${cells}</row>`
    })
    .join('')
  const lastColumn = columnName(Math.max(0, widths.length - 1))
  const lastRow = Math.max(1, normalized.length)
  const tabColorXml = sheet.tabColor ? `<tabColor rgb="${sheet.tabColor}"/>` : ''
  const sheetPr = `<sheetPr>${tabColorXml}<pageSetUpPr fitToPage="1"/></sheetPr>`
  const view = sheet.freezeHeader
    ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>'
  const autoFilter = sheet.autoFilter ? `<autoFilter ref="A1:${lastColumn}${lastRow}"/>` : ''
  const margins =
    '<pageMargins left="0.45" right="0.45" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>'
  const pageSetup = '<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>'
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${sheetPr}${view}<sheetFormatPr defaultRowHeight="22"/>${colsXml}<sheetData>${rowsXml}</sheetData>${autoFilter}${margins}${pageSetup}</worksheet>`
}

const STYLESHEET_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts>' +
  '<fonts count="8">' +
  '<font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><color rgb="FF1E1B4B"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><color rgb="FF334155"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><color rgb="FF166534"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><color rgb="FF92400E"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><color rgb="FF991B1B"/><name val="Calibri"/></font>' +
  '<font><sz val="10.5"/><color rgb="FF9F1239"/><name val="Calibri"/></font>' +
  '</fonts>' +
  '<fills count="11">' +
  '<fill><patternFill patternType="none"/></fill>' +
  '<fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FF312E81"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFE0E7FF"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFFFF1F2"/><bgColor indexed="64"/></patternFill></fill>' +
  '</fills>' +
  '<borders count="7">' +
  '<border><left/><right/><top/><bottom/><diagonal/></border>' +
  '<border><left style="thin"><color rgb="FF4338CA"/></left><right style="thin"><color rgb="FF4338CA"/></right><top style="thin"><color rgb="FF312E81"/></top><bottom style="medium"><color rgb="FF1E1B4B"/></bottom><diagonal/></border>' +
  '<border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border>' +
  '<border><left style="thin"><color rgb="FFA5B4FC"/></left><right style="thin"><color rgb="FFA5B4FC"/></right><top style="thin"><color rgb="FFA5B4FC"/></top><bottom style="medium"><color rgb="FF6366F1"/></bottom><diagonal/></border>' +
  '<border><left style="thin"><color rgb="FF86EFAC"/></left><right style="thin"><color rgb="FF86EFAC"/></right><top style="thin"><color rgb="FF86EFAC"/></top><bottom style="thin"><color rgb="FF86EFAC"/></bottom><diagonal/></border>' +
  '<border><left style="thin"><color rgb="FFFCD34D"/></left><right style="thin"><color rgb="FFFCD34D"/></right><top style="thin"><color rgb="FFFCD34D"/></top><bottom style="thin"><color rgb="FFFCD34D"/></bottom><diagonal/></border>' +
  '<border><left style="thin"><color rgb="FFFCA5A5"/></left><right style="thin"><color rgb="FFFCA5A5"/></right><top style="thin"><color rgb="FFFCA5A5"/></top><bottom style="thin"><color rgb="FFFCA5A5"/></bottom><diagonal/></border>' +
  '</borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="14">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment vertical="center"/></xf>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="0" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="0" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="164" fontId="0" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
  '<xf numFmtId="164" fontId="0" fillId="4" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>' +
  '<xf numFmtId="0" fontId="0" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="0" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="2" fillId="5" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="3" fillId="6" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="4" fillId="7" borderId="4" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="5" fillId="8" borderId="5" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="6" fillId="9" borderId="6" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="7" fillId="10" borderId="6" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>' +
  '</cellXfs>' +
  '</styleSheet>'

export function buildStyledWorkbook(sheets: StyledWorksheetInput[]): Uint8Array {
  const overrides = sheets
    .map(
      (_, index) =>
        `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join('')
  const links = sheets
    .map(
      (_, index) =>
        `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
    )
    .join('')
  const workbookSheets = sheets
    .map(
      (sheet, index) =>
        `<sheet name="${escapeXml(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
    )
    .join('')
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${overrides}</Types>`,
    ),
    '_rels/.rels': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    ),
    'xl/workbook.xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${workbookSheets}</sheets></workbook>`,
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${links}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    'xl/styles.xml': strToU8(STYLESHEET_XML),
  }
  sheets.forEach((sheet, index) => {
    files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(buildWorksheetXml(sheet))
  })
  return zipSync(files)
}
