import { describe, expect, it } from 'vitest'
import {
  buildPerformanceTrend,
  formatDuration,
  percentageChange,
  previousPeriodRange,
  summarizePerformance,
  summarizePriorityPerformance,
} from './performance'
import type { EmployeeCompletionEvent, EmployeePerformanceJob } from './types'

const range = { from: '2026-12-01', to: '2026-12-07' }

const jobs: EmployeePerformanceJob[] = [
  {
    jobId: 'job-on-time',
    title: 'On time',
    status: 'completed',
    createdAt: '2026-12-01T08:00:00.000Z',
    dueAt: '2026-12-06T23:59:59.999Z',
    priority: 'high',
  },
  {
    jobId: 'job-late',
    title: 'Late',
    status: 'in_progress',
    createdAt: '2026-12-02T08:00:00.000Z',
    dueAt: null,
    priority: null,
  },
  {
    jobId: 'job-outside',
    title: 'Outside range',
    status: 'completed',
    createdAt: '2026-11-30T08:00:00.000Z',
    dueAt: null,
    priority: 'normal',
  },
]

const completions: EmployeeCompletionEvent[] = [
  {
    jobId: 'job-on-time',
    completedAt: '2026-12-02T10:00:00.000Z',
    startedAt: '2026-12-01T08:00:00.000Z',
    durationMs: 26 * 60 * 60 * 1000,
    dueAt: '2026-12-06T23:59:59.999Z',
    priority: 'high',
  },
  {
    jobId: 'job-late',
    completedAt: '2026-12-07T10:00:00.000Z',
    startedAt: '2026-12-02T08:00:00.000Z',
    durationMs: 122 * 60 * 60 * 1000,
    dueAt: '2026-12-06T23:59:59.999Z',
    priority: null,
  },
  {
    jobId: 'job-outside',
    completedAt: '2026-11-30T10:00:00.000Z',
    startedAt: '2026-11-29T08:00:00.000Z',
    durationMs: 26 * 60 * 60 * 1000,
    dueAt: null,
    priority: 'normal',
  },
]

describe('employee performance analytics', () => {
  it('calculates cohort completion, audited deadline outcomes, and processing durations', () => {
    expect(summarizePerformance(jobs, completions, range)).toEqual({
      assigned: 2,
      completed: 1,
      completionRate: 50,
      completedEvents: 2,
      deadlineEvents: 2,
      onTime: 1,
      late: 1,
      onTimeRate: 50,
      averageDurationMs: 74 * 60 * 60 * 1000,
      fastestDurationMs: 26 * 60 * 60 * 1000,
      longestDurationMs: 122 * 60 * 60 * 1000,
    })
  })

  it('compares equal adjacent periods and groups missing priority as unclassified', () => {
    const previous = previousPeriodRange(range)
    expect(previous).toEqual({ from: '2026-11-24', to: '2026-11-30' })
    expect(summarizePriorityPerformance(jobs, range)).toEqual([
      { priority: 'urgent', assigned: 0, completed: 0, completionRate: null },
      { priority: 'high', assigned: 1, completed: 1, completionRate: 100 },
      { priority: 'normal', assigned: 0, completed: 0, completionRate: null },
      { priority: 'low', assigned: 0, completed: 0, completionRate: null },
      { priority: 'unclassified', assigned: 1, completed: 0, completionRate: 0 },
    ])
    expect(percentageChange(60, 50)).toBe(20)
    expect(percentageChange(10, 0)).toBeNull()
  })

  it('builds current and previous trend buckets and formats time durations', () => {
    const trend = buildPerformanceTrend(completions, range, previousPeriodRange(range), 'day', 'en')
    expect(trend.slice(0, 2)).toMatchObject([
      { label: '1 Dec', current: 0, previous: 0 },
      { label: '2 Dec', current: 1, previous: 0 },
    ])
    expect(trend[6]).toMatchObject({ label: '7 Dec', current: 1, previous: 1 })
    expect(formatDuration(90 * 60 * 1000, 'vi')).toBe('1 giờ 30 phút')
    expect(formatDuration(null, 'en')).toBe('—')
  })
})
