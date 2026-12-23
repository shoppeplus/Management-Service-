import { z } from 'zod'
import { DomainError } from '../../database.mjs'

export const category = z.enum([
  'import_approval',
  'inventory_alert',
  'warranty_alert',
  'channel_sync_error',
  'order_urgent',
  'order_new',
  'inbox_message',
  'inventory_activity',
  'team_task',
])
export const id = z.string().trim().min(1).max(256)
export const actorSchema = z.object({ tenantId: id, userId: id })
export const listQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(30),
})
export const empty = z.strictObject({})
export const readSchema = z.strictObject({ isRead: z.boolean() })
export const preferencesSchema = z.strictObject({
  preferences: z.partialRecord(category, z.boolean()),
})
const internal = z
  .string()
  .max(2048)
  .regex(/^\/(?!\/)[^\\\s]*$/)
export const eventSchema = z.strictObject({
  tenantId: id,
  userIds: z.array(id),
  category,
  priority: z.enum(['important', 'normal']),
  title: z.string().trim().min(1).max(1024),
  body: z.string().min(1).max(4096),
  bodyEn: z.string().max(4096).optional(),
  thumbnailUrl: z.union([internal, z.url({ protocol: /^https$/ })]).nullish(),
  targetUrl: internal.nullish(),
  entityType: id.nullish(),
  entityId: z.string().min(1).max(1024).nullish(),
})
export function parse(schema, value) {
  const result = schema.safeParse(value)
  if (!result.success)
    throw new DomainError(400, 'INVALID_INPUT', 'Dữ liệu thông báo không hợp lệ.')
  return result.data
}
