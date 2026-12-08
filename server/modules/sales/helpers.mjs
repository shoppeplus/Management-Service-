import { DomainError } from '../../database.mjs'
import { DEFAULT_ROLE_PERMISSIONS, SALES_ACTIONS } from '../../access-control.mjs'

export { SALES_ACTIONS }

export const fail = (code, message, status = 422) => {
  throw new DomainError(status, code, message)
}

export const clean = (value, label, min = 0, max = 500) => {
  if (
    typeof value !== 'string' ||
    value.trim().length < min ||
    value.length > max ||
    Array.from(value).some(
      (character) => character.charCodeAt(0) < 32 && ![9, 10, 13].includes(character.charCodeAt(0)),
    )
  )
    fail('INVALID_INPUT', `${label} không hợp lệ (tối đa ${max} ký tự).`)
  return value.trim()
}

export const integer = (value, label, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  if (!Number.isSafeInteger(value) || value < min || value > max)
    fail('INVALID_INPUT', `${label} phải là số nguyên từ ${min} đến ${max}.`)
  return value
}

export const safeAmount = (value) => {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < 0n)
    fail('AMOUNT_OVERFLOW', 'Giá trị đơn bán vượt giới hạn số nguyên an toàn.')
  return Number(value)
}

export const keys = (value, allowed) => {
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).some((key) => !allowed.includes(key))
  )
    fail('INVALID_INPUT', 'Thông tin đơn hàng có trường không được hỗ trợ.')
}

export function salesPermissions(role) {
  return (DEFAULT_ROLE_PERMISSIONS[role] ?? []).filter((permission) =>
    SALES_ACTIONS.includes(permission),
  )
}
