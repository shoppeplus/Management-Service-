import { randomUUID } from 'node:crypto'
import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { parseCatalogImportInput, parseCatalogRow } from './schema.mjs'

const fail = (code, message, status = 422) => {
  throw new DomainError(status, code, message)
}

export async function importCatalog(db, actor, input, executeInventory) {
  const asyncDb = createAsyncDatabase(db)
  const parsed = parseCatalogImportInput(input)
  if (
    !(await asyncDb
      .prepare('SELECT id FROM warehouses WHERE tenant_id=? AND id=? AND active=1')
      .get(actor.tenantId, parsed.warehouseId))
  ) {
    fail('NOT_FOUND', 'Kho không tồn tại hoặc đã ngừng hoạt động trong doanh nghiệp.', 404)
  }

  const seen = new Set()
  const rows = []
  for (const [index, rawRow] of parsed.rows.entries()) {
    try {
      const row = parseCatalogRow(rawRow)
      if (seen.has(row.sku)) fail('DUPLICATE_SKU', `SKU ${row.sku} bị lặp trong file Excel.`, 409)
      seen.add(row.sku)
      if (
        await asyncDb
          .prepare('SELECT id FROM inventory_skus WHERE tenant_id=? AND sku=?')
          .get(actor.tenantId, row.sku)
      ) {
        fail(
          'DUPLICATE_SKU',
          `SKU ${row.sku} đã có trong danh mục. Đổi SKU hoặc bỏ dòng này; hệ thống không ghi đè.`,
          409,
        )
      }
      const product = Object.fromEntries(
        Object.entries(rawRow).filter(
          ([key, value]) => !['quantity', 'cost'].includes(key) && value !== undefined,
        ),
      )
      if (rawRow.cost !== undefined && rawRow.cost !== null) product.cost = rawRow.cost
      rows.push({
        product: { ...product, sku: row.sku },
        quantity: row.quantity,
        cost: rawRow.cost,
        rowNumber: index + 2,
      })
    } catch (error) {
      if (error instanceof DomainError) error.message = `Dòng ${index + 2}: ${error.message}`
      throw error
    }
  }

  const importId = randomUUID()
  const skuIds = []
  const openingStock = []
  for (const row of rows) {
    try {
      const result = await executeInventory(actor, 'sku.create', row.product)
      skuIds.push(result.id)
      if (row.quantity > 0)
        openingStock.push({ skuId: result.id, quantity: row.quantity, unitCost: row.cost })
    } catch (error) {
      if (error instanceof DomainError) error.message = `Dòng ${row.rowNumber}: ${error.message}`
      throw error
    }
  }
  const documentIds = []
  for (let offset = 0; offset < openingStock.length; offset += 200) {
    const receipt = await executeInventory(actor, 'document.create', {
      type: 'receipt',
      warehouseId: parsed.warehouseId,
      reference: `EXCEL-${importId}`,
      reason: 'Nhập tồn đầu kỳ từ danh mục Excel đã kiểm tra',
      lines: openingStock.slice(offset, offset + 200),
    })
    await executeInventory(actor, 'document.approve', { id: receipt.id })
    await executeInventory(actor, 'document.post', { id: receipt.id })
    documentIds.push(receipt.id)
  }
  return {
    id: importId,
    importedCount: skuIds.length,
    stockedCount: openingStock.length,
    skuIds,
    documentId: documentIds[0] ?? null,
    documentIds,
  }
}
