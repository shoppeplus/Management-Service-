import type { Conversation } from '../../types/inbox'

export type AssistantMode = 'off' | 'copilot' | 'auto_reply'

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

export interface AssistantSuggestion {
  conversationId: string
  reply: string
  handoff: boolean
  handoffReason: string
  extraction: {
    phone: string | null
    address: string | null
    items: { productId: string; quantity: number }[]
  }
  context: { channel: string; shopId: string | null; sourceUrl?: string | null }
  products: {
    id: string
    sku: string
    name: string
    category: string
    price: number
    available: number
  }[]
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
  onGenerate: () => Promise<AssistantSuggestion>
}

export type ConversationForAssistant = Pick<
  Conversation,
  'id' | 'subject' | 'messages' | 'tags' | 'channel' | 'shopId' | 'sourceUrl'
>
