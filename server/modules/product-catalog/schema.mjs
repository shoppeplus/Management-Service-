import { bundleComponents } from '../../lib/bundle-components.mjs'
import { z } from 'zod'
import { DomainError } from '../../database.mjs'

export const idSchema = z.string().trim().min(1).max(200)
export const categorySchema = z.strictObject({
  code: idSchema.max(64),
  name: idSchema,
  englishName: z.string().trim().max(200).optional(),
  parentId: idSchema.nullable().optional(),
  sortOrder: z.int().optional(),
  active: z.boolean().optional(),
})
export const categoryPatch = categorySchema
  .partial()
  .refine((input) => Object.keys(input).length > 0)
export const bundleSchema = z.strictObject({ components: bundleComponents })
export const shopLinkSchema = z.strictObject({ linked: z.boolean() })
export const noFilters = z.strictObject({})

export function parse(schema, data) {
  const result = schema.safeParse(data)
  if (!result.success) throw new DomainError(422, 'INVALID_INPUT', result.error.issues[0].message)
  return result.data
}
