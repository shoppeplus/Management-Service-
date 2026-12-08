import type { Conversation, Customer } from '../../types/inbox'

export interface Props {
  conversation: Conversation
  customer: Customer
  onNotify: (text: string, kind?: 'success' | 'error') => void
  onClose: () => void
}
