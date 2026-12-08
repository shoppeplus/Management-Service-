import { describe, expect, it } from 'vitest'
import { classifyCustomerTenure } from './customerClassification'

describe('customer tenure classification', () => {
  const now = '2026-12-01T12:00:00.000Z'

  it('classifies under the configured window as new and the exact boundary as existing', () => {
    expect(classifyCustomerTenure('2026-11-17T12:00:00.001Z', now, 14)).toEqual({
      tenure: 'new',
      daysSinceFirstInbound: 13,
    })
    expect(classifyCustomerTenure('2026-11-17T12:00:00.000Z', now, 14)).toEqual({
      tenure: 'existing',
      daysSinceFirstInbound: 14,
    })
  })

  it('returns unknown without inbound history and rejects invalid tenant thresholds', () => {
    expect(classifyCustomerTenure(null, now, 14)).toEqual({
      tenure: 'unknown',
      daysSinceFirstInbound: null,
    })
    expect(() => classifyCustomerTenure(null, now, 0)).toThrow(RangeError)
  })
})
