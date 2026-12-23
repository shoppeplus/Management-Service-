// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CustomerClassificationBadges } from './CustomerClassification'

afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

describe('customer classification badges', () => {
  it('keeps unrated customers visually quiet and exposes first-inbound time on hover', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T00:00:00.000Z'))
    render(
      <CustomerClassificationBadges
        firstInboundAt="2026-12-07T03:05:00.000Z"
        potentialStatus="unrated"
        windowDays={14}
        compact
      />,
    )

    const newCustomerBadge = screen.getByText('Khách mới')
    expect(newCustomerBadge).toBeTruthy()
    expect(screen.queryByText('Chưa đánh giá')).toBeNull()
    expect(newCustomerBadge.getAttribute('title')).toContain('Khách nhắn lần đầu:')
  })

  it('shows only rated potential statuses', () => {
    render(
      <CustomerClassificationBadges
        firstInboundAt={null}
        potentialStatus="non_potential"
        windowDays={14}
      />,
    )

    expect(screen.getByText('Không tiềm năng')).toBeTruthy()
    expect(screen.queryByText('Chưa đánh giá')).toBeNull()
  })
})
