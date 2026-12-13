import { describe, expect, it } from 'vitest'
import { isConfirmedOutgoingMessage } from './reportUtils'

describe('isConfirmedOutgoingMessage', () => {
  it('counts legacy and confirmed outgoing messages as responses', () => {
    expect(isConfirmedOutgoingMessage({ type: 'outgoing' })).toBe(true)
    expect(isConfirmedOutgoingMessage({ type: 'outgoing', deliveryStatus: 'sent' })).toBe(true)
  })

  it('excludes pending and failed outgoing messages from response metrics', () => {
    expect(isConfirmedOutgoingMessage({ type: 'outgoing', deliveryStatus: 'pending' })).toBe(false)
    expect(isConfirmedOutgoingMessage({ type: 'outgoing', deliveryStatus: 'failed' })).toBe(false)
  })
})
