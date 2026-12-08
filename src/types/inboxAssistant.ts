import type { Conversation } from './inbox'

export type AssistantMode = 'off' | 'auto_reply'

export interface AssistantSettings {
  mode: AssistantMode
  geminiConfigured: boolean
  knowledgeBase?: string
}

export interface ConversationAssistantSettings {
  mode: AssistantMode
  enabled: boolean
  paused: boolean
  geminiConfigured: boolean
  context: { channel: string; shopId: string | null; sourceUrl?: string | null }
}

export interface AssistantEscalation {
  id: string
  conversationId: string
  category: string
  reason: string
  leaderId: string
  memberId: string | null
  status: 'waiting_leader' | 'waiting_member'
  createdAt: string
}

export interface AssistantControls {
  settings: AssistantSettings | null
  conversationSettings: ConversationAssistantSettings | null
  escalations: AssistantEscalation[]
  loading: boolean
  canConfigure: boolean
  onUpdateSettings: (mode: AssistantMode, knowledgeBase: string) => Promise<void>
  onSetEnabled: (enabled: boolean) => Promise<void>
  onSuggestReply: () => Promise<string>
  onResolveEscalation: (escalationId: string) => Promise<void>
}

export type ConversationForAssistant = Pick<
  Conversation,
  'id' | 'subject' | 'messages' | 'tags' | 'channel' | 'shopId' | 'sourceUrl'
>
