import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const messageInput = z.strictObject({
  requestId: z.uuid().optional(),
  type: z.enum(['outgoing', 'note']),
  text: z.string().trim().min(1).max(10000),
  attachments: z.array(z.record(z.string(), z.unknown())).optional(),
})
export function parseMessengerInput(input) {
  const result = messageInput.safeParse(input)
  if (!result.success) {
    if (result.error.issues.some((issue) => issue.code === 'unrecognized_keys'))
      throw new DomainError(400, 'INVALID_FIELDS', 'Tin nhắn có trường không được hỗ trợ.')
    throw new DomainError(422, 'INVALID_INPUT', 'Thông tin tin nhắn không hợp lệ.')
  }
  return result.data
}

const participant = z.object({ id: z.string().regex(/^\d{1,30}$/) })
const event = z.object({
  sender: participant.optional(),
  recipient: participant.optional(),
  timestamp: z
    .union([z.int(), z.string().regex(/^\d+$/).transform(Number)])
    .pipe(z.int().positive().max(8640000000000000))
    .optional(),
  message: z
    .object({
      mid: z.string().min(1),
      text: z.string().optional(),
      metadata: z.string().optional(),
      is_echo: z.boolean().optional(),
      attachments: z.array(z.object({ type: z.string().optional() })).optional(),
    })
    .optional(),
})
// A page subscription can also deliver receipts and postbacks without a message.
export const pageWebhook = z.object({
  object: z.literal('page'),
  entry: z.array(
    z.object({ id: z.string().regex(/^\d{1,30}$/), messaging: z.array(event).optional() }),
  ),
})
