import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (message) => {
  throw new DomainError(422, 'INVALID_INPUT', message)
}

const id = z.string().trim().min(1).max(200)
const quantity = z.number().int().safe().min(0).max(1000000000)
const money = z.number().int().safe().min(0).max(1000000000000)

export const mergeRuleSchema = z.enum(['primary_shop', 'max', 'sum'])

export const bootstrapPreviewSchema = z
  .strictObject({
    mergeRule: mergeRuleSchema,
    primaryShopId: id.optional(),
  })
  .refine((value) => value.mergeRule !== 'primary_shop' || Boolean(value.primaryShopId), {
    message: 'Chọn Shop chính khi dùng quy tắc lấy tồn theo Shop chính.',
  })

const productSchema = z.strictObject({
  sku: z.string().trim().min(1).max(50),
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(200),
  subCategory: z.string().trim().max(200).default(''),
  price: money.nullable().optional(),
  cost: money.nullable().optional(),
  reorderPoint: quantity.default(0),
  maxStock: quantity.default(1000000000),
  leadTimeDays: quantity.default(0),
  unit: z.string().trim().min(1).max(100).default('Cái'),
  serialTracked: z.boolean().default(false),
  warrantyMonths: quantity.max(1200).default(0),
  description: z.string().max(2000).nullable().optional(),
})

export const bootstrapStageSchema = z
  .strictObject({
    warehouseId: id,
    mergeRule: mergeRuleSchema,
    primaryShopId: id.optional(),
    products: z.array(productSchema).min(1).max(500),
  })
  .refine((value) => value.mergeRule !== 'primary_shop' || Boolean(value.primaryShopId), {
    message: 'Chọn Shop chính khi dùng quy tắc lấy tồn theo Shop chính.',
  })

export const policySchema = z.strictObject({
  syncMode: z.enum(['mirror', 'warehouse_master']),
  defaultWarehouseId: id.nullable(),
  safetyBuffer: quantity,
  allocationPercent: z.number().int().min(1).max(100),
})

export const reconciliationStageSchema = z.strictObject({
  shopId: id,
  warehouseId: id,
})

export const reconciliationQuerySchema = z.strictObject({
  warehouseId: id.optional(),
})

export const noFiltersSchema = z.strictObject({})

export function parse(schema, value) {
  const result = schema.safeParse(value)
  if (!result.success) fail(result.error.issues[0]?.message ?? 'Yêu cầu tồn kho sàn không hợp lệ.')
  return result.data
}
