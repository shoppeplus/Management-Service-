import { publicPresentation } from '../../product-presentation.mjs'
import { productShopLinksAsync } from '../../lib/product-shop-links.mjs'
import { updateCategoryReferencesAsync } from './category-references.mjs'
import { randomUUID } from 'node:crypto'
import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { hasAdminCapabilityAsync, permissionsForUserAsync } from '../../access-control.mjs'
import { getCategoryScopeAsync } from '../../lib/business-data-scope-async.mjs'
import { categoryAliases, matchesProductScope } from '../../lib/category-scope.mjs'
import { canViewInventoryCost, productVisibilityAsync } from '../../lib/product-visibility.mjs'
import { createAsyncCatalogRepository } from './repository.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}
const forbidden = () =>
  fail(403, 'FORBIDDEN', 'Tài khoản chưa được cấp quyền thực hiện thao tác này.')
const notFound = () => fail(404, 'NOT_FOUND', 'Không tìm thấy bản ghi trong phạm vi được phép.')
const emptyStock = { onHand: 0, reserved: 0, quarantinedOrDamaged: 0, available: 0 }

export async function ensureProductCatalogSeededAsync(asyncDb, tenantId) {
  await createAsyncCatalogRepository(asyncDb, tenantId).ensureSeeded()
}

export async function replaceBundleComponentsAsync(asyncDb, actor, id, components) {
  const perms = await permissionsForUserAsync(asyncDb, actor.tenantId, actor.userId, actor.role)
  if (!perms.includes('sku.update')) forbidden()
  const repo = createAsyncCatalogRepository(asyncDb, actor.tenantId)
  const [{ visible }, allSkus, existingComponents] = await Promise.all([
    productVisibilityAsync(asyncDb, actor),
    repo.skus(),
    repo.components(),
  ])
  const skus = new Map(allSkus.filter(visible).map((row) => [row.id, row]))
  const bundle = skus.get(id) ?? notFound()
  if (existingComponents.some((row) => row.bundleSkuId === id && !skus.has(row.componentSkuId)))
    forbidden()
  if (bundle.fulfillmentMode !== 'bundle') fail(422, 'NOT_BUNDLE', 'SKU phải có loại Combo.')
  for (const { componentSkuId } of components) {
    const sku = skus.get(componentSkuId) ?? notFound()
    if (sku.fulfillmentMode === 'bundle')
      fail(422, 'NESTED_BUNDLE', 'Combo không thể chứa một Combo khác.')
  }
  await repo.replaceComponents(id, components)
  return { id, components }
}

export function createProductCatalog(db) {
  const asyncDb = createAsyncDatabase(db)
  return {
    async categories(actor) {
      return asyncDb.tenantWriter(actor.tenantId).transaction(async (tx) => {
        const rows = await createAsyncCatalogRepository(tx, actor.tenantId).categories()
        const scope = await getCategoryScopeAsync(tx, actor)
        const permitted = (node) =>
          scope.isTenantWide ||
          categoryAliases(node).some((alias) => scope.productCategories.has(alias))
        const listed = rows.filter((node) => scope.isTenantWide || node.active)
        return listed
          .filter((node) => !node.parentId)
          .flatMap((node) => {
            const children = listed.filter((row) => row.parentId === node.id && permitted(row))
            return permitted(node) || children.length ? [{ ...node, children }] : []
          })
      })
    },
    async saveCategory(actor, id, input) {
      if (!(await hasAdminCapabilityAsync(asyncDb, actor, 'catalog.manage'))) forbidden()
      return asyncDb.tenantWriter(actor.tenantId).transaction(async (tx) => {
        const repo = createAsyncCatalogRepository(tx, actor.tenantId)
        const rows = await repo.categories()
        const current = id
          ? (rows.find((row) => row.id === id) ?? notFound())
          : {
              id: randomUUID(),
              englishName: '',
              parentId: null,
              sortOrder: 0,
              active: true,
            }
        const next = { ...current, ...input }
        if (next.parentId) {
          const parent = rows.find((row) => row.id === next.parentId)
          if (!parent) notFound()
          if (next.active && !parent.active)
            fail(409, 'CATEGORY_INACTIVE', 'Danh mục cha đã ngừng hoạt động.')
          if (
            parent.parentId ||
            parent.id === next.id ||
            rows.some((row) => row.parentId === next.id)
          )
            fail(422, 'CATEGORY_DEPTH', 'Cây danh mục chỉ cho phép hai tầng.')
        }
        const aliases = new Set(categoryAliases(next))
        if (
          rows.some(
            (row) => row.id !== id && categoryAliases(row).some((alias) => aliases.has(alias)),
          )
        )
          fail(409, 'DUPLICATE_CATEGORY', 'Mã hoặc tên danh mục đã được sử dụng.')
        if (!next.active) {
          const branch = [current, ...rows.filter((row) => row.parentId === next.id)]
          const names = new Set([...aliases, ...branch.flatMap(categoryAliases)])
          if ((await repo.activeSkuCategories()).some((sku) => matchesProductScope(sku, names)))
            fail(409, 'CATEGORY_IN_USE', 'Danh mục còn SKU đang hoạt động.')
        }
        if (id) {
          await updateCategoryReferencesAsync(tx, actor.tenantId, current, next, rows)
          await repo.updateCategory(next)
        } else await repo.insertCategory(next)
        return next
      })
    },
    async products(actor) {
      return asyncDb.tenantWriter(actor.tenantId).transaction(async (tx) => {
        const repo = createAsyncCatalogRepository(tx, actor.tenantId)
        await repo.ensureSeeded()
        const shops = await productShopLinksAsync(tx, actor.tenantId)
        const [{ visible, visibleShop }, perms, skus, balances, componentsList] = await Promise.all(
          [
            productVisibilityAsync(tx, actor, shops),
            permissionsForUserAsync(tx, actor.tenantId, actor.userId, actor.role),
            repo.skus(),
            repo.balances(),
            repo.components(),
          ],
        )
        const showCost = canViewInventoryCost(actor.role, perms)
        const visibleIds = new Set(skus.filter(visible).map((sku) => sku.id))
        const activeIds = new Set(skus.filter((sku) => sku.active).map((sku) => sku.id))
        const stock = new Map(balances.map(({ skuId, ...values }) => [skuId, values]))
        const recipes = new Map()
        for (const { bundleSkuId, componentSkuId, quantity } of componentsList) {
          if (!recipes.has(bundleSkuId)) recipes.set(bundleSkuId, [])
          recipes.get(bundleSkuId).push({ componentSkuId, quantity })
        }
        return skus
          .filter((sku) => visibleIds.has(sku.id))
          .map(({ cost, priceKnown, metadata, ...sku }) => {
            const components = recipes.get(sku.id) ?? []
            const skuBalances = stock.get(sku.id) ?? emptyStock
            const available =
              sku.fulfillmentMode !== 'bundle'
                ? skuBalances.available
                : components.reduce(
                    (minimum, { componentSkuId, quantity }) => {
                      const units = activeIds.has(componentSkuId)
                        ? (stock.get(componentSkuId)?.available ?? 0)
                        : 0
                      return Math.min(minimum, Number(BigInt(units) / BigInt(quantity)))
                    },
                    components.length ? Number.MAX_SAFE_INTEGER : 0,
                  )
            return {
              ...sku,
              ...publicPresentation(JSON.parse(metadata)),
              active: Boolean(sku.active),
              price: priceKnown ? sku.price : null,
              ...(showCost ? { cost } : {}),
              ...skuBalances,
              available,
              components: components.filter((row) => visibleIds.has(row.componentSkuId)),
              tiktokShops: [...(shops.get(sku.id) ?? [])].filter(visibleShop),
            }
          })
      })
    },
    async setBundle(actor, id, components) {
      return asyncDb
        .tenantWriter(actor.tenantId)
        .transaction((tx) => replaceBundleComponentsAsync(tx, actor, id, components))
    },
  }
}
