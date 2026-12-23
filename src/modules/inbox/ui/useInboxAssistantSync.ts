import { pollWhileVisible } from '../../../lib/polling'
import { useEffect, useRef, useState } from 'react'
import type { Dispatch, MutableRefObject, SetStateAction } from 'react'
import { AI_ASSISTANT_ENABLED } from '../../../lib/featureFlags'
import { inboxService } from '../../../services/inboxService'
import { inboxAssistantService } from '../service'
import type { Conversation } from '../../../types/inbox'
import type {
  AssistantEscalation,
  AssistantSettings,
  ConversationAssistantSettings,
} from '../types'

type UseInboxAssistantSyncOptions = {
  selected?: Conversation
  mode: 'demo' | 'live'
  notify: (text: string, kind?: 'success' | 'error') => void
  translate: (vietnamese: string, english: string) => string
  setData: Dispatch<SetStateAction<Awaited<ReturnType<typeof inboxService.load>> | null>>
  resolvedEscalationIds: MutableRefObject<Set<string>>
  pendingMutation: MutableRefObject<boolean>
  snapshotRevision: MutableRefObject<number>
}

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Không thể thực hiện thao tác. Vui lòng thử lại.'

export function useInboxAssistantSync({
  selected,
  mode,
  notify,
  translate,
  setData,
  resolvedEscalationIds,
  pendingMutation,
  snapshotRevision,
}: UseInboxAssistantSyncOptions) {
  const [assistantSettings, setAssistantSettings] = useState<AssistantSettings | null>(null)
  const [assistantConversationSettings, setAssistantConversationSettings] =
    useState<ConversationAssistantSettings | null>(null)
  const [assistantEscalations, setAssistantEscalations] = useState<AssistantEscalation[]>([])
  const [assistantSettingsLoading, setAssistantSettingsLoading] = useState(true)
  const [assistantConversationLoading, setAssistantConversationLoading] = useState(false)
  const selectedRef = useRef(selected)
  selectedRef.current = selected
  const selectedId = selected?.id
  const selectedChannel = selected?.channel
  const assistantMode = assistantSettings?.mode

  useEffect(() => {
    if (!AI_ASSISTANT_ENABLED) {
      setAssistantSettingsLoading(false)
      return
    }
    let active = true
    void inboxAssistantService
      .getSettings()
      .then((settings) => {
        if (active) setAssistantSettings(settings)
      })
      .catch((cause: unknown) => {
        if (active) notify(errorText(cause), 'error')
      })
      .finally(() => {
        if (active) setAssistantSettingsLoading(false)
      })
    return () => {
      active = false
    }
  }, [mode, notify])

  useEffect(() => {
    const conversation = selectedRef.current
    if (!AI_ASSISTANT_ENABLED || !conversation) {
      setAssistantConversationSettings(null)
      return
    }
    let active = true
    setAssistantConversationLoading(true)
    void inboxAssistantService
      .getConversationSettings(conversation)
      .then((settings) => {
        if (active) setAssistantConversationSettings(settings)
      })
      .catch((cause: unknown) => {
        if (active) {
          setAssistantConversationSettings(null)
          notify(errorText(cause), 'error')
        }
      })
      .finally(() => {
        if (active) setAssistantConversationLoading(false)
      })
    return () => {
      active = false
    }
  }, [assistantMode, mode, notify, selectedChannel, selectedId])

  useEffect(() => {
    if (!AI_ASSISTANT_ENABLED || mode !== 'live' || assistantMode !== 'auto_reply') return
    let active = true
    let timer: ReturnType<typeof setTimeout> | null = null
    let inFlight = false
    let failureCount = 0
    const schedule = () => {
      if (!active || document.hidden || inFlight) return
      const delay = Math.min(5000 * 2 ** failureCount, 60000)
      timer = setTimeout(() => void processJobs(), delay)
    }
    const processJobs = async () => {
      if (!active) return
      if (document.hidden || pendingMutation.current) {
        schedule()
        return
      }
      if (inFlight) return
      inFlight = true
      try {
        const result = await inboxAssistantService.processDueJobs()
        if (!active) return
        failureCount = 0
        if (result.escalatedCount > 0) {
          const escalations = await inboxAssistantService.listEscalations()
          setAssistantEscalations(
            escalations.filter((escalation) => !resolvedEscalationIds.current.has(escalation.id)),
          )
          notify(
            translate(
              'Hội thoại đã được chuyển cho Leader tiếp nhận.',
              'A conversation was escalated to its team leader.',
            ),
          )
        }
        if (result.failures.length > 0)
          notify(
            translate(
              `Trả lời tự động chưa gửi được (${result.failures[0].code}).`,
              `An automatic reply failed (${result.failures[0].code}).`,
            ),
            'error',
          )
        if (result.sentCount > 0) {
          snapshotRevision.current += 1
          const refreshed = await inboxService.load()
          if (active) setData(refreshed)
        }
      } catch (cause) {
        failureCount = Math.min(failureCount + 1, 4)
        if (active && failureCount === 1) notify(errorText(cause), 'error')
      } finally {
        inFlight = false
        schedule()
      }
    }
    const onVisibilityChange = () => {
      if (!document.hidden && active) {
        if (timer) clearTimeout(timer)
        schedule()
      }
    }
    schedule()
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      active = false
      if (timer) clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [
    assistantMode,
    mode,
    notify,
    pendingMutation,
    resolvedEscalationIds,
    setData,
    snapshotRevision,
    translate,
  ])

  useEffect(() => {
    if (!AI_ASSISTANT_ENABLED || mode !== 'live') return
    let active = true
    const refreshEscalations = async () => {
      try {
        const escalations = await inboxAssistantService.listEscalations()
        if (active)
          setAssistantEscalations(
            escalations.filter((escalation) => !resolvedEscalationIds.current.has(escalation.id)),
          )
        return true
      } catch (cause) {
        if (active) notify(errorText(cause), 'error')
        return false
      }
    }
    const stop = pollWhileVisible(refreshEscalations, 30000)
    return () => {
      active = false
      stop()
    }
  }, [mode, notify, resolvedEscalationIds])

  return {
    assistantSettings,
    setAssistantSettings,
    assistantConversationSettings,
    setAssistantConversationSettings,
    assistantEscalations,
    setAssistantEscalations,
    assistantSettingsLoading,
    assistantConversationLoading,
  }
}
