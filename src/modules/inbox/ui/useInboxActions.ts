import { useState } from 'react'
import type { Dispatch, MutableRefObject, SetStateAction } from 'react'
import type {
  Conversation,
  ConversationPatch,
  Customer,
  CustomerPatch,
  CustomerPotentialStatus,
  InboxData,
  SendMessageInput,
} from '../../../types/inbox'
import { inboxService } from '../../../services/inboxService'
import { inboxAssistantService } from '../service'
import type { AssistantControls, AssistantSettings } from '../types'
import { useInboxAssistantSync } from './useInboxAssistantSync'

type AssistantSync = ReturnType<typeof useInboxAssistantSync>
type UseInboxActionsOptions = {
  selected?: Conversation
  selectedId: string | null
  customer?: Customer
  mode: 'demo' | 'live'
  canConfigureAssistant: boolean
  translate: (vietnamese: string, english: string) => string
  notify: (text: string, kind?: 'success' | 'error') => void
  setData: Dispatch<SetStateAction<InboxData | null>>
  pendingMutation: MutableRefObject<boolean>
  snapshotRevision: MutableRefObject<number>
  revisions: MutableRefObject<Map<string, number>>
  resolvedEscalationIds: MutableRefObject<Set<string>>
  assistantSync: AssistantSync
}

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Không thể thực hiện thao tác. Vui lòng thử lại.'

export function useInboxActions({
  selected,
  selectedId,
  customer,
  mode,
  canConfigureAssistant,
  translate,
  notify,
  setData,
  pendingMutation,
  snapshotRevision,
  revisions,
  resolvedEscalationIds,
  assistantSync,
}: UseInboxActionsOptions) {
  const [busy, setBusy] = useState(false)
  const replaceConversation = (updated: Conversation) =>
    setData((old) =>
      old
        ? {
            ...old,
            conversations: old.conversations.map((item) =>
              item.id === updated.id ? updated : item,
            ),
          }
        : old,
    )
  const runMutation = async <T>(
    action: () => Promise<T>,
    apply: (result: T) => void,
    success: string,
  ) => {
    if (pendingMutation.current)
      throw new Error('Một thao tác đang được xử lý. Vui lòng thử lại sau.')
    snapshotRevision.current += 1
    pendingMutation.current = true
    setBusy(true)
    try {
      const result = await action()
      apply(result)
      notify(success)
    } catch (cause) {
      notify(errorText(cause), 'error')
      throw cause
    } finally {
      pendingMutation.current = false
      setBusy(false)
    }
  }
  const updateConversation = async (patch: ConversationPatch) => {
    if (!selectedId) return
    revisions.current.set(selectedId, (revisions.current.get(selectedId) || 0) + 1)
    await runMutation(
      () => inboxService.updateConversation(selectedId, patch),
      replaceConversation,
      'Đã cập nhật hội thoại.',
    )
  }
  const updateCustomer = async (patch: CustomerPatch) => {
    if (!customer) return
    await runMutation(
      () => inboxService.updateCustomer(customer.id, patch),
      (updated) =>
        setData((old) =>
          old
            ? {
                ...old,
                customers: old.customers.map((item) => (item.id === updated.id ? updated : item)),
              }
            : old,
        ),
      'Đã lưu thông tin khách hàng.',
    )
  }
  const updateCustomerPotential = async (status: CustomerPotentialStatus) => {
    if (!customer) return
    try {
      await runMutation(
        () => inboxService.updateCustomerPotential(customer.id, status),
        (classification) =>
          setData((old) =>
            old
              ? {
                  ...old,
                  customers: old.customers.map((item) =>
                    item.id === customer.id ? { ...item, ...classification } : item,
                  ),
                }
              : old,
          ),
        'Đã cập nhật đánh giá tiềm năng.',
      )
    } catch {
      // runMutation already surfaced the failure to the user.
    }
  }
  const send = async (input: SendMessageInput) => {
    if (!selectedId) return
    revisions.current.set(selectedId, (revisions.current.get(selectedId) || 0) + 1)
    await runMutation(
      () => inboxService.sendMessage(selectedId, input),
      replaceConversation,
      input.type === 'note'
        ? 'Đã thêm ghi chú nội bộ.'
        : mode === 'demo'
          ? 'Đã gửi tin nhắn Demo trong trình duyệt.'
          : selected?.channel === 'telegram'
            ? translate(
                'Telegram đã xác nhận gửi tin nhắn.',
                'Telegram confirmed the message was sent.',
              )
            : 'API đã tiếp nhận tin nhắn.',
    )
  }
  const updateAssistantSettings = async (
    assistantMode: AssistantSettings['mode'],
    knowledgeBase: string,
  ) => {
    const updated = await inboxAssistantService.updateSettings(assistantMode, knowledgeBase)
    assistantSync.setAssistantSettings(updated)
    notify(translate('Đã lưu cài đặt Trợ lý AI.', 'AI assistant settings saved.'))
  }
  const setAssistantEnabled = async (enabled: boolean) => {
    if (!selected)
      throw new Error(translate('Chưa chọn hội thoại.', 'No conversation is selected.'))
    const updated = await inboxAssistantService.setConversationEnabled(selected, enabled)
    assistantSync.setAssistantConversationSettings(updated)
    notify(
      enabled
        ? translate(
            'Đã bật Trợ lý AI cho hội thoại.',
            'AI assistant enabled for this conversation.',
          )
        : translate(
            'Đã tắt Trợ lý AI cho hội thoại.',
            'AI assistant disabled for this conversation.',
          ),
    )
  }
  const resolveAssistantEscalation = async (escalationId: string) => {
    await inboxAssistantService.resolveEscalation(escalationId)
    resolvedEscalationIds.current.add(escalationId)
    assistantSync.setAssistantEscalations((current) =>
      current.filter((escalation) => escalation.id !== escalationId),
    )
    notify(translate('Đã đánh dấu bàn giao là đã xử lý.', 'Handoff marked as handled.'))
  }
  const assistantControls: AssistantControls = {
    settings: assistantSync.assistantSettings,
    conversationSettings: assistantSync.assistantConversationSettings,
    escalations: assistantSync.assistantEscalations,
    loading: assistantSync.assistantSettingsLoading || assistantSync.assistantConversationLoading,
    canConfigure: canConfigureAssistant,
    onUpdateSettings: updateAssistantSettings,
    onSetEnabled: setAssistantEnabled,
    onSuggestReply: async () => {
      if (!selected)
        throw new Error(translate('Chưa chọn hội thoại.', 'No conversation is selected.'))
      return inboxAssistantService.suggestReply(selected)
    },
    onResolveEscalation: resolveAssistantEscalation,
  }
  return {
    busy,
    assistantControls,
    updateConversation,
    updateCustomer,
    updateCustomerPotential,
    send,
    runMutation,
  }
}
