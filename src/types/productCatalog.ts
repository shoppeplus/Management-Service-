import { z } from 'zod'

const category = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  englishName: z.string(),
  parentId: z.string().nullable(),
  sortOrder: z.int(),
  active: z.boolean(),
})
export const categoryList = z.object({
  categories: z.array(category.extend({ children: z.array(category) })),
})
export const modeSchema = z.enum(['stocked', 'bundle', 'preorder', 'gift'])
export const productSchema = z.object({
  id: z.string(),
  sku: z.string(),
  name: z.string(),
  productId: z.string().nullable(),
  category: z.string(),
  subCategory: z.string(),
  fulfillmentMode: modeSchema,
  unit: z.string(),
  active: z.boolean(),
  price: z.int().nonnegative().nullable(),
  cost: z.int().nonnegative().optional(),
  reorderPoint: z.int(),
  warrantyMonths: z.int().nullable(),
  imageUrl: z.string().optional(),
  description: z.string().optional(),
  specifications: z.array(z.object({ label: z.string(), value: z.string() })).optional(),
  onHand: z.int(),
  reserved: z.int(),
  quarantinedOrDamaged: z.int(),
  available: z.int(),
  components: z.array(z.object({ componentSkuId: z.string(), quantity: z.int().positive() })),
  tiktokShops: z.array(z.string()),
})
export const productList = z.object({ products: z.array(productSchema) })
export type Category = z.infer<typeof category>
export type CategoryBranch = z.infer<typeof categoryList>['categories'][number]
export type CatalogProduct = z.infer<typeof productSchema>
export type FulfillmentMode = CatalogProduct['fulfillmentMode']
export type BundleComponent = CatalogProduct['components'][number]
export type CategoryInput = Pick<Category, 'name' | 'code' | 'englishName' | 'active' | 'parentId'>
export type ProductInput = Pick<
  CatalogProduct,
  | 'sku'
  | 'name'
  | 'productId'
  | 'category'
  | 'subCategory'
  | 'fulfillmentMode'
  | 'unit'
  | 'price'
  | 'warrantyMonths'
  | 'reorderPoint'
  | 'description'
  | 'imageUrl'
  | 'specifications'
> & { components?: BundleComponent[] }
export interface OpeningStock {
  warehouseId: string
  quantity: number
  cost: number
}
export interface CatalogData {
  categories: CategoryBranch[]
  products: CatalogProduct[]
}
