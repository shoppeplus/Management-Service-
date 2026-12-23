import { z } from 'zod'
import { fail } from './integration-helpers.mjs'

const field = z.string().max(2000)
const token = {
  accessToken: field,
  refreshToken: field.optional(),
}
const expirations = {
  accessTokenExpiresAt: z.string().max(100).optional(),
  refreshTokenExpiresAt: z.string().max(100).optional(),
}
const tiktok = { clientKey: field, clientSecret: field }
const shop = { appKey: field, appSecret: field }
const credentials = {
  gemini: z.strictObject({ apiKey: field, model: field.optional() }),
  shopee: z.strictObject({ partnerId: field, partnerKey: field, shopId: field, ...token }),
  lazada: z.strictObject({
    ...shop,
    ...token,
    region: z.enum(['vn', 'sg', 'my', 'id', 'th', 'ph']).optional(),
  }),
  tiktok: z.strictObject({
    ...tiktok,
    ...token,
    ...expirations,
    openId: field,
    scope: z.string().max(1000).optional(),
  }),
  tiktokshop: z.strictObject({ ...shop, ...token, ...expirations, shopCipher: field.optional() }),
}
const oauth = {
  tiktok: z
    .strictObject({
      ...tiktok,
      scope: z.string().max(1000),
      portalMode: z.enum(['business_api', 'login_kit']),
    })
    .partial(),
  tiktokshop: z.strictObject(shop).partial(),
}

export function parseCredentials(provider, input) {
  const result = credentials[provider].safeParse(input)
  if (result.success) return result.data
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    result.error.issues.some((issue) => issue.code === 'unrecognized_keys')
  )
    fail(400, 'INVALID_FIELDS', 'Thông tin kết nối có trường không được hỗ trợ.')
  fail(422, 'INVALID_CREDENTIAL', 'Thông tin kết nối không hợp lệ.')
}

export function parseAuthorization(provider, input) {
  const result = oauth[provider].safeParse(input)
  if (!result.success) fail(400, 'INVALID_FIELDS', 'Thông tin OAuth không hợp lệ.')
  return result.data
}
