import type { Customer } from '../../../types/inbox'

export interface Props {
  customer?: Pick<Customer, 'name' | 'phone' | 'email' | 'location'>
  conversation?: { id: string }
  initialWarehouseId?: string
  expectedScope?: { tenantId: string; userId: string }
  onSessionExpired?: () => void
  onClose: () => void
  onNotify: (text: string, kind?: 'success' | 'error') => void
}

export const PAGE_SIZE = 24
