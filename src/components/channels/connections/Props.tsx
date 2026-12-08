import type { InboxData } from '../../../types/inbox'

export interface Props {
  mode: 'demo' | 'live'
  onClose: () => void
  onOpenIntegrations?: () => void
  onSynced: (inbox: InboxData) => void
  onNotify: (text: string, kind?: 'success' | 'error') => void
}
