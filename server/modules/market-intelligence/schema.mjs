import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export const hasControls = (value) =>
  Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return (code < 32 && ![9, 10, 13].includes(code)) || code === 127
  })

const researchText = (label, min, max) =>
  z
    .string({
      required_error: `${label} cần ${min}–${max} ký tự hợp lệ.`,
      invalid_type_error: `${label} cần ${min}–${max} ký tự hợp lệ.`,
    })
    .refine((v) => v.trim().length >= min && v.length <= max && !hasControls(v), {
      message: `${label} cần ${min}–${max} ký tự hợp lệ.`,
    })
    .transform((v) => v.trim())

export const researchBodySchema = z
  .object({
    industry: researchText('Ngành hàng', 2, 120),
    market: researchText('Thị trường', 2, 120),
    question: researchText('Câu hỏi', 8, 600),
  })
  .strict()

export const idempotencyKeySchema = z
  .string({
    required_error: 'Cần Idempotency-Key từ 8 đến 128 ký tự.',
    invalid_type_error: 'Cần Idempotency-Key từ 8 đến 128 ký tự.',
  })
  .regex(/^[A-Za-z0-9_.:-]{8,128}$/, 'Cần Idempotency-Key từ 8 đến 128 ký tự.')

export function parseResearchInput(body, idempotencyKey) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    fail(400, 'INVALID_FIELDS', 'Chỉ chấp nhận industry, market và question.')
  }
  const parsedBody = researchBodySchema.safeParse(body)
  if (!parsedBody.success) {
    const issue = parsedBody.error.issues[0]
    if (issue?.code === 'unrecognized_keys') {
      fail(400, 'INVALID_FIELDS', 'Chỉ chấp nhận industry, market và question.')
    }
    fail(422, 'INVALID_RESEARCH_INPUT', issue?.message || 'Dữ liệu nghiên cứu không hợp lệ.')
  }
  const parsedKey = idempotencyKeySchema.safeParse(idempotencyKey)
  if (!parsedKey.success) {
    fail(400, 'IDEMPOTENCY_REQUIRED', 'Cần Idempotency-Key từ 8 đến 128 ký tự.')
  }
  return { input: parsedBody.data, idempotencyKey: parsedKey.data }
}
