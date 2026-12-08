import { createHmac } from 'node:crypto'
import { DomainError } from '../../database.mjs'

export const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export const providerNames = ['gemini', 'telegram', 'shopee', 'lazada', 'tiktok', 'tiktokshop']
export const providers = new Set(providerNames)
export const tikTokShopCatalogStatuses = new Set([
  'ACTIVATE',
  'DEACTIVATE',
  'SELLER_DEACTIVATED',
  'FREEZE',
  'DELETED',
  'DRAFT',
])
export const isRecord = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
export const hasControls = (value) =>
  Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return (code < 32 && ![9, 10, 13].includes(code)) || code === 127
  })

export const keyFromBase64 = (value) => {
  if (typeof value !== 'string') return null
  const key = Buffer.from(value, 'base64')
  return key.length === 32 && key.toString('base64') === value ? key : null
}

export const cleanSecret = (value, label) => {
  if (
    typeof value !== 'string' ||
    value.trim().length < 8 ||
    value.length > 2000 ||
    hasControls(value)
  )
    fail(422, 'INVALID_CREDENTIAL', `${label} không hợp lệ.`)
  return value.trim()
}

export const cleanId = (value, label) => {
  if (typeof value !== 'string' || !/^\d{1,30}$/.test(value.trim()))
    fail(422, 'INVALID_CREDENTIAL', `${label} không hợp lệ.`)
  return value.trim()
}

export const cleanClientKey = (value, label) => {
  if (typeof value !== 'string' || !/^[A-Za-z0-9._-]{1,128}$/.test(value.trim()))
    fail(422, 'INVALID_CREDENTIAL', `${label} không hợp lệ.`)
  return value.trim()
}

export const optionalSecret = (value, label) =>
  value === undefined || value === '' ? '' : cleanSecret(value, label)

export const safeAccountName = (value, fallback) =>
  typeof value === 'string' && value.trim()
    ? Array.from(value)
        .filter((character) => {
          const code = character.charCodeAt(0)
          return (code >= 32 && code !== 127) || code === 9
        })
        .join('')
        .trim()
        .slice(0, 120)
    : fallback
export const normalizeCategory = (value) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .trim()
    .toLowerCase()

export const sign = (secret, value, uppercase = false) => {
  const digest = createHmac('sha256', secret).update(value).digest('hex')
  return uppercase ? digest.toUpperCase() : digest
}
