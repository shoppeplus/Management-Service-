import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (message) => {
  throw new DomainError(422, 'INVALID_INPUT', message)
}

const id = z.string().trim().min(1).max(200)
const money = z.number().int().safe().min(0).max(1000000000000)
const quantity = z.number().int().safe().min(0).max(1000000000)
const nullableText = (limit) => z.string().max(limit).nullable().optional()
const marketplaceSkus = z
  .array(
    z.strictObject({
      shopId: id,
      productId: id,
      externalSkuId: id,
    }),
  )
  .max(50)
  .optional()

export const batchRowSchema = z
  .strictObject({
    sku: z.string().trim().min(1).max(50),
    name: z.string().trim().min(1).max(200),
    category: z.string().trim().max(200).default(''),
    subCategory: z.string().trim().max(200).default(''),
    fulfillmentMode: z.enum(['stocked', 'bundle', 'preorder', 'gift']).default('stocked'),
    unit: z.string().trim().min(1).max(100).default('Cái'),
    price: money.nullable().optional(),
    quantity,
    cost: money.nullable().optional(),
    reorderPoint: quantity.default(0),
    maxStock: quantity.default(1000000000),
    leadTimeDays: quantity.default(0),
    serialTracked: z.boolean().default(false),
    warrantyMonths: quantity.max(1200).default(0),
    imageUrl: nullableText(2048),
    description: nullableText(2000),
    marketplaceSkus,
  })
  .refine((row) => row.maxStock >= row.reorderPoint, {
    message: 'Tồn tối đa phải lớn hơn hoặc bằng tồn tối thiểu.',
  })

export const createBatchSchema = z.strictObject({
  warehouseId: id,
  fileName: z.string().trim().min(1).max(255),
  importMode: z.enum(['opening_stock', 'update_catalog', 'reconcile_stock']),
  note: z.string().max(2000).default(''),
  rows: z.array(batchRowSchema).min(1).max(500),
})

export const rejectSchema = z.strictObject({
  reason: z.string().trim().min(5).max(2000),
})

export const batchIdSchema = id
export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8)
  .max(200)
  .regex(/^[A-Za-z0-9._:-]+$/)
export const noFiltersSchema = z.strictObject({})

export function parse(schema, value) {
  const result = schema.safeParse(value)
  if (!result.success) fail(result.error.issues[0]?.message ?? 'Dữ liệu lô nhập không hợp lệ.')
  return result.data
}
