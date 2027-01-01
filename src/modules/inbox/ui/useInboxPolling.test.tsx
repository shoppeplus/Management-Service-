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
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

class MockEventSource {
  static instances: MockEventSource[] = []
  url: string
  options?: EventSourceInit
  closed = false
  onerror: ((this: EventSource, ev: Event) => unknown) | null = null
  private listeners = new Map<string, Set<EventListener>>()
  constructor(url: string, options?: EventSourceInit) {
    this.url = url
    this.options = options
    MockEventSource.instances.push(this)
  }
  addEventListener(type: string, listener: EventListener) {
    const set = this.listeners.get(type) ?? new Set()
    set.add(listener)
    this.listeners.set(type, set)
  }
  emit(type: string, data: unknown) {
    const event = Object.assign(new Event(type), { data: JSON.stringify(data) })
    for (const listener of this.listeners.get(type) ?? []) listener(event)
  }
  triggerError() {
    this.onerror?.call(this as unknown as EventSource, new Event('error'))
  }
  close() {
    this.closed = true
  }
}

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
  it('updates its cursor but does not set data for an unchanged fallback poll when EventSource is absent', async () => {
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

  it('uses SSE push without continuous polling, refreshes notifications, and reconnects on disconnect', async () => {
    vi.useFakeTimers()
    MockEventSource.instances = []
    vi.stubGlobal('EventSource', MockEventSource)
    const onInboxUpdated = vi.fn()
    window.addEventListener('ommi:inbox-updated', onInboxUpdated)
    vi.mocked(inboxService.poll)
      .mockResolvedValueOnce({ ...inboxData(), cursor: 'cursor-2' })
      .mockResolvedValueOnce({ ...inboxData(), cursor: 'cursor-3' })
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

    expect(MockEventSource.instances).toHaveLength(1)
    expect(MockEventSource.instances[0].url).toContain('/api/v1/realtime/events')
    expect(MockEventSource.instances[0].options).toEqual({ withCredentials: true })

    // No continuous 3s polling while SSE stream is active.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(12000)
    })
    expect(inboxService.poll).not.toHaveBeenCalled()

    // Pushing an inbox.updated SSE event immediately fetches delta and notifies badge listeners.
    await act(async () => {
      MockEventSource.instances[0].emit('inbox.updated', { cursor: 'cursor-2' })
      await Promise.resolve()
    })
    expect(inboxService.poll).toHaveBeenCalledWith('known-cursor')
    expect(setData).toHaveBeenCalledTimes(1)
    expect(onInboxUpdated).toHaveBeenCalledTimes(1)

    // Disconnect triggers exponential backoff reconnect and resyncs on ready.
    await act(async () => {
      MockEventSource.instances[0].triggerError()
      await vi.advanceTimersByTimeAsync(1000)
    })
    expect(MockEventSource.instances[0].closed).toBe(true)
    expect(MockEventSource.instances).toHaveLength(2)

    await act(async () => {
      MockEventSource.instances[1].emit('ready', { cursor: 'cursor-3' })
      await Promise.resolve()
    })
    expect(inboxService.poll).toHaveBeenLastCalledWith('cursor-2')
    expect(onInboxUpdated).toHaveBeenCalledTimes(2)

    window.removeEventListener('ommi:inbox-updated', onInboxUpdated)
    unmount()
    expect(MockEventSource.instances[1].closed).toBe(true)
  })
})
