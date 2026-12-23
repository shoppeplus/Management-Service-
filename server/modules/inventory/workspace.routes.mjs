import { z } from 'zod'
import { inventoryCommandSchema } from './schema.mjs'

const id = z.string().min(1).max(200)
const positive = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.int().positive())
const query = z.strictObject({
  view: z.enum([
    'overview',
    'orders',
    'documents',
    'fulfillment',
    'stock',
    'catalog',
    'lots',
    'purchasing',
    'settings',
    'channels',
    'counts',
    'reservations',
    'serials',
    'history',
    'returns',
  ]),
  availability: z.literal('1').optional(),
  page: positive.optional(),
  warehouse: id.optional(),
  order: id.optional(),
  source: id.optional(),
  sku: id.optional(),
  location: z.string().max(200).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  status: z.enum(['draft', 'confirmed', 'fulfilled', 'cancelled', 'returned']).optional(),
  category: id.optional(),
  search: z.string().max(200).optional(),
  beforeSequence: positive.optional(),
})

export async function handleRoute({ request, url, actor, inventory, readJson, send, fail }) {
  if (url.pathname !== '/api/v1/inventory/workspace' || !['GET', 'POST'].includes(request.method))
    return false
  const filters = Object.fromEntries(url.searchParams)
  const parsed = query.safeParse(filters)
  if (!parsed.success || Object.keys(filters).length !== url.searchParams.size)
    throw fail(400, 'INVALID_FILTER', 'Bộ lọc kho không hợp lệ.')
  const { beforeSequence, ...options } = parsed.data
  if (request.method === 'GET') {
    send(200, await inventory.snapshot(actor, beforeSequence ? { beforeSequence } : {}, options))
  } else {
    const key = z
      .string()
      .regex(/^[A-Za-z0-9_.:-]{8,128}$/)
      .safeParse(request.headers['idempotency-key'])
    if (!key.success) throw fail(400, 'IDEMPOTENCY_REQUIRED', 'Cần Idempotency-Key hợp lệ.')
    const body = inventoryCommandSchema.safeParse(await readJson())
    if (!body.success) throw fail(422, 'INVALID_COMMAND', 'Lệnh kho không hợp lệ.')
    send(200, await inventory.command(actor, body.data.action, body.data.input, key.data, options))
  }
  return true
}
