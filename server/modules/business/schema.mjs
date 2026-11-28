import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export const customerInputSchema = z
  .object({
    name: z.string().trim().min(2, 'Họ tên phải có ít nhất 2 ký tự.').max(200),
    phone: z.string().trim().max(30).optional().default(''),
    email: z.string().trim().max(200).optional().default(''),
    company: z.string().trim().max(200).optional().default(''),
    membership: z.enum(['Standard', 'Silver', 'Gold', 'Platinum']).optional().default('Standard'),
    location: z.string().trim().max(200).optional().default(''),
  })
  .strict()

export const ticketNoteSchema = z
  .object({
    text: z.string().trim().min(1, 'Nội dung ghi chú không được trống.').max(2000),
  })
  .strict()

export function parseBusinessPayload(schema, payload) {
  const result = schema.safeParse(payload)
  if (!result.success) {
    fail(422, 'INVALID_INPUT', result.error.issues[0]?.message || 'Dữ liệu nghiệp vụ không hợp lệ.')
  }
  return result.data
}
