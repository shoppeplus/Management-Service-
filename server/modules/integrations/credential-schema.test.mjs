import { expect, it } from 'vitest'
import { parseAuthorization, parseCredentials } from './credential-schema.mjs'

it('validates OAuth fields per provider while allowing server defaults', () => {
  expect(parseAuthorization('tiktokshop', {})).toEqual({})
  for (const input of [
    { scope: 23 },
    { portalMode: 'unknown' },
    { clientKey: [] },
    { appKey: 'wrong provider' },
  ])
    expect(() => parseAuthorization('tiktok', input)).toThrow()
})
it('checks credential shape before merging stored Gemini keys', () => {
  expect(parseCredentials('gemini', { apiKey: '', model: 'flash' }).model).toBe('flash')
  expect(() =>
    parseCredentials('gemini', { apiKey: '', model: 'flash', tenantId: 'other' }),
  ).toThrow()
  expect(() =>
    parseCredentials('tiktokshop', {
      appKey: 'shop',
      appSecret: '',
      accessToken: '',
      refreshTokenExpiresAt: [],
    }),
  ).toThrow()
})
