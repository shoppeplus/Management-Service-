import { describe, expect, it } from 'vitest'
import { DomainError } from '../../database.mjs'
import {
  customerClassificationSettingsSchema,
  customerPotentialSchema,
  parseBusinessPayload,
  ticketNoteSchema,
} from './schema.mjs'

describe('customer classification payloads', () => {
  it('accepts only supported potential values and the bounded tenant threshold', () => {
    expect(parseBusinessPayload(customerPotentialSchema, { potentialStatus: 'potential' })).toEqual(
      { potentialStatus: 'potential' },
    )
    expect(
      parseBusinessPayload(customerClassificationSettingsSchema, { newCustomerWindowDays: 14 }),
    ).toEqual({ newCustomerWindowDays: 14 })
  })

  it('rejects unknown fields and thresholds outside 1–365 days', () => {
    expect(() =>
      parseBusinessPayload(customerPotentialSchema, {
        potentialStatus: 'potential',
        tenantId: 'other-tenant',
      }),
    ).toThrow(DomainError)
    expect(() =>
      parseBusinessPayload(customerClassificationSettingsSchema, { newCustomerWindowDays: 0 }),
    ).toThrow(DomainError)
  })

  it('uses the 400 validation contract and accepts ticket notes up to 5,000 characters', () => {
    try {
      parseBusinessPayload(customerPotentialSchema, { unexpected: true })
      throw new Error('Expected invalid business payload to be rejected.')
    } catch (error) {
      expect(error).toMatchObject({ status: 400, code: 'INVALID_FIELDS' })
    }

    expect(parseBusinessPayload(ticketNoteSchema, { text: 'n'.repeat(5000) }).text).toHaveLength(
      5000,
    )
    expect(() => parseBusinessPayload(ticketNoteSchema, { text: 'n'.repeat(5001) })).toThrow(
      DomainError,
    )
  })
})
