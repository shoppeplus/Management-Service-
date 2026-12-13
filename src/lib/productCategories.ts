import type { Conversation } from '../types/inbox'
import {
  PRODUCT_CATEGORY_TREE,
  type ProductCategoryNode,
  type ProductSubCategory,
  type CatalogProductItem,
} from './productCategoryTree'
export * from './productCategoryTree'
export * from './demoProductCatalog'
interface CategoryProductSource {
  id: string
  sku: string
  name: string
  price: number
  stock: number
  category?: string
}

interface LiveCategoryGroup {
  id: string
  name: string
  englishName: string
  code: string
  products: CatalogProductItem[]
  children: Map<string, { definition: ProductSubCategory; products: CatalogProductItem[] }>
}

function normalizeCategoryName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .trim()
    .toLowerCase()
}

export function productCategoryTreeFromProducts(
  products: readonly CategoryProductSource[],
): ProductCategoryNode[] {
  const categories = new Map<string, LiveCategoryGroup>()
  for (const product of products) {
    const rawCategory = product.category?.trim()
    if (!rawCategory) continue
    const normalized = normalizeCategoryName(rawCategory)
    const knownParent = PRODUCT_CATEGORY_TREE.find(
      (node) =>
        normalizeCategoryName(node.name) === normalized ||
        normalizeCategoryName(node.englishName) === normalized,
    )
    const knownChild = PRODUCT_CATEGORY_TREE.flatMap((parent) =>
      parent.children.map((child) => ({ parent, child })),
    ).find(
      ({ child }) =>
        normalizeCategoryName(child.name) === normalized ||
        normalizeCategoryName(child.englishName) === normalized,
    )
    const parent = knownParent ?? knownChild?.parent
    const name = parent?.name ?? rawCategory
    const key = normalizeCategoryName(name)
    const category: LiveCategoryGroup = categories.get(key) ?? {
      id: parent?.id ?? `live-${key}`,
      name,
      englishName: parent?.englishName ?? rawCategory,
      code: parent?.code ?? `LIVE_${key.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`,
      products: [],
      children: new Map(),
    }
    const categoryProduct: CatalogProductItem = {
      id: product.id,
      sku: product.sku,
      name: product.name,
      priceVnd: product.price,
      stock: product.stock,
      categoryName: name,
      subCategoryName: knownChild?.child.name ?? '',
    }
    category.products.push(categoryProduct)
    if (knownChild) {
      const childKey = normalizeCategoryName(knownChild.child.name)
      const child = category.children.get(childKey) ?? {
        definition: knownChild.child,
        products: [],
      }
      child.products.push(categoryProduct)
      category.children.set(childKey, child)
    }
    categories.set(key, category)
  }

  return [...categories.entries()]
    .sort(([, left], [, right]) => left.name.localeCompare(right.name))
    .map(([, category]) => ({
      id: category.id,
      name: category.name,
      englishName: category.englishName,
      code: category.code,
      children: [...category.children.entries()]
        .sort(([, left], [, right]) => left.definition.name.localeCompare(right.definition.name))
        .map(([, child]) => ({
          ...child.definition,
          parentName: category.name,
          products: child.products,
        })),
      products: category.products,
    }))
}

export function formatVndInteger(amount: number): string {
  const safe = Number.isSafeInteger(amount) ? amount : Math.round(Number(amount) || 0)
  return `${safe.toLocaleString('vi-VN')} ₫`
}

const conversationText = (conversation: Conversation) =>
  [
    conversation.subject,
    ...conversation.tags,
    ...conversation.messages.map((message) => message.text),
  ].join(' ')

function categoryPath(tree: ProductCategoryNode[], value: string) {
  const normalized = normalizeCategoryName(value)
  for (const category of tree) {
    if (
      [category.name, category.englishName, category.id, category.code].some(
        (name) => normalizeCategoryName(name) === normalized,
      )
    ) {
      return { parentId: category.id, childId: null as string | null }
    }
    const child = category.children.find((item) =>
      [item.name, item.englishName, item.id, item.code ?? item.id].some(
        (name) => normalizeCategoryName(name) === normalized,
      ),
    )
    if (child) return { parentId: category.id, childId: child.id }
  }
  return null
}

function categoryLabelsMatch(tree: ProductCategoryNode[], left: string, right: string) {
  if (normalizeCategoryName(left) === normalizeCategoryName(right)) return true
  const leftPath = categoryPath(tree, left)
  const rightPath = categoryPath(tree, right)
  return Boolean(
    leftPath &&
    rightPath &&
    leftPath.parentId === rightPath.parentId &&
    (!leftPath.childId || !rightPath.childId || leftPath.childId === rightPath.childId),
  )
}

function mentionedProducts(conversation: Conversation, tree: ProductCategoryNode[]) {
  const text = normalizeCategoryName(conversationText(conversation))
  return tree.flatMap((category) =>
    category.products.filter((product) => {
      const name = normalizeCategoryName(product.name)
      const sku = normalizeCategoryName(product.sku)
      return (name.length >= 4 && text.includes(name)) || (sku.length >= 3 && text.includes(sku))
    }),
  )
}

export function inferConversationCategory(
  conversation: Conversation,
  categoryTree: ProductCategoryNode[] = PRODUCT_CATEGORY_TREE,
): string {
  if (conversation.category && conversation.category.trim().length > 0) {
    return conversation.category.trim()
  }
  const labels = categoryTree.flatMap((category) => [
    category.name,
    category.englishName,
    ...category.children.flatMap((child) => [child.name, child.englishName]),
  ])
  const taggedCategory = conversation.tags.find((tag) =>
    labels.some((label) => normalizeCategoryName(label) === normalizeCategoryName(tag)),
  )
  if (taggedCategory) return taggedCategory
  const matchedProduct = mentionedProducts(conversation, categoryTree)[0]
  if (matchedProduct) return matchedProduct.categoryName
  const text = conversationText(conversation).toLowerCase()

  if (/serum|kem|son|mỹ phẩm|skincare|da|nến thơm|tinh dầu/.test(text)) return 'Mỹ phẩm'
  if (/áo|quần|size|thời trang|jogger|linen|lụa/.test(text)) return 'Thời trang'
  if (/camera|khóa|điện tử|bảo hành|kỹ thuật|cảm biến/.test(text)) return 'Điện tử'
  if (/túi|đồng hồ|kính|phụ kiện|ví/.test(text)) return 'Phụ kiện'
  if (/cốc|gốm|bình|đèn|gia dụng|khay|bàn/.test(text)) return 'Đồ gia dụng'

  const deterministicMap: Record<string, string> = {
    shopee: 'Đồ gia dụng',
    tiktok: 'Mỹ phẩm',
    lazada: 'Điện tử',
    zalo: 'Điện tử',
    messenger: 'Thời trang',
    instagram: 'Phụ kiện',
  }
  return deterministicMap[conversation.channel] ?? 'Đồ gia dụng'
}

export function matchesCategoryFilter(
  conversation: Conversation,
  categoryFilter: string,
  categoryTree: ProductCategoryNode[] = PRODUCT_CATEGORY_TREE,
): boolean {
  if (!categoryFilter || categoryFilter === 'all') return true
  const directCategory = [conversation.category, ...conversation.tags].find(
    (category) => category && categoryLabelsMatch(categoryTree, category, categoryFilter),
  )
  if (directCategory) return true
  const normalizedFilter = normalizeCategoryName(categoryFilter)
  const normalizedText = normalizeCategoryName(conversationText(conversation))
  if (normalizedFilter.length >= 4 && normalizedText.includes(normalizedFilter)) return true

  const products = mentionedProducts(conversation, categoryTree)
  if (products.length > 0) {
    return products.some(
      (product) =>
        categoryLabelsMatch(categoryTree, product.categoryName, categoryFilter) ||
        categoryLabelsMatch(categoryTree, product.subCategoryName, categoryFilter),
    )
  }

  const inferredCategory = inferConversationCategory(conversation, categoryTree)
  if (categoryLabelsMatch(categoryTree, inferredCategory, categoryFilter)) return true
  const parent = categoryPath(categoryTree, inferredCategory)
  return Boolean(
    parent &&
    !parent.childId &&
    categoryTree
      .find((category) => category.id === parent.parentId)
      ?.children.some((child) =>
        [child.name, child.englishName].some((name) =>
          categoryLabelsMatch(categoryTree, name, categoryFilter),
        ),
      ),
  )
}

export function filterCategoryTree(
  tree: ProductCategoryNode[],
  search: string,
  allowedCategories?: string[] | null,
): ProductCategoryNode[] {
  const allowedSet =
    Array.isArray(allowedCategories) && allowedCategories.length > 0
      ? new Set(allowedCategories.map(normalizeCategoryName))
      : null

  const scoped = allowedSet
    ? tree.filter(
        (node) =>
          allowedSet.has(normalizeCategoryName(node.name)) ||
          allowedSet.has(normalizeCategoryName(node.englishName)) ||
          node.children.some(
            (child) =>
              allowedSet.has(normalizeCategoryName(child.name)) ||
              allowedSet.has(normalizeCategoryName(child.englishName)),
          ),
      )
    : tree

  const query = normalizeCategoryName(search)
  if (!query) return scoped

  return scoped.reduce<ProductCategoryNode[]>((acc, node) => {
    const nodeMatch =
      normalizeCategoryName(node.name).includes(query) ||
      normalizeCategoryName(node.englishName).includes(query)
    const matchingChildren = node.children.filter(
      (child) =>
        normalizeCategoryName(child.name).includes(query) ||
        normalizeCategoryName(child.englishName).includes(query),
    )
    const matchingProducts = node.products.filter(
      (prod) =>
        normalizeCategoryName(prod.name).includes(query) ||
        normalizeCategoryName(prod.sku).includes(query),
    )

    if (nodeMatch) {
      acc.push(node)
    } else if (matchingChildren.length > 0 || matchingProducts.length > 0) {
      acc.push({
        ...node,
        children: matchingChildren.length > 0 ? matchingChildren : node.children,
        products: matchingProducts.length > 0 ? matchingProducts : node.products,
      })
    }
    return acc
  }, [])
}
