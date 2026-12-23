import { expect, it } from 'vitest'
import { pageWebhook, parseMessengerInput } from './schema.mjs'

it('validates Messenger input before dispatch', () => {
  const input = { type: 'outgoing', text: ' hello ', attachments: [] }
  expect(parseMessengerInput(input).text).toBe('hello')
  for (const extra of [
    { tenantId: 'other' },
    { type: 'other' },
    { text: ' ' },
    { attachments: 42 },
  ])
    expect(() => parseMessengerInput({ ...input, ...extra })).toThrow()
})
it('accepts page receipts and messages but rejects invalid timestamps and structures', () => {
  const parse = (messaging) =>
    pageWebhook.safeParse({ object: 'page', entry: [{ id: '123', messaging }] })
  expect(
    parse([{ read: { watermark: 123 } }, { timestamp: 123, message: { mid: 'mid', text: 'ok' } }])
      .success,
  ).toBe(true)
  for (const value of [false, [{ timestamp: 9e15 }], [{ message: { mid: 1 } }], [null]])
    expect(parse(value).success).toBe(false)
})
