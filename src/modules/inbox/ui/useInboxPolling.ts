import { useEffect, useRef } from 'react'
import type { Dispatch, MutableRefObject, SetStateAction } from 'react'
import { APP_MODE, inboxService } from '../../../services/inboxService'
import { notifyInboxUpdated } from '../../../components/notifications/inboxEvents'
import type { Conversation, InboxData, InboxPollResult, InboxUnchanged } from '../../../types/inbox'

type UseInboxPollingOptions = {
  data: InboxData | null
  loading: boolean
  selectedId: string | null
  pendingMutation: MutableRefObject<boolean>
  snapshotRevision: MutableRefObject<number>
  notify: (text: string, kind?: 'success' | 'error') => void
  setData: Dispatch<SetStateAction<InboxData | null>>
  setError: Dispatch<SetStateAction<string>>
}

function sameSelectedConversation(previous: Conversation, refreshed: Conversation) {
  const previousLastMessage = previous.messages[previous.messages.length - 1]
  const refreshedLastMessage = refreshed.messages[refreshed.messages.length - 1]
  return (
    previous.lastMessageAt === refreshed.lastMessageAt &&
    previous.messages.length === refreshed.messages.length &&
    previousLastMessage?.id === refreshedLastMessage?.id &&
    previousLastMessage?.delivery === refreshedLastMessage?.delivery &&
    previous.messages.every(
      (message, index) => message.deliveryStatus === refreshed.messages[index]?.deliveryStatus,
    ) &&
    previous.status === refreshed.status &&
    previous.unread === refreshed.unread &&
    previous.assigneeId === refreshed.assigneeId &&
    previous.teamId === refreshed.teamId &&
    previous.priority === refreshed.priority &&
    previous.tags.join('|') === refreshed.tags.join('|')
  )
}

function isUnchanged(result: InboxPollResult): result is InboxUnchanged {
  return 'unchanged' in result && result.unchanged
}

function realtimeStreamUrl() {
  const base =
    import.meta.env.VITE_API_BASE_URL ||
    (typeof window === 'undefined' ? '' : `${window.location.origin}/api/v1`)
  return base ? `${base.replace(/\/$/, '')}/realtime/events` : ''
}

function parseEventCursor(event: Event): string | null {
  if (!('data' in event) || typeof event.data !== 'string') return null
  try {
    const parsed = JSON.parse(event.data) as { cursor?: unknown }
    return typeof parsed?.cursor === 'string' ? parsed.cursor : null
  } catch {
    return null
  }
}

export function useInboxPolling({
  data,
  loading,
  selectedId,
  pendingMutation,
  snapshotRevision,
  notify,
  setData,
  setError,
}: UseInboxPollingOptions) {
  const cursor = useRef(data?.cursor || '')

  useEffect(() => {
    if (data?.cursor) cursor.current = data.cursor
  }, [data?.cursor])

  useEffect(() => {
    if (APP_MODE !== 'live' || loading) return
    let active = true
    let inFlight = false
    let queuedRefresh = false
    let timer: ReturnType<typeof setTimeout> | null = null
    let source: EventSource | null = null
    let failureCount = 0
    let reconnectAttempt = 0
    const streamUrl = realtimeStreamUrl()
    const supportsSse = typeof EventSource === 'function' && Boolean(streamUrl)

    const clearTimer = () => {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
    }

    const scheduleFallback = (delay: number) => {
      clearTimer()
      if (active && !document.hidden) timer = setTimeout(() => void refresh(), delay)
    }

    const refresh = async () => {
      if (!active) return
      if (inFlight) {
        queuedRefresh = true
        return
      }
      if (document.hidden) {
        if (!supportsSse) scheduleFallback(30000)
        return
      }
      if (pendingMutation.current) {
        scheduleFallback(1000)
        return
      }
      inFlight = true
      const revision = snapshotRevision.current
      try {
        const result = await inboxService.poll(cursor.current)
        if (!active) return
        if (revision !== snapshotRevision.current || pendingMutation.current) return
        failureCount = 0
        setError('')
        if (isUnchanged(result)) {
          cursor.current = result.cursor
          return
        }
        if (result.cursor && result.cursor !== cursor.current) notifyInboxUpdated()
        cursor.current = result.cursor || cursor.current
        const refreshed = result
        setData((current) => {
          if (!current || !selectedId) return refreshed
          const previousSelected = current.conversations.find((item) => item.id === selectedId)
          const refreshedSelected = refreshed.conversations.find((item) => item.id === selectedId)
          if (
            !previousSelected ||
            !refreshedSelected ||
            !sameSelectedConversation(previousSelected, refreshedSelected)
          )
            return refreshed
          return {
            ...refreshed,
            conversations: refreshed.conversations.map((item) =>
              item.id === selectedId ? previousSelected : item,
            ),
          }
        })
      } catch (cause) {
        failureCount = Math.min(failureCount + 1, 4)
        if (active && failureCount === 1)
          notify(
            cause instanceof Error
              ? cause.message
              : 'Không thể thực hiện thao tác. Vui lòng thử lại.',
            'error',
          )
      } finally {
        inFlight = false
        if (queuedRefresh && active) {
          queuedRefresh = false
          void refresh()
        } else if (!supportsSse) {
          scheduleFallback(Math.min(3000 * 2 ** failureCount, 60000))
        }
      }
    }

    const closeStream = () => {
      if (source) {
        source.close()
        source = null
      }
    }

    const connectStream = () => {
      if (!supportsSse || !active || document.hidden || source) return
      clearTimer()
      const next = new EventSource(streamUrl, { withCredentials: true })
      source = next
      const onStreamEvent = (event: Event) => {
        if (!active || source !== next) return
        reconnectAttempt = 0
        const incomingCursor = parseEventCursor(event)
        if (!incomingCursor || incomingCursor !== cursor.current) void refresh()
      }
      next.addEventListener('ready', onStreamEvent)
      next.addEventListener('inbox.updated', onStreamEvent)
      next.onerror = () => {
        if (!active || source !== next) return
        closeStream()
        reconnectAttempt = Math.min(reconnectAttempt + 1, 5)
        const delay = Math.min(1000 * 2 ** (reconnectAttempt - 1), 30000)
        clearTimer()
        if (!document.hidden) timer = setTimeout(connectStream, delay)
      }
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        clearTimer()
        closeStream()
        return
      }
      if (!active) return
      if (supportsSse) {
        reconnectAttempt = 0
        connectStream()
      } else if (!inFlight) {
        scheduleFallback(0)
      }
    }

    const onOnline = () => {
      if (!active || document.hidden) return
      if (supportsSse) {
        reconnectAttempt = 0
        closeStream()
        connectStream()
      } else if (!inFlight) {
        scheduleFallback(0)
      }
    }

    if (supportsSse) connectStream()
    else scheduleFallback(3000)

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('online', onOnline)
    return () => {
      active = false
      clearTimer()
      closeStream()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('online', onOnline)
    }
  }, [loading, notify, pendingMutation, selectedId, setData, setError, snapshotRevision])
}
