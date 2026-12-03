import { describe, expect, it } from 'vitest'
import { periodEndFor, periodStartFor, shiftPeriod } from './domain'

describe('leader plan periods', () => {
  it('uses Monday-based weeks and calendar month boundaries', () => {
    expect(periodStartFor('week', new Date('2026-12-01T10:00:00.000Z'))).toBe('2026-11-30')
    expect(periodEndFor('week', '2026-11-30')).toBe('2026-12-06')
    expect(periodStartFor('month', new Date('2026-12-01T10:00:00.000Z'))).toBe('2026-12-01')
    expect(periodEndFor('month', '2026-12-01')).toBe('2026-12-31')
  })

  it('moves periods across month and year boundaries', () => {
    expect(shiftPeriod('week', '2026-12-28', 1)).toBe('2027-01-04')
    expect(shiftPeriod('month', '2026-12-01', 1)).toBe('2027-01-01')
  })
})
