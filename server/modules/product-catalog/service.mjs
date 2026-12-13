import { publicPresentation } from '../../product-presentation.mjs'
import { productShopLinks } from '../../lib/product-shop-links.mjs'
import { updateCategoryReferences } from './category-references.mjs'
import { randomUUID } from 'node:crypto'
import { transaction, DomainError } from '../../database.mjs'
import { permissionsForUser } from '../../access-control.mjs'
import { createBusinessDataScope } from '../../lib/business-data-scope.mjs'
import { categoryAliases, matchesProductScope } from '../../lib/category-scope.mjs'
import { canViewInventoryCost, productVisibility } from '../../lib/product-visibility.mjs'
import { createCatalogRepository } from './repository.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}
const forbidden = () =>
  fail(403, 'FORBIDDEN', 'Tài khoản chưa được cấp quyền thực hiện thao tác này.')
const notFound = () => fail(404, 'NOT_FOUND', 'Không tìm thấy bản ghi trong phạm vi được phép.')
const emptyStock = { onHand: 0, reserved: 0, quarantinedOrDamaged: 0, available: 0 }

export function ensureProductCatalogSeeded(db, tenantId) {
  createCatalogRepository(db, tenantId).ensureSeeded()
}

export function replaceBundleComponents(db, actor, id, components) {
  if (!permissionsForUser(db, actor.tenantId, actor.userId, actor.role).includes('sku.update'))
    forbidden()
  const repo = createCatalogRepository(db, actor.tenantId)
  const { visible } = productVisibility(db, actor)
  const skus = new Map(
    repo
      .skus()
      .filter(visible)
      .map((row) => [row.id, row]),
  )
  const bundle = skus.get(id) ?? notFound()
  if (repo.components().some((row) => row.bundleSkuId === id && !skus.has(row.componentSkuId)))
    forbidden()
  if (bundle.fulfillmentMode !== 'bundle') fail(422, 'NOT_BUNDLE', 'SKU phải có loại Combo.')
  for (const { componentSkuId } of components) {
    const sku = skus.get(componentSkuId) ?? notFound()
    if (sku.fulfillmentMode === 'bundle')
      fail(422, 'NESTED_BUNDLE', 'Combo không thể chứa một Combo khác.')
  }
  repo.replaceComponents(id, components)
  return { id, components }
}

export function createProductCatalog(db) {
  const permissions = (actor) => permissionsForUser(db, actor.tenantId, actor.userId, actor.role)
  const repository = (actor) => createCatalogRepository(db, actor.tenantId)
  return {
    categories(actor) {
      return transaction(db, () => {
        const rows = repository(actor).categories()
        const scope = createBusinessDataScope(db).getCategoryScope(actor)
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
    saveCategory(actor, id, input) {
      if (!['owner', 'admin'].includes(actor.role)) forbidden()
      return transaction(db, () => {
        const repo = repository(actor)
        const rows = repo.categories()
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
          if (repo.activeSkuCategories().some((sku) => matchesProductScope(sku, names)))
            fail(409, 'CATEGORY_IN_USE', 'Danh mục còn SKU đang hoạt động.')
        }
        if (id) {
          updateCategoryReferences(db, actor.tenantId, current, next, rows)
          repo.updateCategory(next)
        } else repo.insertCategory(next)
        return next
      })
    },
    products(actor) {
      return transaction(db, () => {
        const repo = repository(actor)
        repo.ensureSeeded()
        const shops = productShopLinks(db, actor.tenantId)
        const { visible, visibleShop } = productVisibility(db, actor, shops)
        const showCost = canViewInventoryCost(actor.role, permissions(actor))
        const skus = repo.skus()
        const visibleIds = new Set(skus.filter(visible).map((sku) => sku.id))
        const activeIds = new Set(skus.filter((sku) => sku.active).map((sku) => sku.id))
        const stock = new Map(repo.balances().map(({ skuId, ...values }) => [skuId, values]))
        const recipes = new Map()
        for (const { bundleSkuId, componentSkuId, quantity } of repo.components()) {
          if (!recipes.has(bundleSkuId)) recipes.set(bundleSkuId, [])
          recipes.get(bundleSkuId).push({ componentSkuId, quantity })
        }
        return skus
          .filter((sku) => visibleIds.has(sku.id))
          .map(({ cost, priceKnown, metadata, ...sku }) => {
            const components = recipes.get(sku.id) ?? []
            const balances = stock.get(sku.id) ?? emptyStock
            const available =
              sku.fulfillmentMode !== 'bundle'
                ? balances.available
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
              ...balances,
              available,
              components: components.filter((row) => visibleIds.has(row.componentSkuId)),
              tiktokShops: [...(shops.get(sku.id) ?? [])].filter(visibleShop),
            }
          })
      })
    },
    setBundle(actor, id, components) {
      return transaction(db, () => replaceBundleComponents(db, actor, id, components))
    },
  }
}
