import { z } from 'zod'

const positiveSafeInt = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .refine((value) => Number.isSafeInteger(value))

const snapshotQuerySchema = z.strictObject({
  warehouseId: z.string().optional(),
  skuId: z.string().optional(),
  ledgerLimit: positiveSafeInt.refine((value) => value <= 1000).optional(),
  beforeSequence: positiveSafeInt.optional(),
})

const commandEnvelopeSchema = z.strictObject({
  action: z.unknown().optional(),
  input: z.unknown().optional(),
})

const idempotencyKeySchema = z.string().regex(/^[A-Za-z0-9_.:-]{8,128}$/)

export async function handleRoute({ request, url, actor, inventory, readJson, send, fail }) {
  const { method } = request

  if (url.pathname === '/api/v1/inventory/snapshot' && method === 'GET') {
    if ([...url.searchParams.keys()].some((key) => url.searchParams.getAll(key).length !== 1)) {
      throw fail(400, 'INVALID_FILTER', 'Không lặp lại cùng một bộ lọc.')
    }
    const rawFilters = Object.fromEntries(url.searchParams)
    const parsed = snapshotQuerySchema.safeParse(rawFilters)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      if (issue?.code === 'unrecognized_keys') {
        throw fail(
          400,
          'INVALID_FILTER',
          'Bộ lọc không được hỗ trợ. Doanh nghiệp được xác định từ phiên đăng nhập.',
        )
      }
      throw fail(
        400,
        'INVALID_FILTER',
        'Mốc và giới hạn sổ kho phải là số nguyên dương hợp lệ (tối đa 1.000 dòng/lần).',
      )
    }
    send(200, await inventory.snapshot(actor, parsed.data))
    return true
  }

  if (url.pathname === '/api/v1/inventory/commands' && method === 'POST') {
    const parsedBody = commandEnvelopeSchema.safeParse(await readJson())
    if (!parsedBody.success) {
      throw fail(
        400,
        'INVALID_FIELDS',
        'Chỉ chấp nhận action và input; quyền và doanh nghiệp lấy từ phiên đăng nhập.',
      )
    }
    const parsedKey = idempotencyKeySchema.safeParse(request.headers['idempotency-key'])
    if (!parsedKey.success) {
      throw fail(400, 'IDEMPOTENCY_REQUIRED', 'Cần Idempotency-Key từ 8 đến 128 ký tự.')
    }
    send(
      200,
      await inventory.command(actor, parsedBody.data.action, parsedBody.data.input, parsedKey.data),
    )
    return true
  }

  return false
}
