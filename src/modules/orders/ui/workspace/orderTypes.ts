import type { InventorySalesOrder } from '../../../inventory/types'

export type SalesAction = 'confirm' | 'cancel' | 'fulfill' | 'return'

export type OrderStatus = InventorySalesOrder['status']
