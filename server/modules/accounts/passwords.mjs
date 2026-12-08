import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const deriveKey = promisify(scrypt)
const parameters = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const hash = await deriveKey(password, salt, 64, parameters)
  return `scrypt$32768$8$1$${salt.toString('base64')}$${hash.toString('base64')}`
}

export async function verifyPassword(password, encoded) {
  const parts = encoded?.split('$')
  const valid = parts?.length === 6 && parts.slice(0, 4).join('$') === 'scrypt$32768$8$1'
  const salt = valid ? Buffer.from(parts[4], 'base64') : Buffer.alloc(16)
  const expected = valid ? Buffer.from(parts[5], 'base64') : Buffer.alloc(64)
  const hash = await deriveKey(password, salt, 64, parameters)
  return Boolean(valid && expected.length === hash.length && timingSafeEqual(hash, expected))
}
