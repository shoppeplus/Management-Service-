import { DomainError } from '../../database.mjs'

const fail = (code, message, status = 409) => {
  throw new DomainError(status, code, message)
}

const action = (inventory, actor, name, input) =>
  inventory.executeImportWorkflowInTransaction(actor, name, input)

async function createProducts(inventory, actor, batch, rows, repository) {
  const created = new Map()
  for (const row of rows) {
    const product = await action(inventory, actor, 'sku.create', {
      sku: row.sku,
      name: row.name,
      category: row.category,
      subCategory: row.subCategory,
      fulfillmentMode: row.fulfillmentMode,
      unit: row.unit,
      price: row.price ?? null,
      cost: row.cost ?? 0,
      serialTracked: row.serialTracked,
      warrantyMonths: row.warrantyMonths,
      reorderPoint: row.reorderPoint,
      maxStock: row.maxStock,
      leadTimeDays: row.leadTimeDays,
      imageUrl: row.imageUrl ?? null,
      description: row.description ?? null,
    })
    created.set(row.sku, product.id)
    if (row.marketplaceSkus?.length)
      await repository.linkMarketplaceSkus(
        row.marketplaceSkus,
        product.id,
        actor.userId,
        new Date().toISOString(),
      )
  }
  return created
}

async function postDocuments(inventory, actor, warehouseId, batchId, type, lines) {
  const documentIds = []
  for (let offset = 0; offset < lines.length; offset += 200) {
    const document = await action(inventory, actor, 'document.create', {
      type,
      warehouseId,
      reference: `BATCH-${batchId}`,
      reason:
        type === 'adjustment'
          ? `Cân bằng tồn theo lô Excel BATCH-${batchId}`
          : `Nhập tồn đầu kỳ theo lô Excel BATCH-${batchId}`,
      lines: lines.slice(offset, offset + 200),
    })
    await action(inventory, actor, 'document.approve', { id: document.id })
    await action(inventory, actor, 'document.post', { id: document.id })
    documentIds.push(document.id)
  }
  return documentIds
}

async function openingStock(inventory, actor, batch, rows, repository) {
  const created = await createProducts(inventory, actor, batch, rows, repository)
  const locationId = await repository.defaultLocation(batch.warehouse_id)
  if (!locationId) fail('LOCATION_NOT_FOUND', 'Kho không có vị trí mặc định để nhập tồn.')
  const lines = rows
    .filter((row) => row.quantity > 0)
    .map((row) => ({
      skuId: created.get(row.sku),
      quantity: row.quantity,
      unitCost: row.cost,
      locationId,
    }))
  const documentIds = lines.length
    ? await postDocuments(inventory, actor, batch.warehouse_id, batch.id, 'receipt', lines)
    : []
  return { createdProducts: created.size, adjustedSkus: 0, documentIds }
}

async function updateCatalog(inventory, actor, rows, repository) {
  let updatedProducts = 0
  for (const row of rows) {
    const current = await repository.sku(row.sku)
    if (!current) fail('SKU_NOT_FOUND', `SKU ${row.sku} không còn tồn tại.`, 409)
    const category = row.category ? row.category : current.category
    const subCategory = row.category ? row.subCategory : current.sub_category
    const input = {
      id: current.id,
      sku: row.sku,
      name: row.name,
      category,
      subCategory,
      fulfillmentMode: row.fulfillmentMode,
      unit: row.unit,
      price: row.price ?? null,
      serialTracked: row.serialTracked,
      warrantyMonths: row.warrantyMonths,
      reorderPoint: row.reorderPoint,
      maxStock: row.maxStock,
      leadTimeDays: row.leadTimeDays,
      imageUrl: row.imageUrl ?? null,
      description: row.description ?? null,
    }
    if (row.cost != null) input.cost = row.cost
    await action(inventory, actor, 'sku.update', input)
    updatedProducts++
  }
  return { createdProducts: 0, updatedProducts, adjustedSkus: 0, documentIds: [] }
}

async function reconcileStock(inventory, actor, batch, rows, repository) {
  const locationId = await repository.defaultLocation(batch.warehouse_id)
  if (!locationId) fail('LOCATION_NOT_FOUND', 'Kho không có vị trí mặc định để cân bằng tồn.')
  const adjustments = []
  const reconciliation = []
  for (const row of rows) {
    const sku = await repository.sku(row.sku)
    if (!sku) fail('SKU_NOT_FOUND', `SKU ${row.sku} không còn tồn tại.`, 409)
    const currentQuantity = await repository.balances(batch.warehouse_id, sku.id)
    const delta = row.quantity - currentQuantity
    reconciliation.push({ sku: row.sku, currentQuantity, targetQuantity: row.quantity, delta })
    if (!delta) continue
    if (sku.serial_tracked)
      fail(
        'SERIAL_COUNT_REQUIRED',
        `SKU ${row.sku} quản lý serial; cần kiểm kê serial riêng trước khi điều chỉnh.`,
        422,
      )
    if (delta > 0) {
      adjustments.push({
        skuId: sku.id,
        quantity: delta,
        unitCost: row.cost ?? sku.cost ?? 0,
        locationId,
      })
      continue
    }
    let remaining = -delta
    for (const balance of await repository.stockLocations(batch.warehouse_id, sku.id)) {
      const available = balance.onHand - balance.reserved - balance.damaged - balance.warranty
      const quantity = Math.min(remaining, Math.max(0, available))
      if (!quantity) continue
      adjustments.push({
        skuId: sku.id,
        quantity: -quantity,
        unitCost: row.cost ?? sku.cost ?? 0,
        locationId: balance.locationId,
      })
      remaining -= quantity
      if (!remaining) break
    }
    if (remaining)
      fail(
        'INSUFFICIENT_STOCK',
        `SKU ${row.sku}: tồn mục tiêu thấp hơn lượng đang giữ/hỏng/bảo hành.`,
        409,
      )
  }
  const documentIds = adjustments.length
    ? await postDocuments(inventory, actor, batch.warehouse_id, batch.id, 'adjustment', adjustments)
    : []
  return {
    createdProducts: 0,
    adjustedSkus: adjustments.length,
    documentIds,
    reconciliation,
  }
}

export async function applyImportBatch(inventory, actor, batch, rows, repository) {
  if (batch.import_mode === 'opening_stock')
    return openingStock(inventory, actor, batch, rows, repository)
  if (batch.import_mode === 'update_catalog')
    return updateCatalog(inventory, actor, rows, repository)
  if (batch.import_mode === 'reconcile_stock')
    return reconcileStock(inventory, actor, batch, rows, repository)
  fail('INVALID_IMPORT_MODE', 'Chế độ nhập lô không được hỗ trợ.', 422)
}
