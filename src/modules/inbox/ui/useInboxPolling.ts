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
    let timer: ReturnType<typeof setTimeout> | null = null
    let failureCount = 0
    const schedule = (delay: number) => {
      if (active && !document.hidden) timer = setTimeout(() => void refresh(), delay)
    }
    const refresh = async () => {
      if (!active || inFlight) return
      if (document.hidden) {
        schedule(30000)
        return
      }
      if (pendingMutation.current) {
        schedule(1000)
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
        schedule(Math.min(3000 * 2 ** failureCount, 60000))
      }
    }
    const onVisibilityChange = () => {
      if (document.hidden && timer) clearTimeout(timer)
      if (!document.hidden && active && !inFlight) {
        if (timer) clearTimeout(timer)
        schedule(0)
      }
    }
    schedule(3000)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      active = false
      if (timer) clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [loading, notify, pendingMutation, selectedId, setData, setError, snapshotRevision])
}
