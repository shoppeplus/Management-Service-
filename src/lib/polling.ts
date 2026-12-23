export function pollWhileVisible(
  run: () => Promise<boolean>,
  interval: number,
  refreshEvent?: string,
) {
  let active = true
  let pending = false
  let requested = false
  let failures = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  const refresh = async () => {
    clearTimeout(timer)
    if (!active || document.hidden) return
    if (pending) {
      requested = true
      return
    }
    pending = true
    try {
      failures = (await run()) ? 0 : Math.min(4, failures + 1)
    } catch {
      failures = Math.min(4, failures + 1)
    } finally {
      pending = false
      if (active && !document.hidden) {
        const delay =
          requested && !failures
            ? 0
            : Math.min(interval * 2 ** failures, Math.max(interval * 2, 60000))
        timer = setTimeout(() => void refresh(), delay)
      }
      requested = false
    }
  }
  void refresh()
  document.addEventListener('visibilitychange', refresh)
  if (refreshEvent) window.addEventListener(refreshEvent, refresh)
  return () => {
    active = false
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', refresh)
    if (refreshEvent) window.removeEventListener(refreshEvent, refresh)
  }
}
