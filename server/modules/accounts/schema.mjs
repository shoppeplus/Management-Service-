import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export const ACCOUNT_ROLES = [
  'admin',
  'manager',
  'accountant',
  'staff',
  'receiver',
  'issuer',
  'counter',
  'approver',
  'viewer',
]

export const hasControls = (value) =>
  Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return code < 32 || code === 127
  })

export const safeAccountText = (label, min = 2, max = 200) =>
  z
    .string({
      required_error: `${label} cần ${min}–${max} ký tự hợp lệ.`,
      invalid_type_error: `${label} cần ${min}–${max} ký tự hợp lệ.`,
    })
    .refine((v) => v.trim().length >= min && v.length <= max && !hasControls(v), {
      message: `${label} cần ${min}–${max} ký tự hợp lệ.`,
    })
    .transform((v) => v.trim())

export const emailSchema = safeAccountText('Email', 3, 254)
  .transform((v) => v.toLowerCase())
  .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), { message: 'Email không hợp lệ.' })

export const passwordSchema = z
  .string({
    required_error: 'Mật khẩu cần từ 10 đến 128 ký tự.',
    invalid_type_error: 'Mật khẩu cần từ 10 đến 128 ký tự.',
  })
  .refine((v) => v.length >= 10 && v.length <= 128 && Boolean(v.trim()) && !hasControls(v), {
    message: 'Mật khẩu cần từ 10 đến 128 ký tự.',
  })

export const registerOwnerSchema = z
  .object({
    companyName: safeAccountText('Tên doanh nghiệp', 2, 200),
    ownerName: safeAccountText('Tên chủ tài khoản', 2, 200),
    email: emailSchema,
    password: passwordSchema,
  })
  .strict()

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string({ required_error: 'Cần nhập mật khẩu.' }),
  })
  .strict()

export function parseAccountPayload(schema, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    fail(400, 'INVALID_FIELDS', 'Thông tin tài khoản có trường không được hỗ trợ.')
  }
  const result = schema.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    if (issue?.code === 'unrecognized_keys') {
      fail(400, 'INVALID_FIELDS', 'Thông tin tài khoản có trường không được hỗ trợ.')
    }
    const code = issue?.path?.includes('password') ? 'INVALID_PASSWORD' : 'INVALID_INPUT'
    fail(422, code, issue?.message || 'Thông tin tài khoản không hợp lệ.')
  }
  return result.data
}
