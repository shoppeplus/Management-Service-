import { pollWhileVisible } from '../../lib/polling'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n'
import { createDemoApi, liveApi } from './api'
import { inboxUpdated } from './inboxEvents'
import type { Change, Feed } from './model'

export function useNotifications(mode: 'demo' | 'live') {
  const { t } = useI18n()
  const [api] = useState(() => (mode === 'live' ? liveApi : createDemoApi()))
  const [feed, setFeed] = useState<Feed>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sequence = useRef(0)
  const writing = useRef(false)
  const invalidate = useCallback(() => {
    sequence.current++
  }, [])
  const load = useCallback(async () => {
    if (writing.current) return false
    const id = ++sequence.current
    try {
      const data = await api.load()
      if (sequence.current === id) {
        setFeed(data)
        setError('')
      }
      return sequence.current === id
    } catch (e) {
      if (sequence.current === id) {
        setFeed(undefined)
        setError(
          e instanceof Error && e.message === '401'
            ? t(
                'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
                'Session expired. Please sign in again.',
              )
            : t(
                'Không tải được thông báo. Kiểm tra kết nối và thử lại.',
                'Unable to load notifications. Check your connection and try again.',
              ),
        )
      }
      return false
    }
  }, [api, t])
  useEffect(() => {
    const stop = pollWhileVisible(load, 60000, mode === 'live' ? inboxUpdated : undefined)
    return () => {
      invalidate()
      stop()
    }
  }, [load, invalidate, mode])
  async function change(action: Change) {
    if (writing.current) return false
    writing.current = true
    const id = ++sequence.current
    setBusy(true)
    try {
      await api.change(action)
      if (id !== sequence.current) return false
      writing.current = false
      return await load()
    } catch {
      setError(
        t(
          'Không lưu được thay đổi thông báo. Vui lòng thử lại.',
          'Unable to save your notification changes. Please retry.',
        ),
      )
      return false
    } finally {
      writing.current = false
      setBusy(false)
    }
  }
  return { feed, load, busy, error, change }
}
