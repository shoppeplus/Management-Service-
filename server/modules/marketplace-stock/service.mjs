import { DomainError } from '../../database.mjs'
import { hasPermissionAsync, permissionsForUserAsync } from '../../access-control.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { productVisibilityAsync } from '../../lib/product-visibility.mjs'
import { createMarketplaceInventoryRepository } from './repository.mjs'
export { createMarketplaceInventoryRepository }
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

export function createMarketplaceStock(db) {
  const asyncDb = createAsyncDatabase(db)
  const authorize = async (actor) => {
    const user = await asyncDb
      .prepare(
        'SELECT u.role,t.config_json FROM users u JOIN tenants t ON t.id=u.tenant_id WHERE u.tenant_id=? AND u.id=? AND u.active=1',
      )
      .get(actor.tenantId, actor.userId)
    if (!user || user.role !== actor.role)
      fail(403, 'FORBIDDEN', 'Phiên người dùng không còn hợp lệ.')
    if (
      JSON.parse(user.config_json).inventoryEnabled === false &&
      !(await hasPermissionAsync(
        asyncDb,
        actor.tenantId,
        actor.userId,
        actor.role,
        'settings.manage',
      ))
    )
      fail(403, 'MODULE_DISABLED', 'Phân hệ kho đang tắt trong cấu hình doanh nghiệp.')
    return permissionsForUserAsync(asyncDb, actor.tenantId, actor.userId, actor.role)
  }
  const repositoryFor = (actor) => createMarketplaceInventoryRepository(asyncDb, actor.tenantId)
  return {
    authorize,
    repositoryFor,
    async reconciliation(actor, warehouseId) {
      await authorize(actor)
      const repository = repositoryFor(actor)
      if (warehouseId && !(await repository.warehouse(warehouseId)))
        fail(422, 'WAREHOUSE_INVALID', 'Kho không tồn tại hoặc đã ngừng hoạt động.')
      const policyList = await repository.policies()
      const policies = new Map(policyList.map((policy) => [policy.shopId, policy]))
      const visibility = (await productVisibilityAsync(asyncDb, actor)).visible
      const rows = (await repository.mappedVariants()).filter((row) => visibility(row))
      const availableCache = new Map()
      const variants = []
      for (const row of rows) {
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
              (await repository.availableByWarehouse(selectedWarehouse)).map((item) => [
                item.skuId,
                item.available,
              ]),
            ),
          )
        }
        const available = availableCache.get(cacheKey).get(row.skuId) ?? 0
        const publishableStock =
          policy.syncMode === 'mirror'
            ? (row.remoteQuantity ?? 0)
            : calculatePublishableStock(available, policy.safetyBuffer, policy.allocationPercent)
        variants.push({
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
        })
      }
      return {
        shops: await repository.shops(),
        variants,
        policies: policyList,
      }
    },
  }
}
