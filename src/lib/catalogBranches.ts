import type { Category, CategoryBranch, CatalogProduct } from '../types/productCatalog'
import type { ProductCategoryNode, CatalogProductItem } from './productCategoryTree'

export function foldCatalogText(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}
export const matchesLabel = (category: Category, value: string) =>
  Boolean(value.trim()) &&
  [category.id, category.name, category.code, category.englishName].some(
    (label) => foldCatalogText(label) === foldCatalogText(value),
  )
export function categoryOf(
  categories: CategoryBranch[],
  product: Pick<CatalogProduct, 'category' | 'subCategory'>,
) {
  for (const parent of categories) {
    const child = parent.children.find(
      (item) => matchesLabel(item, product.subCategory) || matchesLabel(item, product.category),
    )
    if (child || matchesLabel(parent, product.category)) return { parent, child }
  }
}
export function buildCatalogTree(
  categories: CategoryBranch[],
  products: CatalogProduct[],
): ProductCategoryNode[] {
  const items = new Map<string, CatalogProductItem[]>()
  for (const product of products.filter((row) => row.active)) {
    const branch = categoryOf(categories, product)
    if (!branch || !branch.parent.active || branch.child?.active === false) continue
    const item = {
      id: product.id,
      sku: product.sku,
      name: product.name,
      priceVnd: product.price ?? 0,
      priceKnown: product.price !== null,
      stock: product.available,
      categoryName: branch.parent.name,
      subCategoryName: branch.child?.name ?? '',
    }
    for (const node of [branch.parent, branch.child])
      if (node) {
        if (!items.has(node.id)) items.set(node.id, [])
        items.get(node.id)?.push(item)
      }
  }
  return categories
    .filter((node) => node.active)
    .map((node) => ({
      ...node,
      englishName: node.englishName || node.name,
      products: items.get(node.id) ?? [],
      children: node.children
        .filter((child) => child.active)
        .map((child) => ({
          ...child,
          englishName: child.englishName || child.name,
          parentName: node.name,
          products: items.get(child.id) ?? [],
        })),
    }))
}
