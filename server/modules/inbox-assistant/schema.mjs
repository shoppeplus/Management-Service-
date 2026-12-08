import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

const id = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._-]+$/)

const parse = (schema, input, message) => {
  const result = schema.safeParse(input)
  if (!result.success) fail(400, 'INVALID_FIELDS', message)
  return result.data
}

const settingsSchema = z
  .object({
    mode: z.enum(['off', 'auto_reply']),
    knowledgeBase: z.string().trim().max(12000),
  })
  .strict()

const conversationSettingsSchema = z
  .object({
    enabled: z.boolean(),
  })
  .strict()

const emptySchema = z.object({}).strict()

export const parseAssistantSettings = (input) =>
  parse(settingsSchema, input, 'Cài đặt Trợ lý AI không hợp lệ.')

export const parseConversationAssistantSettings = (input) =>
  parse(conversationSettingsSchema, input, 'Trạng thái Trợ lý AI không hợp lệ.')

export const parseEmptyAssistantInput = (input) =>
  parse(emptySchema, input, 'Yêu cầu Trợ lý AI không hợp lệ.')

export function parseConversationId(value) {
  const result = id.safeParse(value)
  if (!result.success) fail(400, 'INVALID_PATH', 'Mã hội thoại không hợp lệ.')
  return result.data
}

export function parseEscalationId(value) {
  const result = id.safeParse(value)
  if (!result.success) fail(400, 'INVALID_PATH', 'Mã bàn giao không hợp lệ.')
  return result.data
}
