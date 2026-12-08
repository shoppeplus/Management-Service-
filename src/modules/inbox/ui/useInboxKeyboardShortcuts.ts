import { useEffect } from 'react'

export function useInboxKeyboardShortcuts(setDetailsOpen: (open: boolean) => void) {
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return
      if (
        event.key === '/' &&
        !(event.target instanceof HTMLInputElement) &&
        !(event.target instanceof HTMLTextAreaElement) &&
        !(event.target instanceof HTMLSelectElement)
      ) {
        event.preventDefault()
        document.querySelector<HTMLInputElement>('[data-conversation-search]')?.focus()
      }
      if (event.key === 'Escape' && window.innerWidth < 1280) setDetailsOpen(false)
    }
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [setDetailsOpen])
}
