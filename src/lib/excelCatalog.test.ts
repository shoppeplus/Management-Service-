// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { strToU8, zipSync } from 'fflate'
import { parseVndInteger, validateCatalogRows } from './excelCatalogValidator'
import {
  createCatalogIssuesWorkbook,
  createCatalogWorkbook,
  readCatalogWorkbook,
} from './excelCatalogCodec'

describe('catalog spreadsheet validation', () => {
  it('normalizes grouped Vietnamese currency and rejects fractional or negative amounts', () => {
    expect(parseVndInteger('1.250.000')).toEqual({ value: 1250000 })
    expect(parseVndInteger('250,000 đ')).toEqual({ value: 250000 })
    expect(parseVndInteger('12.5').error).toMatch(/số nguyên/i)
    expect(parseVndInteger('-10').error).toMatch(/âm/i)
  })

  it('marks invalid categories and missing opening-stock costs as errors', () => {
    const result = validateCatalogRows(
      [
        {
          sku: 'A-1',
          name: 'Sản phẩm',
          category: 'Sai danh mục',
          subCategory: '',
          fulfillmentMode: 'stocked',
          unit: 'Cái',
          price: 100,
          quantity: 2,
          cost: undefined,
        },
      ],
      'opening_stock',
      [
        {
          id: 'cat',
          code: 'THIET_BI',
          name: 'Thiết bị',
          englishName: 'Equipment',
          parentId: null,
          sortOrder: 1,
          active: true,
          children: [],
        },
      ],
      [],
    )
    expect(result.rows[0].severity).toBe('error')
    expect(result.rows[0].issues.join(' ')).toMatch(/danh mục/i)
    expect(result.rows[0].issues.join(' ')).toMatch(/giá vốn/i)
  })

  it('marks duplicate SKUs as errors and commercial price or stock limits as warnings', () => {
    const categories = [
      {
        id: 'parent',
        code: 'PARENT',
        name: 'Thiết bị',
        englishName: 'Equipment',
        parentId: null,
        sortOrder: 1,
        active: true,
        children: [
          {
            id: 'child',
            code: 'CHILD',
            name: 'Camera',
            englishName: 'Camera',
            parentId: 'parent',
            sortOrder: 1,
            active: true,
          },
        ],
      },
    ]
    const row = {
      sku: 'A-1',
      name: 'Camera',
      category: 'Thiết bị',
      subCategory: 'Camera',
      fulfillmentMode: 'stocked',
      unit: 'Cái',
      price: 100,
      quantity: 12,
      cost: 200,
      maxStock: 10,
    }
    const result = validateCatalogRows([row, row], 'update_catalog', categories, [
      { sku: 'A-1', cost: 200, onHand: 2 },
    ])
    expect(result.rows[0].severity).toBe('warning')
    expect(result.rows[0].warnings.join(' ')).toMatch(/giá vốn/i)
    expect(result.rows[0].warnings.join(' ')).toMatch(/tối đa/i)
    expect(result.rows[1].severity).toBe('error')
    expect(result.rows[1].issues.join(' ')).toMatch(/lặp/i)
  })

  it('round-trips an XLSX workbook with all three sheets and example rows', () => {
    const bytes = createCatalogWorkbook({
      warehouses: [{ code: 'HN', name: 'Kho Hà Nội' }],
      categories: [
        {
          id: 'cat',
          code: 'THIET_BI',
          name: 'Thiết bị',
          englishName: 'Equipment',
          parentId: null,
          sortOrder: 1,
          active: true,
          children: [],
        },
      ],
    })
    const workbook = readCatalogWorkbook(bytes)
    expect(workbook.sheets).toHaveLength(3)
    expect(workbook.sheets[0].rows[0]).toContain('SKU')
    expect(workbook.sheets[0].rows.length).toBeGreaterThanOrEqual(3)
    expect(workbook.sheets[1].rows.flat().join(' ')).toContain('Kho Hà Nội')
    expect(workbook.sheets[2].rows.flat().join(' ')).toMatch(/opening_stock/i)
  })

  it('exports flagged rows with a final explanation column', () => {
    const bytes = createCatalogIssuesWorkbook({ warehouses: [], categories: [] }, [
      [
        'A-1',
        'Item',
        'Category',
        '',
        'stocked',
        'Each',
        100,
        1,
        200,
        0,
        10,
        0,
        'No',
        0,
        '',
        '',
        'Price below cost',
      ],
    ])
    const workbook = readCatalogWorkbook(bytes)
    expect(workbook.sheets[0].rows[0][16]).toBe('Chi tiết lỗi / Cảnh báo')
    expect(workbook.sheets[0].rows[1][16]).toBe('Price below cost')
    expect(workbook.sheets[0].rows).toHaveLength(2)
  })

  it('rejects compressed workbooks with oversized expanded files', () => {
    const bytes = zipSync({ 'oversized.xml': new Uint8Array(8 * 1024 * 1024 + 1) })
    expect(() => readCatalogWorkbook(bytes)).toThrow(/giải nén vượt giới hạn/i)
  })

  it('rejects XLSX uploads larger than the compressed input limit', () => {
    const bytes = strToU8('x'.repeat(10 * 1024 * 1024 + 1))
    expect(() => readCatalogWorkbook(bytes)).toThrow(/dung lượng tối đa/i)
  })
})
