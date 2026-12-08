import type { OrderStatus } from '../../../types/operations'

export const orderStatuses: OrderStatus[] = [
  'draft',
  'confirmed',
  'packing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
]
