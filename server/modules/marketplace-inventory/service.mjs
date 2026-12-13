import { DomainError } from '../../database.mjs'
import { permissionsForUser } from '../../access-control.mjs'
import { productVisibility } from '../../lib/product-visibility.mjs'
import { createInventoryStaging } from '../inventory-staging/service.mjs'
import {
  bootstrapPreviewSchema,
  bootstrapStageSchema,
  parse,
  policySchema,
  reconciliationStageSchema,
} from './schema.mjs'
import { createMarketplaceInventoryRepository } from './repository.mjs'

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

export function calculatePublishableStock(internalAvailable, safetyBuffer, allocationPercent) {
  if (
    !Number.isSafeInteger(internalAvailable) ||
    !Number.isSafeInteger(safetyBuffer) ||
    safetyBuffer < 0
  )
    throw new TypeError('Invalid stock policy value')
  if (!Number.isSafeInteger(allocationPercent))
    throw new TypeError('Invalid stock allocation percentage')
  if (allocationPercent < 1 || allocationPercent > 100)
    throw new TypeError('allocationPercent must be between 1 and 100')
  const difference = BigInt(internalAvailable) - BigInt(safetyBuffer)
  const adjusted = difference > 0n ? difference : 0n
  const result = (adjusted * BigInt(allocationPercent)) / 100n
  if (result > BigInt(Number.MAX_SAFE_INTEGER))
    throw new RangeError('Publishable stock exceeds safe range')
  return Number(result)
}

export function classifyStockDrift(remoteQuantity, publishableStock, syncMode) {
  if (
    !Number.isSafeInteger(remoteQuantity) ||
    remoteQuantity < 0 ||
    !Number.isSafeInteger(publishableStock) ||
    publishableStock < 0 ||
    !['mirror', 'warehouse_master'].includes(syncMode)
  )
    throw new TypeError('Invalid marketplace stock drift input')
  if (syncMode === 'mirror' || remoteQuantity === publishableStock) return 'IN_SYNC'
  return remoteQuantity > publishableStock ? 'OVERSOLD_RISK' : 'UNDER_PUBLISHED'
}

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export function createMarketplaceInventory(db, inventory) {
  const authorize = (actor) => {
    const user = db
      .prepare('SELECT role FROM users WHERE tenant_id=? AND id=? AND active=1')
      .get(actor.tenantId, actor.userId)
    if (!user || user.role !== actor.role)
      fail(403, 'FORBIDDEN', 'Phiên người dùng không còn hợp lệ.')
    const tenant = db.prepare('SELECT config_json FROM tenants WHERE id=?').get(actor.tenantId)
    if (!tenant) fail(403, 'FORBIDDEN', 'Không tìm thấy doanh nghiệp trong phiên hiện tại.')
    if (
      JSON.parse(tenant.config_json).inventoryEnabled === false &&
      !['owner', 'admin'].includes(actor.role)
    )
      fail(403, 'MODULE_DISABLED', 'Phân hệ kho đang tắt trong cấu hình doanh nghiệp.')
    return permissionsForUser(db, actor.tenantId, actor.userId, actor.role)
  }
  const repositoryFor = (actor) => createMarketplaceInventoryRepository(db, actor.tenantId)
  const requireShop = (repository, shopId) => {
    if (!repository.shops().some((shop) => shop.shopId === shopId))
      fail(404, 'SHOP_NOT_FOUND', 'Không tìm thấy Shop TikTok trong doanh nghiệp.')
  }
  const preview = (actor, input) => {
    const options = parse(bootstrapPreviewSchema, input)
    authorize(actor)
    if (!['owner', 'admin'].includes(actor.role))
      fail(403, 'FORBIDDEN', 'Chỉ chủ doanh nghiệp hoặc quản trị viên được xem dữ liệu dựng kho.')
    const repository = repositoryFor(actor)
    if (options.primaryShopId) requireShop(repository, options.primaryShopId)
    const rows = repository.bootstrapVariants()
    return {
      mergeRule: options.mergeRule,
      primaryShopId: options.primaryShopId ?? null,
      shops: repository.shops(),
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
    bootstrapStage(actor, input) {
      const request = parse(bootstrapStageSchema, input)
      if (!['owner', 'admin'].includes(actor.role))
        fail(403, 'FORBIDDEN', 'Chỉ chủ doanh nghiệp hoặc quản trị viên được dựng kho từ sàn.')
      authorize(actor)
      const repository = repositoryFor(actor)
      if (!repository.warehouse(request.warehouseId))
        fail(422, 'WAREHOUSE_INVALID', 'Kho không tồn tại hoặc đã ngừng hoạt động.')
      const groups = preview(actor, {
        mergeRule: request.mergeRule,
        ...(request.primaryShopId ? { primaryShopId: request.primaryShopId } : {}),
      }).products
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
    reconciliation(actor, warehouseId) {
      authorize(actor)
      const repository = repositoryFor(actor)
      if (warehouseId && !repository.warehouse(warehouseId))
        fail(422, 'WAREHOUSE_INVALID', 'Kho không tồn tại hoặc đã ngừng hoạt động.')
      const policies = new Map(repository.policies().map((policy) => [policy.shopId, policy]))
      const visibility = productVisibility(db, actor).visible
      const rows = repository.mappedVariants().filter((row) => visibility(row))
      const availableCache = new Map()
      return {
        shops: repository.shops(),
        variants: rows.map((row) => {
          const policy = policies.get(row.shopId) ?? {
            syncMode: 'warehouse_master',
            defaultWarehouseId: null,
            safetyBuffer: 0,
            allocationPercent: 100,
          }
          const selectedWarehouse = policy.defaultWarehouseId ?? warehouseId
          const cacheKey = selectedWarehouse ?? ''
          if (!availableCache.has(cacheKey)) {
            availableCache.set(
              cacheKey,
              new Map(
                repository
                  .availableByWarehouse(selectedWarehouse)
                  .map((item) => [item.skuId, item.available]),
              ),
            )
          }
          const available = availableCache.get(cacheKey).get(row.skuId) ?? 0
          const publishableStock =
            policy.syncMode === 'mirror'
              ? (row.remoteQuantity ?? 0)
              : calculatePublishableStock(available, policy.safetyBuffer, policy.allocationPercent)
          return {
            shopId: row.shopId,
            productId: row.productId,
            externalSkuId: row.externalSkuId,
            sellerSku: row.sellerSku,
            skuId: row.skuId,
            sku: row.sku,
            name: row.name,
            warehouseId: selectedWarehouse,
            internalAvailable: available,
            remoteQuantity: row.remoteQuantity,
            remotePriceVnd: row.remotePriceVnd,
            safetyBuffer: policy.safetyBuffer,
            allocationPercent: policy.allocationPercent,
            syncMode: policy.syncMode,
            publishableStock,
            driftStatus:
              row.remoteQuantity === null
                ? 'NOT_SYNCED'
                : classifyStockDrift(row.remoteQuantity, publishableStock, policy.syncMode),
            syncedAt: row.syncedAt,
          }
        }),
        policies: repository.policies(),
      }
    },
    updatePolicy(actor, rawShopId, input) {
      const policy = parse(policySchema, input)
      if (!['owner', 'admin'].includes(actor.role))
        fail(403, 'FORBIDDEN', 'Chỉ chủ doanh nghiệp hoặc quản trị viên được sửa chính sách.')
      authorize(actor)
      const repository = repositoryFor(actor)
      requireShop(repository, rawShopId)
      if (policy.defaultWarehouseId && !repository.warehouse(policy.defaultWarehouseId))
        fail(422, 'WAREHOUSE_INVALID', 'Kho mặc định không tồn tại hoặc đã ngừng hoạt động.')
      repository.insertPolicy({
        ...policy,
        shopId: rawShopId,
        updatedAt: repository.timestamp(),
      })
      return { shopId: rawShopId, ...policy }
    },
    stageReconciliation(actor, input) {
      const request = parse(reconciliationStageSchema, input)
      const permissions = authorize(actor)
      if (
        !['owner', 'admin'].includes(actor.role) &&
        !permissions.includes('document.create') &&
        !permissions.includes('sku.import')
      )
        fail(403, 'FORBIDDEN', 'Cần quyền nhập SKU và tạo chứng từ để lập lô cân bằng.')
      const repository = repositoryFor(actor)
      requireShop(repository, request.shopId)
      if (!repository.warehouse(request.warehouseId))
        fail(422, 'WAREHOUSE_INVALID', 'Kho không tồn tại hoặc đã ngừng hoạt động.')
      const visibility = productVisibility(db, actor).visible
      const rows = repository
        .mappedVariants()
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
