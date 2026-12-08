// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { isProductCategoryInScope } from '../../lib/category-scope.mjs'

describe('product category scope hierarchy', () => {
  it('includes known child categories for Vietnamese or English parent assignments', () => {
    expect(isProductCategoryInScope('Camera & An ninh', new Set(['dien tu']))).toBe(true)
    expect(isProductCategoryInScope('Cameras & Security', new Set(['electronics']))).toBe(true)
    expect(isProductCategoryInScope('Skincare', new Set(['cosmetics & beauty']))).toBe(true)
  })

  it('does not include unrelated or uncategorized products', () => {
    expect(isProductCategoryInScope('Bình nhiệt & Gốm sứ', new Set(['electronics']))).toBe(false)
    expect(isProductCategoryInScope('', new Set(['dien tu']))).toBe(false)
  })
})
