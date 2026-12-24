import { hasAdminCapabilityAsync } from '../../access-control.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { categoryAliases, normalizeCategory } from '../../lib/category-scope.mjs'
import { productVisibilityAsync } from '../../lib/product-visibility.mjs'
import { DomainError } from '../../database.mjs'

const aliases = (row) => categoryAliases(row)

function resolveCategoryMatch(row, categories) {
  if (!row.category) return { matched: false, parent: null, child: null }
  const parent = categories.find(
    (category) =>
      !category.parentId &&
      [...aliases(category)].some((alias) => alias === normalizeCategory(row.category)),
  )
  if (!parent) return { matched: false, parent: null, child: null }
  if (!row.subCategory) return { matched: true, parent, child: null }
  const child = categories.find(
    (item) =>
      item.parentId === parent.id &&
      [...aliases(item)].some((alias) => alias === normalizeCategory(row.subCategory)),
  )
  return { matched: Boolean(child), parent, child: child ?? null }
}

export async function validateBatchRows(db, actor, repository, batch) {
  const asyncDb = createAsyncDatabase(db)
  const warehouse = await repository.warehouse(batch.warehouseId)
  if (!warehouse)
    throw new DomainError(422, 'WAREHOUSE_INVALID', 'Kho không tồn tại hoặc đã ngừng hoạt động.')
  const [categories, visibility] = await Promise.all([
    repository.categories(),
    productVisibilityAsync(asyncDb, actor),
  ])
  const { visible } = visibility
  const seen = new Set()
  const seenMarketplaceSkus = new Set()
  const stagedRows = []
  const errors = []

  for (let index = 0; index < batch.rows.length; index += 1) {
    const row = batch.rows[index]
    const rowNumber = index + 2
    const sku = row.sku.toUpperCase()
    const normalizedSku = sku.toLocaleLowerCase()
    const existing = await repository.sku(sku)
    const warnings = []
    if (row.marketplaceSkus?.length) {
      if (
        batch.importMode !== 'opening_stock' ||
        !(await hasAdminCapabilityAsync(asyncDb, actor, 'catalog.manage'))
      )
        errors.push(`Dòng ${rowNumber}: chỉ quản trị viên được liên kết SKU TikTok Shop.`)
      for (const reference of row.marketplaceSkus) {
        const key = `${reference.shopId}:${reference.productId}:${reference.externalSkuId}`
        const remote = await asyncDb
          .prepare(
            `SELECT seller_sku,internal_sku_id FROM tiktokshop_catalog_skus
             WHERE tenant_id=? AND shop_id=? AND product_id=? AND external_sku_id=?`,
          )
          .get(actor.tenantId, reference.shopId, reference.productId, reference.externalSkuId)
        const expectedSku = remote?.seller_sku?.trim()
          ? remote.seller_sku.trim().toUpperCase()
          : `TTS-${reference.externalSkuId}`
        if (
          !remote ||
          remote.internal_sku_id !== null ||
          expectedSku !== sku ||
          seenMarketplaceSkus.has(key)
        )
          errors.push(`Dòng ${rowNumber}: liên kết SKU TikTok Shop không hợp lệ hoặc đã sử dụng.`)
        seenMarketplaceSkus.add(key)
      }
    }
    if (seen.has(normalizedSku)) errors.push(`Dòng ${rowNumber}: SKU bị trùng trong file.`)
    seen.add(normalizedSku)
    let resolvedCategory = row.category
    let resolvedSubCategory = row.subCategory
    if (batch.importMode !== 'reconcile_stock') {
      if (!row.category) {
        resolvedCategory = ''
        resolvedSubCategory = ''
      } else {
        const match = resolveCategoryMatch(row, categories)
        if (match.matched) {
          resolvedCategory = match.parent.name
          resolvedSubCategory = match.child?.name ?? ''
        } else {
          resolvedCategory = ''
          resolvedSubCategory = ''
        }
      }
    }
    if (batch.importMode === 'opening_stock') {
      if (existing) errors.push(`Dòng ${rowNumber}: SKU đã tồn tại, không thể nhập tồn đầu kỳ.`)
      if (row.quantity > 0 && row.cost == null)
        errors.push(`Dòng ${rowNumber}: Tồn đầu kỳ lớn hơn 0 cần có giá vốn.`)
      if (row.quantity > 0 && row.serialTracked)
        errors.push(`Dòng ${rowNumber}: SKU theo dõi serial cần danh sách serial riêng.`)
    } else if (!existing || !visible(existing)) {
      errors.push(`Dòng ${rowNumber}: SKU không tồn tại hoặc nằm ngoài phạm vi được cấp.`)
    }
    if (batch.importMode === 'reconcile_stock' && existing?.serial_tracked) {
      const current = await repository.balances(batch.warehouseId, existing.id)
      if (row.quantity !== current)
        errors.push(`Dòng ${rowNumber}: SKU theo dõi serial cần kiểm kê serial riêng.`)
    }

    const compareCost = row.cost ?? existing?.cost
    if (row.price == null || row.price === 0) warnings.push('Chưa đặt giá bán hoặc giá bán bằng 0.')
    if (row.price != null && compareCost != null && row.price < compareCost)
      warnings.push('Giá bán thấp hơn giá vốn.')
    if (row.quantity > row.maxStock) warnings.push('Số lượng vượt tồn tối đa.')
    if (batch.importMode === 'reconcile_stock' && existing) {
      const current = await repository.balances(batch.warehouseId, existing.id)
      if (Math.abs(row.quantity - current) > Math.max(1, row.maxStock))
        warnings.push('Độ lệch kiểm kê vượt ngưỡng tồn tối đa.')
    }
    stagedRows.push({
      rowNumber,
      sku,
      payload: { ...row, sku, category: resolvedCategory, subCategory: resolvedSubCategory },
      severity: warnings.length ? 'warning' : 'valid',
      warnings,
    })
  }

  if (errors.length)
    throw new DomainError(422, 'IMPORT_ROWS_INVALID', errors.slice(0, 20).join(' '))
  return stagedRows
}
