// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { InboxData } from '../../../types/inbox'
import { inboxService } from '../../../services/inboxService'
import { useInboxPolling } from './useInboxPolling'

vi.mock('../../../services/inboxService', () => ({
  APP_MODE: 'live',
  inboxService: { poll: vi.fn() },
}))

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

function inboxData(): InboxData {
  return {
    customers: [],
    conversations: [],
    agents: [],
    teams: [],
    newCustomerWindowDays: 30,
    cursor: 'known-cursor',
  }
}

describe('useInboxPolling', () => {
  it('updates its cursor but does not set data for an unchanged poll', async () => {
    vi.useFakeTimers()
    vi.mocked(inboxService.poll).mockResolvedValue({
      unchanged: true,
      cursor: 'next-cursor',
    })
    const setData = vi.fn() as Parameters<typeof useInboxPolling>[0]['setData']
    const { unmount } = renderHook(() =>
      useInboxPolling({
        data: inboxData(),
        loading: false,
        selectedId: null,
        pendingMutation: { current: false },
        snapshotRevision: { current: 0 },
        notify: vi.fn(),
        setData,
        setError: vi.fn(),
      }),
    )

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000)
    })

    expect(inboxService.poll).toHaveBeenCalledWith('known-cursor')
    expect(setData).not.toHaveBeenCalled()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000)
    })
    expect(inboxService.poll).toHaveBeenNthCalledWith(2, 'next-cursor')
    expect(setData).not.toHaveBeenCalled()
    unmount()
  })
})
