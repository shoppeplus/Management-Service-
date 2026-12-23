import { PRODUCT_CATEGORY_TREE } from '../lib/productCategoryTree'
import { z } from 'zod'
import { categoryList, productList } from '../types/productCatalog'
import { createDemoInventorySnapshot, listAllDemoCatalogProducts } from '../lib/demoProductCatalog'
import { categoryOf, matchesLabel, foldCatalogText } from '../lib/catalogBranches'
import type { AppAccess } from '../lib/access'
import type {
  CatalogProduct,
  Category,
  CategoryBranch,
  CategoryInput,
  ProductInput,
  OpeningStock,
} from '../types/productCatalog'

const catalogKey = 'smartsales.catalog.demo.v1'
const catalogSnapshot = categoryList.extend({
  ...productList.shape,
  homes: z.array(z.tuple([z.string(), z.string()])),
})

export function createDemoCatalog(storage?: Pick<Storage, 'getItem' | 'setItem'>) {
  const inventory = createDemoInventorySnapshot()
  let categories: CategoryBranch[] = [
    ...PRODUCT_CATEGORY_TREE.map((node, sortOrder) => ({
      id: node.id,
      name: node.name,
      code: node.code,
      englishName: node.englishName,
      active: true,
      sortOrder,
      parentId: null,
      children: node.children.map((child, index) => ({
        id: child.id,
        name: child.name,
        englishName: child.englishName,
        code: child.id.slice(4).toUpperCase(),
        parentId: node.id,
        active: true,
        sortOrder: index,
      })),
    })),
    {
      id: 'cat-food',
      name: 'Thực phẩm',
      code: 'THUC_PHAM',
      englishName: 'Food',
      sortOrder: 5,
      parentId: null,
      active: true,
      children: [],
    },
  ]
  const home = categories.find((c) => c.id === 'cat-home')!
  home.children.push({
    id: 'sub-decor',
    code: 'DECOR',
    name: 'Đèn & Decor phòng',
    englishName: 'Room decor',
    active: true,
    parentId: home.id,
    sortOrder: 2,
  })
  const images: Record<string, string> = {
    'GD-NOR-01': 'nordic',
    'GD-CUP-02': 'mug',
    'GD-CAN-03': 'candle',
    'SKU-GD-009': 'tea',
  }
  let products: CatalogProduct[] = listAllDemoCatalogProducts().map((item, i) => ({
    id: item.id,
    sku: item.sku,
    name: item.name,
    category: item.categoryName,
    subCategory: item.subCategoryName,
    unit: 'cái',
    price: item.priceVnd,
    productId: null,
    fulfillmentMode: 'stocked',
    active: true,
    onHand: item.stock,
    reserved: 2,
    quarantinedOrDamaged: 0,
    available: item.stock - 2,
    cost: Math.round(item.priceVnd * 0.65),
    description: item.name + ' · ' + item.subCategoryName,
    reorderPoint: i === 0 ? item.stock : 5,
    warrantyMonths: i === 0 ? 12 : null,
    imageUrl: images[item.sku] ? '/products/' + images[item.sku] + '.svg' : undefined,
    specifications: [],
    components: [],
    tiktokShops: [],
  }))
  const shops = [
    { shopId: 'demo-home', accountName: 'Ommi Home', categories: ['Đồ gia dụng'] },
    { shopId: 'demo-tech', accountName: 'Ommi Tech', categories: ['Điện tử'] },
  ]
  const requests: { warehouseId: string; skuId: string; quantity: number }[] = []
  let homes = new Map(products.map((row) => [row.id, inventory.warehouses[0].id]))
  const raw = storage?.getItem(catalogKey)
  if (raw != null) {
    try {
      const saved = catalogSnapshot.parse(JSON.parse(raw))
      products = saved.products
      categories = saved.categories
      homes = new Map(saved.homes)
    } catch {
      throw new Error('Dữ liệu danh mục Demo đã lưu không hợp lệ.')
    }
  }
  function commit(nextProducts: CatalogProduct[], nextCategories = categories, nextHomes = homes) {
    try {
      storage?.setItem(
        catalogKey,
        JSON.stringify({
          products: nextProducts,
          categories: nextCategories,
          homes: [...nextHomes],
        }),
      )
    } catch {
      throw new Error(
        'Không thể lưu danh mục Demo. Hãy kiểm tra dung lượng và quyền lưu của trình duyệt.',
      )
    }
    products = nextProducts
    categories = nextCategories
    homes = nextHomes
  }
  const find = (id: string) => {
    const p = products.find((p) => p.id === id)
    if (!p) throw new Error('Không tìm thấy SKU.')
    return p
  }
  function read(access: AppAccess) {
    const costAllowed =
      ['owner', 'admin', 'accountant'].includes(access.role) ||
      access.permissions.some((p) => ['config.update', 'purchaseOrder.approve'].includes(p))
    return {
      categories: structuredClone(categories),
      products: products.map(({ cost, ...p }) => ({
        ...p,
        ...(costAllowed ? { cost } : {}),
        available:
          p.fulfillmentMode === 'bundle'
            ? p.components.length
              ? Math.min(
                  ...p.components.map((c) =>
                    Math.floor(find(c.componentSkuId).available / c.quantity),
                  ),
                )
              : 0
            : p.available,
      })),
    }
  }
  function saveCategory(id: string | null, input: CategoryInput) {
    const flat: Category[] = categories.flatMap((c) => [c, ...c.children])
    const old = flat.find((c) => c.id === id)
    const parent = input.parentId ? categories.find((c) => c.id === input.parentId) : null
    if (
      input.parentId &&
      (!parent ||
        parent.id === id ||
        (input.active && !parent.active) ||
        flat.some((c) => id !== null && c.parentId === id))
    )
      throw new Error('Danh mục cha không hợp lệ.')
    const aliases = [input.name, input.code, input.englishName].filter(Boolean).map(foldCatalogText)
    if (
      flat.some(
        (c) =>
          c.id !== id &&
          [c.name, c.code, c.englishName, c.id].some((label) =>
            aliases.includes(foldCatalogText(label)),
          ),
      )
    )
      throw new Error('Tên hoặc mã danh mục đã tồn tại.')
    const updated = {
      ...input,
      id: id ?? crypto.randomUUID(),
      sortOrder: old?.sortOrder ?? flat.length,
    }
    const nextProducts = products.map((p) => {
      const branch = categoryOf(categories, p)
      if (!old || !branch || (branch.parent.id !== id && branch.child?.id !== id)) return p
      if (!input.active && p.active) throw new Error('Danh mục còn SKU đang hoạt động.')
      if (branch.child?.id === id || parent)
        return { ...p, category: parent?.name ?? input.name, subCategory: parent ? input.name : '' }
      return { ...p, category: input.name }
    })
    const nodes = flat.filter((c) => c.id !== id).concat(updated)
    const nextCategories = nodes
      .filter((c) => !c.parentId)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({ ...c, children: nodes.filter((child) => child.parentId === c.id) }))
    commit(nextProducts, nextCategories)
  }
  function saveProduct(id: string | null, input: ProductInput, opening?: OpeningStock) {
    if (products.some((p) => p.id !== id && p.sku.toUpperCase() === input.sku.toUpperCase()))
      throw new Error('Mã SKU đã tồn tại.')
    if (
      input.components?.some(
        (c) =>
          c.componentSkuId === id ||
          find(c.componentSkuId).fulfillmentMode === 'bundle' ||
          !Number.isSafeInteger(c.quantity) ||
          c.quantity < 1,
      )
    )
      throw new Error('Định mức không hợp lệ.')
    if (
      input.fulfillmentMode === 'bundle' &&
      products.some((p) => p.components.some((c) => c.componentSkuId === id))
    )
      throw new Error('SKU đang là thành phần của combo.')
    const previous = id ? find(id) : null
    const row: CatalogProduct = {
      onHand: opening?.quantity ?? 0,
      reserved: 0,
      available: opening?.quantity ?? 0,
      quarantinedOrDamaged: 0,
      cost: opening?.cost ?? 0,
      active: true,
      tiktokShops: [],
      ...previous,
      ...input,
      id: id ?? crypto.randomUUID(),
      components: input.components ?? previous?.components ?? [],
    }
    if (previous) commit(products.map((p) => (p.id === id ? row : p)))
    else
      commit(
        [...products, row],
        categories,
        new Map(homes).set(row.id, opening?.warehouseId ?? inventory.warehouses[0].id),
      )
  }
  return {
    read,
    saveCategory,
    saveProduct,
    shops,
    warehouses: inventory.warehouses.map(({ id, name }) => ({ id, name })),
    stock: (id: string) =>
      inventory.warehouses.map((w) => ({
        warehouseId: w.id,
        name: w.name,
        onHand: homes.get(id) === w.id ? find(id).onHand : 0,
        reserved: homes.get(id) === w.id ? find(id).reserved : 0,
        available: homes.get(id) === w.id ? find(id).available : 0,
      })),
    restock: (warehouseId: string, skuId: string, quantity: number) => {
      requests.push({ warehouseId, skuId, quantity })
      return 'DEMO-' + requests.length
    },
    setShop: (id: string, shopId: string, linked: boolean) => {
      const p = find(id),
        branch = categoryOf(categories, p),
        shop = shops.find((s) => s.shopId === shopId)
      if (
        !shop ||
        (linked &&
          (!p.active ||
            p.price === null ||
            !branch ||
            !shop.categories.some(
              (s) =>
                matchesLabel(branch.parent, s) || (branch.child && matchesLabel(branch.child, s)),
            )))
      )
        throw new Error('Ngành hàng không phù hợp.')
      const tiktokShops = [
        ...p.tiktokShops.filter((s) => s !== shopId),
        ...(linked ? [shopId] : []),
      ]
      commit(products.map((item) => (item.id === id ? { ...item, tiktokShops } : item)))
    },
  }
}
let store: ReturnType<typeof createDemoCatalog> | undefined
export const demoCatalog = () => (store ??= createDemoCatalog(globalThis.localStorage))
