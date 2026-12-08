import { DomainError } from '../../database.mjs'

export const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}
export const object = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
export const allowed = (value, fields) => {
  if (!object(value) || Object.keys(value).some((key) => !fields.includes(key)))
    fail(400, 'INVALID_FIELDS', 'Yêu cầu có trường không được hỗ trợ.')
}
export const text = (value, label, min = 0, max = 500) => {
  if (
    typeof value !== 'string' ||
    value.trim().length < min ||
    value.length > max ||
    [...value].some((character) => {
      const code = character.charCodeAt(0)
      return code < 32 && ![9, 10, 13].includes(code)
    })
  )
    fail(422, 'INVALID_INPUT', `${label} cần ${min}–${max} ký tự hợp lệ.`)
  return value.trim()
}
export const integer = (value, label, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  if (!Number.isSafeInteger(value) || value < min || value > max)
    fail(422, 'INVALID_INPUT', `${label} phải là số nguyên từ ${min} đến ${max}.`)
  return value
}
export const json = (value, label, maxLength = 50000) => {
  const result = JSON.stringify(value)
  if (result.length > maxLength) fail(422, 'INVALID_INPUT', `${label} vượt giới hạn lưu trữ.`)
  return result
}
export const parse = (value, fallback = []) => {
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}
export const normalizePhone = (value) => value.replace(/\D/g, '').replace(/^84/, '0')
export const emailAddress = (value) => {
  const email = text(value, 'Email', 0, 254).toLowerCase()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    fail(422, 'INVALID_INPUT', 'Địa chỉ email không hợp lệ.')
  return email
}
export const channelIds = [
  'shopee',
  'lazada',
  'tiktok',
  'zalo',
  'whatsapp',
  'instagram',
  'messenger',
  'telegram',
  'livechat',
  'email',
]
export const priorities = ['low', 'normal', 'high', 'urgent']
export const orderTransitions = {
  draft: ['confirmed', 'cancelled'],
  confirmed: ['packing', 'cancelled'],
  packing: ['cancelled'],
  shipped: [],
  delivered: [],
  cancelled: [],
  returned: [],
}
export const shipmentTransitions = {
  ready: ['in_transit', 'cancelled'],
  in_transit: ['delivered', 'exception', 'returned'],
  exception: ['in_transit', 'returned'],
  delivered: [],
  returned: [],
  cancelled: [],
}
export const ticketTransitions = {
  open: ['in_progress', 'waiting', 'resolved'],
  in_progress: ['waiting', 'resolved'],
  waiting: ['in_progress', 'resolved'],
  resolved: ['in_progress', 'closed'],
  closed: ['open'],
}
export const slaHours = { urgent: 2, high: 4, normal: 24, low: 48 }
export const avatarColors = ['#dedcf5', '#d8e8df', '#f0dfd7', '#dce5f3', '#ead9e1', '#dce7d5']
