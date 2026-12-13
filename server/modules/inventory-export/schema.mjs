import { z } from 'zod'
import { DomainError } from '../../database.mjs'

export const datasetKeys = [
  'stock_balances',
  'sku_catalog',
  'stock_documents',
  'ledger',
  'purchase_orders',
  'counts_and_reservations',
  'serials_and_warranties',
]

const date = z.iso.date()

const filtersSchema = z
  .strictObject({
    warehouseId: z.string().trim().min(1).max(200).optional(),
    category: z.string().trim().max(200).optional(),
    search: z.string().trim().max(200).optional(),
    fromDate: date.optional(),
    toDate: date.optional(),
    stockState: z
      .enum(['all', 'in_stock', 'low_stock', 'out_of_stock', 'stale'])
      .optional()
      .default('all'),
    groupBySku: z.boolean().optional().default(false),
    lowOrStale: z.boolean().optional().default(false),
  })
  .refine((filters) => !filters.fromDate || !filters.toDate || filters.fromDate <= filters.toDate, {
    message: 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.',
  })

export const exportQuerySchema = z
  .strictObject({
    datasets: z.array(z.enum(datasetKeys)).min(1).max(datasetKeys.length),
    filters: filtersSchema.optional().default({}),
    previewOnly: z.boolean().optional().default(false),
  })
  .refine((input) => new Set(input.datasets).size === input.datasets.length, {
    message: 'Không chọn lặp lại bảng dữ liệu.',
  })

export function parseExportQuery(value) {
  const result = exportQuerySchema.safeParse(value)
  if (!result.success)
    throw new DomainError(
      422,
      'INVALID_EXPORT_QUERY',
      result.error.issues[0]?.message ?? 'Bộ lọc xuất kho không hợp lệ.',
    )
  return result.data
}
