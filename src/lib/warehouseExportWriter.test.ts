import { strFromU8, unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { createWarehouseCsv, createWarehouseWorkbook } from './warehouseExportWriter'

const columns = [
  { key: 'sku', label: 'Mã SKU' },
  { key: 'quantity', label: 'Số lượng' },
  { key: 'note', label: 'Ghi chú' },
]

describe('warehouse export writer', () => {
  it('creates a multi-sheet workbook with numeric cells, frozen headers, and filters', () => {
    const bytes = createWarehouseWorkbook({
      report: [
        ['Thông tin báo cáo', 'Giá trị'],
        ['Dòng', 1],
      ],
      sheets: [
        {
          name: 'Sổ cái / Kho',
          columns,
          rows: [{ sku: 'A-1', quantity: 125000, note: '=1+1' }],
        },
        { name: 'Danh mục', columns: [{ key: 'sku', label: 'SKU' }], rows: [{ sku: 'B-1' }] },
      ],
    })
    const files = unzipSync(bytes)
    const workbook = strFromU8(files['xl/workbook.xml'])
    const styles = strFromU8(files['xl/styles.xml'])
    const sheet = strFromU8(files['xl/worksheets/sheet2.xml'])
    expect(workbook.match(/<sheet /g)).toHaveLength(3)
    expect(workbook).toContain('name="Sổ cái _ Kho"')
    expect(styles).toContain('formatCode="#,##0"')
    expect(sheet).toContain('<tabColor rgb="FF4338CA"/>')
    expect(sheet).toContain('<cols>')
    expect(sheet).toContain('<pane ySplit="1" topLeftCell="A2"')
    expect(sheet).toContain('<autoFilter ref="A1:C2"/>')
    expect(sheet).toContain('<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>')
    expect(sheet).toContain('<c r="B2" t="n" s="4"><v>125000</v></c>')
    expect(sheet).toContain("'=1+1")
    expect(sheet).not.toContain('<f>')
  })

  it('adds a UTF-8 BOM and escapes every dangerous formula prefix in CSV', () => {
    const values = ['=1+1', '+CMD', '-2+3', '@SUM(A1)', '\t=2+2', '\r=3+3']
    const csv = createWarehouseCsv(
      columns,
      values.map((note) => ({ sku: note, quantity: 1, note })),
    )
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    for (const value of values) expect(csv).toContain(`'${value}`)
    expect(csv).toContain('Mã SKU')
  })

  it('escapes formula prefixes in every XLSX string cell', () => {
    const values = ['=1+1', '+CMD', '-2+3', '@SUM(A1)']
    const bytes = createWarehouseWorkbook({
      report: [['Ghi chú', values[0]]],
      sheets: [
        {
          name: 'Dữ liệu',
          columns: [{ key: 'note', label: 'Ghi chú' }],
          rows: values.map((note) => ({ note })),
        },
      ],
    })
    const xml = strFromU8(unzipSync(bytes)['xl/worksheets/sheet2.xml'])
    for (const value of values) expect(xml).toContain(`'${value}`)
    expect(xml).not.toContain('<f>')
  })
})
