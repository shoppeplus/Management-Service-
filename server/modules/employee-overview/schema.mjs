import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

const cleanText = (label, min, max) =>
  z
    .string()
    .refine((value) => value.trim().length >= min && value.length <= max, {
      message: `${label} cần ${min}–${max} ký tự.`,
    })
    .transform((value) => value.trim())

const safeId = z.string().min(1).max(128)
const periodType = z.enum(['week', 'month'])
const overviewViewMode = z.enum(['general', 'plan'])
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const planJob = z
  .object({
    jobId: safeId,
    dueDate: dateOnly,
  })
  .strict()

export const createPlanSchema = z
  .object({
    periodType,
    periodStart: dateOnly,
    title: cleanText('Tên kế hoạch', 2, 160),
    note: z.string().max(2000).optional().default(''),
    parentPlanId: safeId.nullable().optional().default(null),
    jobIds: z.array(safeId).max(100).optional().default([]),
    jobs: z.array(planJob).max(100).optional(),
  })
  .strict()
  .refine((value) => !value.jobs || value.jobIds.length === 0, {
    message: 'Chỉ chọn một định dạng danh sách công việc.',
  })

export const updatePlanSchema = z
  .object({
    title: cleanText('Tên kế hoạch', 2, 160).optional(),
    note: z.string().max(2000).optional(),
    parentPlanId: safeId.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Cần có ít nhất một thông tin cần cập nhật.',
  })

export const updatePlanJobsSchema = z
  .object({
    jobs: z.array(planJob).max(100),
  })
  .strict()

export function parseEmployeeOverviewPayload(schema, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    fail(400, 'INVALID_FIELDS', 'Dữ liệu yêu cầu không hợp lệ.')
  }
  const result = schema.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    fail(422, 'INVALID_INPUT', issue?.message || 'Dữ liệu yêu cầu không hợp lệ.')
  }
  return result.data
}

export function parsePeriodQuery(periodTypeValue, periodStartValue) {
  const typeResult = periodType.safeParse(periodTypeValue)
  const startResult = dateOnly.safeParse(periodStartValue)
  if (!typeResult.success || !startResult.success) {
    fail(422, 'INVALID_PERIOD', 'Kỳ kế hoạch không hợp lệ.')
  }
  return { periodType: typeResult.data, periodStart: startResult.data }
}

export function parseOverviewViewMode(value) {
  const result = overviewViewMode.safeParse(value ?? 'plan')
  if (!result.success) {
    fail(422, 'INVALID_VIEW_MODE', 'Chế độ tổng quan không hợp lệ.')
  }
  return result.data
}
