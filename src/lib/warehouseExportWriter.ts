import { strToU8, zipSync } from 'fflate'

export type WarehouseExportCell = string | number | boolean | null | undefined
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

const escapeXml = (value: string) =>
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
const escapeFormula = (value: string) => (/^[=+\-@\t\r]/.test(value) ? `'${value}` : value)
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
const safeCell = (value: WarehouseExportCell) =>
  typeof value === 'string'
    ? escapeFormula(value)
    : typeof value === 'boolean'
      ? String(value)
      : value
const cellXml = (value: WarehouseExportCell, column: number, row: number) => {
  const safe = safeCell(value)
  const address = `${columnName(column)}${row}`
  return typeof safe === 'number' && Number.isFinite(safe)
    ? `<c r="${address}" t="n"><v>${safe}</v></c>`
    : `<c r="${address}" t="inlineStr" s="${row === 1 ? 1 : 0}"><is><t xml:space="preserve">${escapeXml(String(safe ?? ''))}</t></is></c>`
}
const worksheetXml = (rows: WarehouseExportCell[][], dataSheet: boolean) => {
  const contents = rows
    .map(
      (row, rowIndex) =>
        `<row r="${rowIndex + 1}">${row.map((cell, columnIndex) => cellXml(cell, columnIndex, rowIndex + 1)).join('')}</row>`,
    )
    .join('')
  const lastColumn = columnName(Math.max(0, (rows[0]?.length ?? 1) - 1))
  const lastRow = Math.max(1, rows.length)
  const view = dataSheet
    ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>'
  const filter = dataSheet ? `<autoFilter ref="A1:${lastColumn}${lastRow}"/>` : ''
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${view}<sheetFormatPr defaultRowHeight="18"/><sheetData>${contents}</sheetData>${filter}</worksheet>`
}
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
const encodeWorkbook = (input: WarehouseExportWorkbook) => {
  const names = safeSheetNames(['0_Thong_Tin_Bao_Cao', ...input.sheets.map((sheet) => sheet.name)])
  const data = [
    input.report,
    ...input.sheets.map((sheet) => [
      sheet.columns.map((column) => column.label),
      ...sheet.rows.map((row) => sheet.columns.map((column) => row[column.key])),
    ]),
  ]
  const overrides = data
    .map(
      (_, index) =>
        `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join('')
  const links = data
    .map(
      (_, index) =>
        `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
    )
    .join('')
  const workbookSheets = names
    .map(
      (name, index) =>
        `<sheet name="${escapeXml(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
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
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${links}<Relationship Id="rId${data.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    'xl/styles.xml': strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF6157D8"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs></styleSheet>',
    ),
  }
  data.forEach((rows, index) => {
    files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(worksheetXml(rows, index > 0))
  })
  return zipSync(files)
}

export const createWarehouseWorkbook = (input: WarehouseExportWorkbook) => encodeWorkbook(input)

export function createWarehouseCsv(columns: WarehouseExportColumn[], rows: WarehouseExportRow[]) {
  const quote = (value: WarehouseExportCell) => {
    const text = String(safeCell(value) ?? '')
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  const lines = [
    columns.map((column) => quote(column.label)).join(','),
    ...rows.map((row) => columns.map((column) => quote(row[column.key])).join(',')),
  ]
  return `\uFEFF${lines.join('\r\n')}`
}

export const createWarehouseJson = (rows: WarehouseExportRow[]) => JSON.stringify(rows, null, 2)
