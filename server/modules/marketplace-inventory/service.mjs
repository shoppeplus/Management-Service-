import { hasAdminCapabilityAsync } from '../../access-control.mjs'
import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { createMarketplaceStock } from '../marketplace-stock/service.mjs'
import { productVisibilityAsync } from '../../lib/product-visibility.mjs'
import { createInventoryStaging } from '../inventory-staging/service.mjs'
import {
  bootstrapPreviewSchema,
  bootstrapStageSchema,
  parse,
  policySchema,
  reconciliationStageSchema,
} from './schema.mjs'
export { calculatePublishableStock, classifyStockDrift } from '../marketplace-stock/service.mjs'

export function groupMarketplaceSkus(variants, options) {
  const grouped = new Map()
  for (const variant of variants) {
    const sellerSku =
      typeof variant.sellerSku === 'string' && variant.sellerSku.trim()
        ? variant.sellerSku.trim().toUpperCase()
        : `TTS-${variant.externalSkuId}`
    const current = grouped.get(sellerSku) ?? {
      sku: sellerSku,
      suggestedName: variant.title,
      quantity: 0,
      marketplaceSkus: [],
      quantities: [],
    }
    const quantity = variant.remoteQuantity
    current.marketplaceSkus.push({
      shopId: variant.shopId,
      productId: variant.productId,
      externalSkuId: variant.externalSkuId,
    })
    if (Number.isSafeInteger(quantity) && quantity >= 0)
      current.quantities.push({ shopId: variant.shopId, quantity })
    grouped.set(sellerSku, current)
  }

  return [...grouped.values()]
    .map((group) => {
      if (options.rule === 'sum') {
        group.quantity = safeSum(group.quantities.map((item) => item.quantity))
      } else if (options.rule === 'max') {
        group.quantity = Math.max(0, ...group.quantities.map((item) => item.quantity))
      } else if (options.rule === 'primary_shop') {
        if (!options.primaryShopId)
          throw new TypeError('primaryShopId is required for the primary_shop rule')
        group.quantity = group.quantities
          .filter((item) => item.shopId === options.primaryShopId)
          .reduce((sum, item) => safeSum([sum, item.quantity]), 0)
      } else {
        throw new TypeError('Unsupported marketplace stock merge rule')
      }
      delete group.quantities
      return group
    })
    .sort((left, right) => left.sku.localeCompare(right.sku))
}

function safeSum(values) {
  const total = values.reduce((sum, value) => sum + BigInt(value), 0n)
  if (total > BigInt(Number.MAX_SAFE_INTEGER))
    throw new RangeError('Stock total exceeds safe range')
  return Number(total)
}

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export function createMarketplaceInventory(db, inventory) {
  const asyncDb = createAsyncDatabase(db)
  const { authorize, repositoryFor, reconciliation } = createMarketplaceStock(asyncDb)
  const requireShop = async (repository, shopId) => {
    if (!(await repository.shops()).some((shop) => shop.shopId === shopId))
      fail(404, 'SHOP_NOT_FOUND', 'Không tìm thấy Shop TikTok trong doanh nghiệp.')
  }
  const preview = async (actor, input) => {
    const options = parse(bootstrapPreviewSchema, input)
    await authorize(actor)
    if (!(await hasAdminCapabilityAsync(asyncDb, actor, 'catalog.manage')))
      fail(403, 'FORBIDDEN', 'Chỉ chủ doanh nghiệp hoặc quản trị viên được xem dữ liệu dựng kho.')
    const repository = repositoryFor(actor)
    if (options.primaryShopId) await requireShop(repository, options.primaryShopId)
    const rows = await repository.bootstrapVariants()
    return {
      mergeRule: options.mergeRule,
      primaryShopId: options.primaryShopId ?? null,
      shops: await repository.shops(),
      products: groupMarketplaceSkus(rows, {
        rule: options.mergeRule,
        primaryShopId: options.primaryShopId,
      }).map((group) => ({
        ...group,
        remotePriceVnd:
          rows.find(
            (row) =>
              row.sellerSku?.trim().toUpperCase() === group.sku ||
              (!row.sellerSku?.trim() && `TTS-${row.externalSkuId}` === group.sku),
          )?.remotePriceVnd ?? null,
      })),
    }
  }

  return {
    bootstrapPreview: preview,
    async bootstrapStage(actor, input) {
      const request = parse(bootstrapStageSchema, input)
      if (!(await hasAdminCapabilityAsync(asyncDb, actor, 'catalog.manage')))
        fail(403, 'FORBIDDEN', 'Chỉ chủ doanh nghiệp hoặc quản trị viên được dựng kho từ sàn.')
      await authorize(actor)
      const repository = repositoryFor(actor)
      if (!(await repository.warehouse(request.warehouseId)))
        fail(422, 'WAREHOUSE_INVALID', 'Kho không tồn tại hoặc đã ngừng hoạt động.')
      const groups = (
        await preview(actor, {
          mergeRule: request.mergeRule,
          ...(request.primaryShopId ? { primaryShopId: request.primaryShopId } : {}),
        })
      ).products
      const bySku = new Map(groups.map((group) => [group.sku.toLocaleLowerCase(), group]))
      const seen = new Set()
      const rows = request.products.map((product) => {
        const key = product.sku.toLocaleLowerCase()
        const group = bySku.get(key)
        if (!group || seen.has(key))
          fail(422, 'INVALID_BOOTSTRAP_SKU', 'SKU đề xuất không hợp lệ hoặc bị trùng.')
        seen.add(key)
        return {
          ...product,
          quantity: group.quantity,
          marketplaceSkus: group.marketplaceSkus,
        }
      })
      return createInventoryStaging(db, inventory).createBatch(actor, {
        warehouseId: request.warehouseId,
        fileName: 'TikTok Shop bootstrap',
        importMode: 'opening_stock',
        note: `Dựng kho từ TikTok Shop theo quy tắc ${request.mergeRule}.`,
        rows,
      })
    },
    reconciliation,
    async updatePolicy(actor, rawShopId, input) {
      const policy = parse(policySchema, input)
      if (!(await hasAdminCapabilityAsync(asyncDb, actor, 'catalog.manage')))
        fail(403, 'FORBIDDEN', 'Chỉ chủ doanh nghiệp hoặc quản trị viên được sửa chính sách.')
      await authorize(actor)
      const repository = repositoryFor(actor)
      await requireShop(repository, rawShopId)
      if (policy.defaultWarehouseId && !(await repository.warehouse(policy.defaultWarehouseId)))
        fail(422, 'WAREHOUSE_INVALID', 'Kho mặc định không tồn tại hoặc đã ngừng hoạt động.')
      await repository.insertPolicy({
        ...policy,
        shopId: rawShopId,
        updatedAt: repository.timestamp(),
      })
      return { shopId: rawShopId, ...policy }
    },
    async stageReconciliation(actor, input) {
      const request = parse(reconciliationStageSchema, input)
      const permissions = await authorize(actor)
      if (
        !(await hasAdminCapabilityAsync(asyncDb, actor, 'catalog.manage')) &&
        !permissions.includes('document.create') &&
        !permissions.includes('sku.import')
      )
        fail(403, 'FORBIDDEN', 'Cần quyền nhập SKU và tạo chứng từ để lập lô cân bằng.')
      const repository = repositoryFor(actor)
      await requireShop(repository, request.shopId)
      if (!(await repository.warehouse(request.warehouseId)))
        fail(422, 'WAREHOUSE_INVALID', 'Kho không tồn tại hoặc đã ngừng hoạt động.')
      const visibility = (await productVisibilityAsync(asyncDb, actor)).visible
      const rows = (await repository.mappedVariants())
        .filter((row) => row.shopId === request.shopId && row.remoteQuantity !== null)
        .filter(visibility)
      const unique = new Map()
      for (const row of rows) {
        if (unique.has(row.skuId))
          fail(409, 'AMBIGUOUS_MARKETPLACE_STOCK', 'Một SKU nội bộ có nhiều số tồn trên Shop.')
        unique.set(row.skuId, row)
      }
      const batchRows = [...unique.values()].map((row) => ({
        sku: row.sku,
        name: row.name,
        category: row.category,
        subCategory: row.subCategory ?? '',
        price: row.price,
        quantity: row.remoteQuantity,
        cost: row.cost,
        reorderPoint: row.reorderPoint,
        maxStock: row.maxStock,
        leadTimeDays: 0,
        serialTracked: false,
        warrantyMonths: 0,
      }))
      if (!batchRows.length)
        fail(422, 'NO_MARKETPLACE_STOCK', 'Không có SKU đã liên kết và đồng bộ tồn để cân bằng.')
      return createInventoryStaging(db, inventory).createBatch(actor, {
        warehouseId: request.warehouseId,
        fileName: `TikTok Shop ${request.shopId} reconciliation`,
        importMode: 'reconcile_stock',
        note: `Cân bằng theo số tồn TikTok Shop ${request.shopId}.`,
        rows: batchRows,
      })
    },
  }
}
