import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export const integrationProviderSchema = z.enum([
  'gemini',
  'telegram',
  'shopee',
  'lazada',
  'tiktok',
  'tiktokshop',
])

export function parseProviderName(provider) {
  const result = integrationProviderSchema.safeParse(provider)
  if (!result.success) {
    fail(422, 'INVALID_PROVIDER', 'Nhà cung cấp tích hợp không được hỗ trợ.')
  }
  return result.data
}
