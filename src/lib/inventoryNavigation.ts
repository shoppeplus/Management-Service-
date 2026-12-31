export const INVENTORY_PAGES = [
  {
    id: 'overview',
    group: null,
    path: '/inventory',
    vi: 'Tổng quan',
    en: 'Overview',
    permissions: [],
  },
  {
    id: 'stock',
    group: 'operations',
    path: '/inventory/stock',
    vi: 'Tồn kho',
    en: 'Stock',
    permissions: [
      'document.create',
      'document.approve',
      'document.post',
      'quality.reclassify',
      'sku.import',
      'count.record',
    ],
  },
  {
    id: 'documents',
    group: 'operations',
    path: '/inventory/documents',
    vi: 'Nhập / Xuất kho',
    en: 'Stock In / Out',
    permissions: [
      'document.create',
      'document.approve',
      'document.post',
      'document.cancel',
      'document.transfer_receive',
    ],
  },
  {
    id: 'purchasing',
    group: 'operations',
    path: '/inventory/purchasing',
    vi: 'Nhập hàng & Bổ sung',
    en: 'Restock & Purchasing',
    permissions: [
      'purchaseRequest.read',
      'purchaseRequest.create',
      'purchaseRequest.manage',
      'purchaseOrder.create',
      'purchaseOrder.approve',
      'purchaseOrder.receive',
    ],
  },
  {
    id: 'audit',
    group: 'control',
    path: '/inventory/audit',
    vi: 'Kiểm kê & lịch sử',
    en: 'Counts & History',
    permissions: [
      'reservation.create',
      'reservation.release',
      'count.create',
      'count.record',
      'count.approve',
      'warranty.create',
      'warranty.transition',
      'document.post',
    ],
  },
  {
    id: 'fulfillment',
    group: 'control',
    path: '/inventory/fulfillment',
    vi: 'Đóng gói & hoàn hàng',
    en: 'Fulfillment & Returns',
    permissions: ['salesOrder.fulfill', 'salesOrder.return'],
  },
  {
    id: 'channels',
    group: 'control',
    path: '/inventory/channels',
    vi: 'Đồng bộ tồn sàn',
    en: 'Marketplace Sync',
    permissions: ['sku.import', 'document.create'],
  },
  {
    id: 'settings',
    group: 'control',
    path: '/inventory/settings',
    vi: 'Cài đặt kho',
    en: 'Warehouse Settings',
    permissions: [
      'warehouse.create',
      'warehouse.update',
      'location.create',
      'supplier.create',
      'supplier.update',
      'sku.create',
      'sku.update',
      'config.update',
    ],
  },
] as const

export type InventoryPageId = (typeof INVENTORY_PAGES)[number]['id']

export function canAccessInventoryPage(pageId: InventoryPageId, permissions: string[]) {
  const page = INVENTORY_PAGES.find((item) => item.id === pageId)
  if (!page) return false
  if (pageId === 'overview' || pageId === 'stock') return true
  return page.permissions.some((permission) => permissions.includes(permission))
}
