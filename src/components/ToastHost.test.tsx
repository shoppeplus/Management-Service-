// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom'
import { it, expect, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { ToastHost } from './ToastHost'
import I18nProvider from '../i18n/I18nProvider'
it('keeps toast updates local and releases expired timers', () => {
  vi.useFakeTimers()
  const ref: { current: (text: string) => void } = { current: () => undefined }
  const view = vi.fn(() => <ToastHost notifyRef={ref} duration={5000} />)
  const Parent = view
  const ui = render(
    <MemoryRouter>
      <I18nProvider>
        <Parent />
      </I18nProvider>
    </MemoryRouter>,
  )
  try {
    const baseline = vi.getTimerCount()
    act(() => {
      for (let i = 0; i < 20; i++) ref.current('Notice ' + i)
    })
    expect(ui.getAllByRole('status')).toHaveLength(3)
    expect(view).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBeLessThanOrEqual(baseline + 3)
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(ui.queryAllByRole('status')).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(baseline)
  } finally {
    ui.unmount()
    vi.useRealTimers()
  }
})
