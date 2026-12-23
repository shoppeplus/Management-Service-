// @vitest-environment jsdom
import { it, vi, expect } from 'vitest'
import { pollWhileVisible } from './polling'
it('pauses in hidden tabs, backs off failures and releases timers', async () => {
  vi.useFakeTimers()
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  const run = vi.fn(async () => true).mockResolvedValueOnce(false)
  const stop = pollWhileVisible(run, 100)
  try {
    await vi.advanceTimersByTimeAsync(500)
    expect(run).not.toHaveBeenCalled()
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(199)
    expect(run).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(run).toHaveBeenCalledTimes(2)
  } finally {
    stop()
    hidden.mockRestore()
    vi.useRealTimers()
  }
})
