import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export const inventoryCommandSchema = z
  .object({
    action: z.string().min(1, 'Cần chỉ định action hợp lệ.'),
    input: z.record(z.unknown()).optional().default({}),
  })
  .strict()

export const inventoryConfigSchema = z
  .object({
    inventoryEnabled: z.boolean().optional(),
    negativeStockPolicy: z.enum(['deny', 'allow']).optional(),
    defaultWarehouseId: z.string().nullable().optional(),
  })
  .strict()

export function parseInventoryCommand(payload) {
  const result = inventoryCommandSchema.safeParse(payload)
  if (!result.success) {
    fail(422, 'INVALID_COMMAND', result.error.issues[0]?.message || 'Lệnh kho không hợp lệ.')
  }
  return result.data
}
