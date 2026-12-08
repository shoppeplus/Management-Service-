import type { AssistantMode } from '../../types/inboxAssistant'

export const AI_MODE_LABELS: Record<AssistantMode, { vi: string; en: string }> = {
  off: { vi: 'Tắt', en: 'Off' },
  auto_reply: { vi: 'Tự động trả lời', en: 'Auto-reply' },
}
