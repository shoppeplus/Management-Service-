import { describe, expect, it } from 'vitest'
import { completionPercentage, periodEndFor, periodStartFor, shiftPeriod } from './domain'

describe('employee overview period helpers', () => {
  it('uses Monday-based weeks and calendar-month periods', () => {
    expect(periodStartFor('week', new Date(2026, 11, 1))).toBe('2026-11-30')
    expect(periodStartFor('month', new Date(2026, 11, 1))).toBe('2026-12-01')
    expect(periodEndFor('week', '2026-11-30')).toBe('2026-12-06')
    expect(periodEndFor('month', '2026-12-01')).toBe('2026-12-31')
  })

  it('moves periods across month and year boundaries', () => {
    expect(shiftPeriod('week', '2026-12-28', 1)).toBe('2027-01-04')
    expect(shiftPeriod('month', '2026-12-01', -1)).toBe('2026-11-01')
  })

  it('calculates completion without dividing by zero', () => {
    expect(completionPercentage(2, 3)).toBe(67)
    expect(completionPercentage(0, 0)).toBe(0)
  })
})
