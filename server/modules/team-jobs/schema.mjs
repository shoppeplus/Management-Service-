import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

const hasControlChars = (value) =>
  Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return code < 32 || code === 127
  })

const safeText = (label, min, max) =>
  z
    .string({
      required_error: `${label} không hợp lệ.`,
      invalid_type_error: `${label} không hợp lệ.`,
    })
    .refine((v) => v.trim().length >= min && v.length <= max && !hasControlChars(v), {
      message: `${label} cần ${min}–${max} ký tự hợp lệ.`,
    })
    .transform((v) => v.trim())

const safeId = (label) => safeText(label, 1, 128)

export const JOB_STATUSES = ['pending', 'in_progress', 'completed', 'failed']

export const assignMemberSchema = z
  .object({
    userId: safeId('ID nhân viên'),
    leaderId: safeId('ID trưởng nhóm'),
  })
  .strict()

export const setProductScopesSchema = z
  .object({
    categories: z
      .array(safeText('Danh mục sản phẩm', 1, 120))
      .max(100, 'Tối đa 100 danh mục sản phẩm cho mỗi tài khoản.'),
  })
  .strict()

export const createJobSchema = z
  .object({
    title: safeText('Tiêu đề công việc', 2, 200),
    description: safeText('Mô tả công việc', 0, 2000).optional().default(''),
    category: safeText('Danh mục sản phẩm', 0, 120).optional().default(''),
    assigneeId: safeId('ID người nhận việc'),
    metadata: z.record(z.unknown()).optional().default({}),
    priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  })
  .strict()

export const updateJobStatusSchema = z
  .object({
    status: z.enum(JOB_STATUSES, {
      errorMap: () => ({ message: 'Trạng thái công việc không hợp lệ.' }),
    }),
    reportNote: safeText('Báo cáo kết quả', 0, 2000).optional(),
  })
  .strict()

export function parseTeamJobPayload(schema, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    fail(400, 'INVALID_FIELDS', 'Dữ liệu yêu cầu có trường không được hỗ trợ.')
  }
  const result = schema.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    if (issue?.code === 'unrecognized_keys') {
      fail(400, 'INVALID_FIELDS', 'Dữ liệu yêu cầu có trường không được hỗ trợ.')
    }
    fail(422, 'INVALID_INPUT', issue?.message || 'Dữ liệu yêu cầu không hợp lệ.')
  }
  return result.data
}
