import { useState, useRef, useEffect } from 'react'
import type { MutableRefObject } from 'react'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'
import { useI18n, translateMessage } from '../i18n'
import { UI_DIALOG } from './navigationClasses'
export type NoticeHandler = (text: string, kind?: 'success' | 'error') => void
type Notice = {
  text: string
  id: number
  kind: 'success' | 'error'
  timer: ReturnType<typeof setTimeout>
}
export function ToastHost({
  notifyRef,
  duration = 6000,
  translate = false,
}: {
  notifyRef: MutableRefObject<NoticeHandler>
  duration?: number
  translate?: boolean
}) {
  const { t, locale } = useI18n()
  const ids = useRef(0)
  const current = useRef<Notice[]>([])
  const [notices, setNotices] = useState<Notice[]>([])
  function dismiss(id: number) {
    const entry = current.current.find((item) => item.id === id)
    if (!entry) return
    clearTimeout(entry.timer)
    current.current = current.current.filter((item) => item !== entry)
    setNotices(current.current)
  }
  useEffect(() => {
    notifyRef.current = (text, kind = 'success') => {
      const id = ++ids.current
      const kept = current.current.filter((item) => item.text !== text).slice(-2)
      for (const item of current.current) if (!kept.includes(item)) clearTimeout(item.timer)
      current.current = [
        ...kept,
        { text, id, kind, timer: setTimeout(() => dismiss(id), duration) },
      ]
      setNotices(current.current)
    }
    return () => {
      notifyRef.current = () => undefined
      for (const item of current.current) clearTimeout(item.timer)
      current.current = []
    }
  }, [notifyRef, duration])
  return (
    <div className={UI_DIALOG.toastContainer} aria-live="polite" aria-atomic="false">
      {notices.map((n) => (
        <div
          key={n.id}
          className={UI_DIALOG.toast(n.kind)}
          role={n.kind === 'error' ? 'alert' : 'status'}
        >
          {n.kind === 'error' ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
          <span>{translate ? translateMessage(n.text, locale) : n.text}</span>
          <button
            className="icon-button"
            aria-label={t('Đóng thông báo', 'Dismiss notification')}
            onClick={() => dismiss(n.id)}
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
