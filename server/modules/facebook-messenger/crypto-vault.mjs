import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { hasAdminCapabilityAsync } from '../../access-control.mjs'
import { DomainError } from '../../database.mjs'

export const graphVersionPattern = /^v\d+\.\d+$/

export const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export const requireFacebookAdmin = async (asyncDb, actor) => {
  if (!(await hasAdminCapabilityAsync(asyncDb, actor, 'integrations.manage')))
    fail(403, 'FORBIDDEN', 'Chỉ owner/admin có thể quản lý kết nối Facebook.')
}

export const isRecord = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const keyFromBase64 = (value) => {
  if (typeof value !== 'string') return null
  const key = Buffer.from(value, 'base64')
  return key.length === 32 && key.toString('base64') === value ? key : null
}

export const cleanId = (value, label) => {
  if (typeof value !== 'string' || !/^\d{1,30}$/.test(value.trim()))
    fail(422, 'FACEBOOK_INVALID_ID', `${label} không hợp lệ.`)
  return value.trim()
}

export const cleanText = (value, label, max = 500) => {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > max ||
    [...value].some((character) => {
      const code = character.charCodeAt(0)
      return (code < 32 && ![9, 10, 13].includes(code)) || code === 127
    })
  )
    fail(422, 'FACEBOOK_INVALID_INPUT', `${label} không hợp lệ.`)
  return value.trim()
}

export const cleanOpenerOrigin = (value) => {
  let origin
  try {
    origin = new URL(value)
  } catch {
    fail(400, 'FACEBOOK_OAUTH_ORIGIN_INVALID', 'Nguồn giao diện kết nối Facebook không hợp lệ.')
  }
  const isLocalHttp =
    origin.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)
  if (
    origin.origin !== value ||
    (origin.protocol !== 'https:' && !isLocalHttp) ||
    origin.username ||
    origin.password
  )
    fail(400, 'FACEBOOK_OAUTH_ORIGIN_INVALID', 'Nguồn giao diện kết nối Facebook không hợp lệ.')
  return origin.origin
}

export function createFacebookVault(encryptionKey) {
  const key = keyFromBase64(encryptionKey)
  const requireEncryption = () => {
    if (!key)
      fail(503, 'FACEBOOK_STORAGE_NOT_CONFIGURED', 'Máy chủ chưa cấu hình khóa mã hóa tích hợp.')
  }
  const encrypt = (aad, value) => {
    requireEncryption()
    const nonce = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, nonce)
    cipher.setAAD(Buffer.from(aad))
    const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
    return {
      ciphertext: ciphertext.toString('base64'),
      nonce: nonce.toString('base64'),
      authTag: cipher.getAuthTag().toString('base64'),
    }
  }
  const decrypt = (aad, row, code, message) => {
    requireEncryption()
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(row.nonce, 'base64'))
      decipher.setAAD(Buffer.from(aad))
      decipher.setAuthTag(Buffer.from(row.auth_tag, 'base64'))
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(row.ciphertext, 'base64')),
        decipher.final(),
      ]).toString('utf8')
      const credentials = JSON.parse(plaintext)
      if (!isRecord(credentials)) throw new Error('Invalid encrypted payload')
      return credentials
    } catch {
      fail(500, code, message)
    }
  }
  return { key, requireEncryption, encrypt, decrypt }
}
