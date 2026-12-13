import { z } from 'zod'
import { DomainError } from '../../database.mjs'

export const warrantyAgingQuerySchema = z.strictObject({
  warehouseId: z.string().trim().min(1).max(200).optional(),
  category: z.string().trim().min(1).max(200).optional(),
  level: z.enum(['expired', 'critical', 'warning', 'ok']).optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(100),
})

export function parseWarrantyAgingQuery(input) {
  const parsed = warrantyAgingQuerySchema.safeParse(input)
  if (!parsed.success)
    throw new DomainError(
      422,
      'INVALID_INPUT',
      parsed.error.issues[0]?.message ?? 'Bộ lọc bảo hành không hợp lệ.',
    )
  return parsed.data
}
