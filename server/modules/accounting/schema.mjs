import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

const datePattern = /^\d{4}-\d{2}-\d{2}$/
const codePattern = /^[A-Z0-9][A-Z0-9-]{0,39}$/

const noControlChars = (value) =>
  Array.from(value).every((character) => character.charCodeAt(0) >= 32)

const safeText = (label, min, max) =>
  z
    .string({
      required_error: `${label} không hợp lệ.`,
      invalid_type_error: `${label} không hợp lệ.`,
    })
    .refine((v) => v.trim().length >= min && v.length <= max && noControlChars(v), {
      message: `${label} không hợp lệ.`,
    })
    .transform((v) => v.trim())

export const isoDateSchema = z
  .string({
    required_error: 'Ngày hạch toán cần theo định dạng YYYY-MM-DD.',
    invalid_type_error: 'Ngày hạch toán cần theo định dạng YYYY-MM-DD.',
  })
  .regex(datePattern, 'Ngày hạch toán cần theo định dạng YYYY-MM-DD.')
  .refine(
    (value) => {
      const parsed = new Date(`${value}T00:00:00.000Z`)
      return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
    },
    { message: 'Ngày hạch toán không hợp lệ.' },
  )

const safeInt = (label, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  z
    .number({
      required_error: `${label} phải là số nguyên hợp lệ.`,
      invalid_type_error: `${label} phải là số nguyên hợp lệ.`,
    })
    .refine((v) => Number.isSafeInteger(v) && v >= min && v <= max, {
      message: `${label} phải là số nguyên hợp lệ.`,
    })

export const journalLineSchema = z
  .object({
    accountCode: safeText('Mã tài khoản', 1, 40).refine((v) => codePattern.test(v), {
      message: 'Mã tài khoản chỉ được chứa chữ hoa, số và dấu gạch ngang.',
    }),
    description: safeText('Diễn giải dòng', 0, 500).optional().default(''),
    debit: safeInt('Nợ'),
    credit: safeInt('Có'),
    counterpartyType: z
      .enum(['customer', 'supplier', 'employee', 'other'], {
        errorMap: () => ({ message: 'Loại đối tượng liên quan không hợp lệ.' }),
      })
      .nullable()
      .optional()
      .default(null),
    counterpartyReference: safeText('Mã đối tượng liên quan', 0, 200).optional().default(''),
    taxCode: safeText('Mã thuế', 1, 40).nullable().optional().default(null),
    taxRateBasisPoints: safeInt('Thuế suất', 0, 100000).nullable().optional().default(null),
    taxAmount: safeInt('Tiền thuế', -Number.MAX_SAFE_INTEGER).nullable().optional().default(null),
  })
  .strict()

export const createJournalSchema = z
  .object({
    entryDate: isoDateSchema,
    memo: safeText('Diễn giải chứng từ', 1, 1000),
    sourceType: z
      .enum(
        [
          'sale',
          'payment',
          'refund',
          'purchase',
          'expense',
          'tax_invoice',
          'inventory',
          'adjustment',
        ],
        { errorMap: () => ({ message: 'Loại chứng từ nguồn không hợp lệ.' }) },
      )
      .nullable()
      .optional()
      .default(null),
    sourceReference: safeText('Mã chứng từ nguồn', 0, 200).optional().default(''),
    currencyCode: z.string().optional(),
    lines: z.array(z.unknown()),
  })
  .strict()

export const listJournalsFilterSchema = z
  .object({
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
    accountCode: safeText('Mã tài khoản', 1, 40).optional(),
    limit: safeInt('Giới hạn', 1, 500).optional().default(100),
    offset: safeInt('Vị trí bắt đầu', 0, 10000000).optional().default(0),
  })
  .strict()

export const trialBalanceFilterSchema = z
  .object({
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
  })
  .strict()

export const reverseJournalSchema = z
  .object({
    entryDate: isoDateSchema,
    reason: safeText('Lý do đảo bút toán', 3, 1000),
  })
  .strict()

export function parseWithDomainError(schema, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    fail(400, 'INVALID_FIELDS', 'Chứng từ kế toán có trường không được hỗ trợ.')
  }
  const result = schema.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    if (issue?.code === 'unrecognized_keys') {
      fail(400, 'INVALID_FIELDS', 'Chứng từ kế toán có trường không được hỗ trợ.')
    }
    fail(422, 'INVALID_INPUT', issue?.message || 'Dữ liệu kế toán không hợp lệ.')
  }
  return result.data
}
