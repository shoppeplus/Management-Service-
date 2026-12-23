import { expect, it } from 'vitest'
import { stockLevel, groupVariants, filterProducts } from './domain'
import { DEMO_ACCESS } from '../../lib/access'
import { createDemoCatalog } from '../../services/demoCatalogStore'

it('restores Demo catalog edits after a reload and does not apply a failed save', () => {
  let saved: string | null = null
  const storage = {
    getItem: () => saved,
    setItem: (_key: string, value: string) => {
      saved = value
    },
  }
  const store = createDemoCatalog(storage)
  const original = store.read(DEMO_ACCESS).products[0]
  const updated = { ...original, imageUrl: '/products/mug.svg' }
  store.saveProduct(original.id, updated)
  const fresh = createDemoCatalog(storage)
  expect(fresh.read(DEMO_ACCESS).products[0]).toEqual(updated)
  storage.setItem = () => {
    throw new Error('quota')
  }
  expect(() => fresh.saveProduct(original.id, original)).toThrow()
  expect(fresh.read(DEMO_ACCESS).products[0]).toEqual(updated)
})

it('counts zero as empty and includes the reorder threshold in low stock', () => {
  expect(stockLevel({ available: 0, reorderPoint: 0 })).toBe('out')
  expect(stockLevel({ available: 4, reorderPoint: 4 })).toBe('low')
  expect(stockLevel({ available: 5, reorderPoint: 4 })).toBe('ready')
})
it('separates standalone SKUs even if their id matches a variant group', () => {
  const product = createDemoCatalog().read(DEMO_ACCESS).products[0]
  const a = { ...product, productId: 'CAM-01' }
  const b = { ...a, id: 'variant-2', sku: 'sku-2' }
  const c = { ...product, id: 'CAM-01', productId: null }
  expect(groupVariants([a, c, b]).map((group) => group.variants)).toEqual([[a, b], [c]])
  expect(filterProducts([a, b], [], '', 'cam-01')).toEqual([a, b])
})
