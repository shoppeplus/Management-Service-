import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const id = z.string().trim().min(1).max(128)
const uniqueStrings = (items) =>
  new Set(items.map((item) => item.trim().toLocaleLowerCase('en'))).size === items.length

export const connectionIdSchema = id

export const adminConnectionSettingsSchema = z
  .object({
    categories: z
      .array(z.string().trim().min(1).max(120))
      .max(50)
      .refine(uniqueStrings, 'Danh mục không được lặp lại.'),
    confirmedRemoval: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    leaderIds: z.array(id).max(100).refine(uniqueStrings, 'Lead không được lặp lại.'),
  })
  .strict()

export const distributionSchema = z
  .object({
    saleIds: z.array(id).min(1).max(100).refine(uniqueStrings, 'Sale không được lặp lại.'),
  })
  .strict()

export function parseChannelDistributionPayload(schema, payload) {
  const parsed = schema.safeParse(payload)
  if (!parsed.success) {
    throw new DomainError(
      422,
      'INVALID_INPUT',
      parsed.error.issues[0]?.message || 'Dữ liệu phân bổ kênh không hợp lệ.',
    )
  }
  return parsed.data
}

export function parseConnectionId(value) {
  const parsed = connectionIdSchema.safeParse(value)
  if (!parsed.success) throw new DomainError(400, 'INVALID_PATH', 'Mã kết nối không hợp lệ.')
  return parsed.data
}
