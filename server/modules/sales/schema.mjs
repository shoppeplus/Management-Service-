import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (code, message, status = 422) => {
  throw new DomainError(status, code, message)
}

const cleanText = (label, min = 0, max = 500) =>
  z
    .string({
      required_error: `${label} không hợp lệ (tối đa ${max} ký tự).`,
      invalid_type_error: `${label} không hợp lệ (tối đa ${max} ký tự).`,
    })
    .refine(
      (v) =>
        v.trim().length >= min &&
        v.length <= max &&
        Array.from(v).every((c) => c.charCodeAt(0) >= 32 || [9, 10, 13].includes(c.charCodeAt(0))),
      { message: `${label} không hợp lệ (tối đa ${max} ký tự).` },
    )
    .transform((v) => v.trim())

const safeInt = (label, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  z
    .number({
      required_error: `${label} phải là số nguyên từ ${min} đến ${max}.`,
      invalid_type_error: `${label} phải là số nguyên từ ${min} đến ${max}.`,
    })
    .refine((v) => Number.isSafeInteger(v) && v >= min && v <= max, {
      message: `${label} phải là số nguyên từ ${min} đến ${max}.`,
    })

export const salesOrderLineSchema = z
  .object({
    skuId: z.string(),
    quantity: safeInt('Số lượng', 1, 1000000000),
    unitPrice: safeInt('Đơn giá', 0, Number.MAX_SAFE_INTEGER).optional(),
    locationId: z.string().optional(),
  })
  .strict()

export const createSalesOrderSchema = z
  .object({
    warehouseId: z.string(),
    customerReference: cleanText('Tham chiếu khách hàng', 1, 200),
    reference: cleanText('Mã tham chiếu', 0, 200).optional().default(''),
    note: cleanText('Ghi chú', 0, 2000).optional().default(''),
    lines: z
      .array(salesOrderLineSchema, {
        required_error: 'Đơn bán cần từ 1 đến 100 dòng hàng.',
        invalid_type_error: 'Đơn bán cần từ 1 đến 100 dòng hàng.',
      })
      .min(1, 'Đơn bán cần từ 1 đến 100 dòng hàng.')
      .max(100, 'Đơn bán cần từ 1 đến 100 dòng hàng.'),
  })
  .strict()

export function parseSalesPayload(schema, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    fail('INVALID_INPUT', 'Thông tin đơn hàng có trường không được hỗ trợ.')
  }
  const result = schema.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    if (issue?.code === 'unrecognized_keys') {
      fail('INVALID_INPUT', 'Thông tin đơn hàng có trường không được hỗ trợ.')
    }
    fail('INVALID_INPUT', issue?.message || 'Thông tin đơn hàng không hợp lệ.')
  }
  return result.data
}
