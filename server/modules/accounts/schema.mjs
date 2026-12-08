import { z } from 'zod'
import { DomainError } from '../../database.mjs'
import { ALL_PERMISSIONS } from '../../access-control.mjs'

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
      error: `${label} cần ${min}–${max} ký tự hợp lệ.`,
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
    error: 'Mật khẩu cần từ 10 đến 128 ký tự.',
  })
  .refine((v) => v.length >= 10 && v.length <= 128 && Boolean(v.trim()) && !hasControls(v), {
    message: 'Mật khẩu cần từ 10 đến 128 ký tự.',
  })

export const registerOwnerSchema = z
  .object({
    companyName: safeAccountText('Tên doanh nghiệp', 2, 200),
    name: safeAccountText('Tên người dùng', 2, 200),
    email: emailSchema,
    password: passwordSchema,
  })
  .strict()

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string({ error: 'Cần nhập mật khẩu.' }),
  })
  .strict()

export const createUserSchema = z
  .object({
    name: safeAccountText('Tên nhân viên'),
    email: emailSchema,
    password: passwordSchema,
    role: z.string().min(1).max(64),
  })
  .strict()

export const updateUserSchema = z
  .object({
    name: safeAccountText('Tên người dùng'),
    email: emailSchema,
    role: z.string().min(1).max(64),
    active: z.boolean(),
  })
  .partial()
  .strict()

const permissionOverrideSchema = z
  .object({
    permission: z.string().refine((value) => ALL_PERMISSIONS.includes(value), {
      message: 'Danh sách quyền truy cập không hợp lệ.',
    }),
    granted: z.boolean().nullable(),
  })
  .strict()

export const updateUserPermissionsSchema = z
  .object({
    overrides: z
      .array(permissionOverrideSchema)
      .max(ALL_PERMISSIONS.length)
      .superRefine((overrides, context) => {
        if (new Set(overrides.map((override) => override.permission)).size !== overrides.length)
          context.addIssue({
            code: 'custom',
            message: 'Danh sách quyền có mục trùng lặp.',
          })
      }),
  })
  .strict()

export const resetUserPasswordSchema = z
  .object({
    password: passwordSchema,
  })
  .strict()

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().max(128),
    newPassword: passwordSchema,
  })
  .strict()

export function parseAccountPayload(schema, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    fail(400, 'INVALID_FIELDS', 'Thông tin tài khoản có trường không được hỗ trợ.')
  }
  const result = schema.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    if (issue?.code === 'unrecognized_keys' && issue.path.length === 0) {
      fail(400, 'INVALID_FIELDS', 'Thông tin tài khoản có trường không được hỗ trợ.')
    }
    const path = issue?.path?.map(String) ?? []
    const code = path.includes('currentPassword')
      ? 'INVALID_CURRENT_PASSWORD'
      : path.some((part) => /password/i.test(part))
        ? 'INVALID_PASSWORD'
        : 'INVALID_INPUT'
    fail(422, code, issue?.message || 'Thông tin tài khoản không hợp lệ.')
  }
  return result.data
}
