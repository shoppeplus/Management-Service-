import { bundleComponents } from '../../lib/bundle-components.mjs'
import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (code, message, status = 422) => {
  throw new DomainError(status, code, message)
}

export const CATALOG_ROW_FIELDS = [
  'sku',
  'name',
  'unit',
  'category',
  'subCategory',
  'fulfillmentMode',
  'productId',
  'components',
  'price',
  'quantity',
  'cost',
  'metadata',
  'imageUrl',
  'description',
  'sourceUrl',
  'specifications',
  'warrantyMonths',
  'serialTracked',
  'reorderPoint',
  'maxStock',
  'leadTimeDays',
]

export const catalogImportInputSchema = z
  .object({
    warehouseId: z
      .string({
        error: 'Cần chọn kho hợp lệ để nhập danh mục.',
      })
      .refine((v) => v.trim().length > 0 && v.length <= 200, {
        message: 'Cần chọn kho hợp lệ để nhập danh mục.',
      }),
    rows: z
      .array(z.unknown(), { error: 'Mỗi lần nhập Excel cần từ 1 đến 500 dòng sản phẩm.' })
      .min(1, 'Mỗi lần nhập Excel cần từ 1 đến 500 dòng sản phẩm.')
      .max(500, 'Mỗi lần nhập Excel cần từ 1 đến 500 dòng sản phẩm.'),
  })
  .strict()

export const catalogRowSchema = z
  .object({
    sku: z
      .string({
        error: 'SKU cần từ 1 đến 50 ký tự.',
      })
      .refine((v) => v.trim().length > 0 && v.length <= 50, {
        message: 'SKU cần từ 1 đến 50 ký tự.',
      })
      .transform((v) => v.trim().toUpperCase()),
    quantity: z
      .number({ error: 'Tồn đầu kỳ phải là số nguyên từ 0 đến 1.000.000.000.' })
      .refine((v) => Number.isSafeInteger(v) && v >= 0 && v <= 1000000000, {
        message: 'Tồn đầu kỳ phải là số nguyên từ 0 đến 1.000.000.000.',
      })
      .optional()
      .default(0),
    cost: z.unknown().optional(),
    name: z.unknown().optional(),
    unit: z.unknown().optional(),
    category: z.unknown().optional(),
    subCategory: z.string().max(200).optional(),
    productId: z.string().min(1).max(200).nullable().optional(),
    components: bundleComponents.optional(),
    fulfillmentMode: z.enum(['stocked', 'bundle', 'preorder', 'gift']).optional(),
    price: z.unknown().optional(),
    metadata: z.unknown().optional(),
    imageUrl: z.unknown().optional(),
    description: z.unknown().optional(),
    sourceUrl: z.unknown().optional(),
    specifications: z.unknown().optional(),
    warrantyMonths: z.unknown().optional(),
    serialTracked: z.unknown().optional(),
    reorderPoint: z.unknown().optional(),
    maxStock: z.unknown().optional(),
    leadTimeDays: z.unknown().optional(),
  })
  .strict()

export function parseCatalogImportInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    fail('INVALID_INPUT', 'Nhập Excel chỉ chấp nhận warehouseId và rows.')
  }
  const result = catalogImportInputSchema.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    if (issue?.code === 'unrecognized_keys') {
      fail('INVALID_INPUT', 'Nhập Excel chỉ chấp nhận warehouseId và rows.')
    }
    fail('INVALID_INPUT', issue?.message || 'Dữ liệu nhập danh mục không hợp lệ.')
  }
  return result.data
}

export function parseCatalogRow(rawRow) {
  if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) {
    fail('INVALID_INPUT', 'Dữ liệu sản phẩm có trường không được hỗ trợ.')
  }
  const result = catalogRowSchema.safeParse(rawRow)
  if (!result.success) {
    const issue = result.error.issues[0]
    if (issue?.code === 'unrecognized_keys') {
      fail('INVALID_INPUT', 'Dữ liệu sản phẩm có trường không được hỗ trợ.')
    }
    fail('INVALID_INPUT', issue?.message || 'Dữ liệu sản phẩm không hợp lệ.')
  }
  const row = result.data
  if (row.quantity > 0 && (!Number.isSafeInteger(row.cost) || row.cost < 0)) {
    fail(
      'COST_REQUIRED',
      'Cần nhập rõ giá vốn khi tồn đầu kỳ lớn hơn 0. Giá vốn 0 chỉ dùng khi hàng thực sự miễn phí.',
    )
  }
  return row
}
