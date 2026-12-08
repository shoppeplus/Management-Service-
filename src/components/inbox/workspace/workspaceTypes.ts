import type {
  Conversation,
  ConversationPatch,
  Customer,
  SendMessageInput,
} from '../../../types/inbox'

import type { AssistantControls } from '../../../types/inboxAssistant'

export interface WorkspaceProps {
  conversation: Conversation
  customer: Customer
  newCustomerWindowDays: number
  detailsOpen: boolean
  busy: boolean
  mode: 'demo' | 'live'
  canManage: boolean
  canMessage: boolean
  canTagQuickTags: boolean
  canCreateQuote: boolean
  assistant: AssistantControls
  onToggleDetails: () => void
  onBack: () => void
  onSelectConversation: (conversationId: string) => void
  onUpdate: (patch: ConversationPatch) => Promise<void>
  onSend: (input: SendMessageInput) => Promise<void>
  onCreateQuote: () => void
  onNotify: (message: string, kind?: 'success' | 'error') => void
}

export interface ConversationHeaderProps extends WorkspaceProps {
  onInsertSuggestion: (text: string) => void
}
