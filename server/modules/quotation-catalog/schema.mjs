import { z } from 'zod'
import { DomainError } from '../../database.mjs'
import { boundedText } from '../../product-presentation.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export const quotationCatalogFilterSchema = z
  .object({
    warehouseId: z
      .string({ invalid_type_error: 'Mã kho không hợp lệ.' })
      .refine((v) => boundedText(v, 200), { message: 'Mã kho không hợp lệ.' })
      .optional(),
  })
  .strict()

export function parseQuotationCatalogFilters(filters) {
  if (!filters || typeof filters !== 'object' || Array.isArray(filters)) {
    fail(
      400,
      'INVALID_FILTER',
      'Báo giá chỉ hỗ trợ lọc kho; doanh nghiệp lấy từ phiên đăng nhập.',
    )
  }
  const result = quotationCatalogFilterSchema.safeParse(filters)
  if (!result.success) {
    const issue = result.error.issues[0]
    if (issue?.code === 'unrecognized_keys') {
      fail(
        400,
        'INVALID_FILTER',
        'Báo giá chỉ hỗ trợ lọc kho; doanh nghiệp lấy từ phiên đăng nhập.',
      )
    }
    fail(400, 'INVALID_FILTER', issue?.message || 'Mã kho không hợp lệ.')
  }
  return result.data
}
