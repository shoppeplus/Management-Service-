// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { parseVndInteger, rowsFromSheet, validateCatalogRows } from './excelCatalogValidator'
import {
  createCatalogExportWorkbook,
  createCatalogIssuesWorkbook,
  createCatalogWorkbook,
  readCatalogWorkbook,
} from './excelCatalogCodec'
import { createWarehouseWorkbook } from './warehouseExportWriter'

describe('catalog spreadsheet validation', () => {
  it('normalizes grouped Vietnamese currency and rejects fractional or negative amounts', () => {
    expect(parseVndInteger('1.250.000')).toEqual({ value: 1250000 })
    expect(parseVndInteger('250,000 đ')).toEqual({ value: 250000 })
    expect(parseVndInteger('12.5').error).toMatch(/số nguyên/i)
    expect(parseVndInteger('-10').error).toMatch(/âm/i)
  })

  it('treats categories as fully optional while still blocking missing opening-stock costs', () => {
    const categories = [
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
    ]
    const result = validateCatalogRows(
      [
        {
          sku: 'A-1',
          name: 'Sản phẩm thiếu giá vốn',
          category: 'Danh mục mới',
          subCategory: '',
          fulfillmentMode: 'stocked',
          unit: 'Cái',
          price: 100,
          quantity: 2,
          cost: undefined,
        },
        {
          sku: 'A-2',
          name: 'Sản phẩm chưa gắn danh mục',
          category: '',
          subCategory: '',
          fulfillmentMode: 'stocked',
          unit: 'Cái',
          price: 100,
          quantity: 2,
          cost: 50,
        },
        {
          sku: 'A-3',
          name: 'Chỉ có danh mục con',
          category: '',
          subCategory: 'Con lạc loài',
          fulfillmentMode: 'stocked',
          unit: 'Cái',
          price: 100,
          quantity: 0,
          cost: 50,
        },
      ],
      'opening_stock',
      categories,
      [],
    )
    expect(result.rows[0].severity).toBe('error')
    expect(result.rows[0].issues.join(' ')).toMatch(/giá vốn/i)
    expect(result.rows[0].data.category).toBe('')
    expect(result.rows[1].severity).toBe('valid')
    expect(result.rows[1].issues).toHaveLength(0)
    expect(result.rows[1].warnings).toHaveLength(0)
    expect(result.rows[2].severity).toBe('valid')
    expect(result.rows[2].data.category).toBe('')
    expect(result.rows[2].data.subCategory).toBe('')

    const withDefault = validateCatalogRows(
      [
        {
          sku: 'A-4',
          name: 'Dùng danh mục mặc định',
          category: '',
          subCategory: '',
          fulfillmentMode: 'stocked',
          unit: 'Cái',
          price: 100,
          quantity: 1,
          cost: 50,
        },
      ],
      'opening_stock',
      categories,
      [],
      { category: 'Thiết bị' },
    )
    expect(withDefault.rows[0].severity).toBe('valid')
    expect(withDefault.rows[0].data.category).toBe('Thiết bị')

    const reconcile = validateCatalogRows(
      [{ sku: 'A-1', name: 'Kiểm kê nhanh', category: '', subCategory: '', quantity: 5 }],
      'reconcile_stock',
      categories,
      [{ sku: 'A-1', cost: 50, onHand: 2 }],
    )
    expect(reconcile.errorCount).toBe(0)
    expect(reconcile.rows[0].warnings.join(' ')).not.toMatch(/danh mục/i)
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
    const archive = unzipSync(bytes)
    const sheet1Xml = strFromU8(archive['xl/worksheets/sheet1.xml'])
    const sheet3Xml = strFromU8(archive['xl/worksheets/sheet3.xml'])
    const stylesXml = strFromU8(archive['xl/styles.xml'])
    expect(stylesXml).toContain('formatCode="#,##0"')
    expect(sheet1Xml).toContain('<cols>')
    expect(sheet1Xml).toContain('s="13"')
    expect(sheet3Xml).toContain('s="10"')
    expect(sheet3Xml).toContain('s="11"')
    expect(sheet3Xml).toContain('s="12"')
    for (const key of [
      'xl/workbook.xml',
      'xl/styles.xml',
      'xl/worksheets/sheet1.xml',
      'xl/worksheets/sheet2.xml',
      'xl/worksheets/sheet3.xml',
    ]) {
      const parsed = new DOMParser().parseFromString(strFromU8(archive[key]), 'application/xml')
      expect(parsed.getElementsByTagName('parsererror')).toHaveLength(0)
    }
  })

  it('round-trips exported catalog rows into import validation without data loss', () => {
    const categories = [
      {
        id: 'parent',
        code: 'THIET_BI',
        name: 'Thiết bị',
        englishName: 'Equipment',
        parentId: null,
        sortOrder: 1,
        active: true,
        children: [
          {
            id: 'child',
            code: 'CAMERA',
            name: 'Camera',
            englishName: 'Camera',
            parentId: 'parent',
            sortOrder: 1,
            active: true,
          },
        ],
      },
    ]
    const bytes = createCatalogExportWorkbook(
      { warehouses: [{ code: 'HN', name: 'Kho Hà Nội' }], categories },
      [
        [
          'CAM-01',
          'Camera Pro',
          'Thiết bị',
          'Camera',
          'stocked',
          'Cái',
          1200000,
          15,
          800000,
          3,
          50,
          5,
          'Có',
          24,
          'https://example.com/cam.png',
          'Camera an ninh',
        ],
      ],
    )
    const workbook = readCatalogWorkbook(bytes)
    const rawRows = rowsFromSheet(workbook.sheets[0].rows)
    const validated = validateCatalogRows(rawRows, 'update_catalog', categories, [
      { sku: 'CAM-01', cost: 800000, onHand: 15 },
    ])
    expect(validated.errorCount).toBe(0)
    expect(validated.rows[0].data).toEqual({
      sku: 'CAM-01',
      name: 'Camera Pro',
      category: 'Thiết bị',
      subCategory: 'Camera',
      fulfillmentMode: 'stocked',
      unit: 'Cái',
      price: 1200000,
      quantity: 15,
      cost: 800000,
      reorderPoint: 3,
      maxStock: 50,
      leadTimeDays: 5,
      serialTracked: true,
      warrantyMonths: 24,
      imageUrl: 'https://example.com/cam.png',
      description: 'Camera an ninh',
    })
  })

  it('reads Danh mục SKU sheet exported by standard warehouse workbook for re-import', () => {
    const categories = [
      {
        id: 'parent',
        code: 'THIET_BI',
        name: 'Thiết bị',
        englishName: 'Equipment',
        parentId: null,
        sortOrder: 1,
        active: true,
        children: [],
      },
    ]
    const bytes = createWarehouseWorkbook({
      report: [['Thông tin báo cáo', 'Giá trị']],
      sheets: [
        {
          name: 'Danh mục SKU',
          columns: [
            { key: 'sku', label: 'SKU' },
            { key: 'name', label: 'Tên sản phẩm' },
            { key: 'category', label: 'Danh mục Cha' },
            { key: 'fulfillmentMode', label: 'Loại hình' },
            { key: 'unit', label: 'Đơn vị' },
            { key: 'price', label: 'Giá bán VND' },
            { key: 'onHand', label: 'Số lượng tồn' },
            { key: 'cost', label: 'Giá vốn VND' },
          ],
          rows: [
            {
              sku: 'DEV-01',
              name: 'Thiết bị 1',
              category: 'Thiết bị',
              fulfillmentMode: 'stocked',
              unit: 'Cái',
              price: 500000,
              onHand: 8,
              cost: 300000,
            },
          ],
        },
      ],
    })
    const workbook = readCatalogWorkbook(bytes)
    const rawRows = rowsFromSheet(workbook.sheets[0].rows)
    const validated = validateCatalogRows(rawRows, 'reconcile_stock', categories, [
      { sku: 'DEV-01', cost: 300000, onHand: 5 },
    ])
    expect(validated.errorCount).toBe(0)
    expect(validated.rows[0].data.quantity).toBe(8)
    expect(validated.rows[0].data.price).toBe(500000)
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
