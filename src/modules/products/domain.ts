import type { CatalogProduct, CategoryBranch } from './types'
import { categoryOf, foldCatalogText } from '../../lib/catalogBranches'
import { formatVndInteger } from '../../lib/productCategories'

export function filterProducts(
  products: CatalogProduct[],
  categories: CategoryBranch[],
  selected: string,
  query: string,
) {
  const search = foldCatalogText(query)
  return products.filter((product) => {
    const branch = categoryOf(categories, product)
    return (
      (!selected || branch?.parent.id === selected || branch?.child?.id === selected) &&
      foldCatalogText([product.sku, product.name, product.productId].join(' ')).includes(search)
    )
  })
}
export function groupVariants(products: CatalogProduct[]) {
  const groups = new Map<string, CatalogProduct[]>()
  for (const product of products) {
    const key = product.productId ? 'group:' + product.productId : 'sku:' + product.id
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)?.push(product)
  }
  return Array.from(groups, ([key, variants]) => ({ key, variants }))
}
export function consultationText(product: CatalogProduct) {
  return [
    product.name + ' · ' + product.sku,
    product.description,
    ...(product.specifications ?? []).map((spec) => spec.label + ': ' + spec.value),
    product.warrantyMonths == null ? '' : 'Bảo hành: ' + product.warrantyMonths + ' tháng',
    product.price === null ? '' : 'Giá bán: ' + formatVndInteger(product.price),
  ]
    .filter(Boolean)
    .join('\n')
}
export const modeLabels = {
  stocked: 'Hàng kho',
  bundle: 'Combo',
  preorder: 'Pre-order',
  gift: 'Quà tặng',
}
