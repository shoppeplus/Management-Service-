// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { it, vi, expect } from 'vitest'
import I18nProvider from '../../../i18n/I18nProvider'
import { createDemoData } from '../../../data/demo'
import type { SendMessageInput } from '../../../types/inbox'
import { useMessageComposerModel } from './useMessageComposerModel'

it('reuses the request ID for a live Messenger draft after a timeout and remount', async () => {
  const conversation = createDemoData().conversations.find(
    (item) => item.channel === 'messenger' && item.status !== 'closed',
  )!
  const onSend = vi
    .fn<(input: SendMessageInput) => Promise<void>>()
    .mockRejectedValueOnce(new Error('timeout'))
    .mockResolvedValue(undefined)
  const show = () =>
    renderHook(
      () =>
        useMessageComposerModel({
          conversation,
          mode: 'live',
          onSend,
          busy: false,
          canManage: true,
          canMessage: true,
          canCreateQuote: false,
          canTagQuickTags: false,
          onNotify: vi.fn(),
          onCreateQuote: vi.fn(),
          onUpdateConversation: vi.fn(),
          assistantSuggestion: null,
          onAssistantSuggestionUsed: vi.fn(),
        }),
      {
        wrapper: ({ children }) => (
          <MemoryRouter>
            <I18nProvider>{children}</I18nProvider>
          </MemoryRouter>
        ),
      },
    )
  const first = show()
  act(() => first.result.current.setText('Test message'))
  await act(() => first.result.current.send())
  first.unmount()
  const again = show()
  try {
    await act(() => again.result.current.send())
    act(() => again.result.current.setText('Test message'))
    await act(() => again.result.current.send())
    const keys = onSend.mock.calls.map(([payload]) => payload.requestId)
    expect(keys).toHaveLength(3)
    expect(keys[0]).toBeTruthy()
    expect(keys[1]).toBe(keys[0])
    expect(keys[2]).not.toBe(keys[0])
  } finally {
    again.unmount()
    sessionStorage.clear()
  }
})
