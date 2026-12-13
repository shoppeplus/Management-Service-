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
    vi: 'Tồn kho & vị trí kệ',
    en: 'Stock & Shelves',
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
    vi: 'Phiếu kho',
    en: 'Stock Documents',
    permissions: [
      'document.create',
      'document.approve',
      'document.post',
      'document.cancel',
      'document.transfer_receive',
    ],
  },
  {
    id: 'fulfillment',
    group: 'operations',
    path: '/inventory/fulfillment',
    vi: 'Đóng gói & hàng hoàn',
    en: 'Fulfillment & Returns',
    permissions: ['salesOrder.fulfill', 'salesOrder.return'],
  },
  {
    id: 'purchasing',
    group: 'operations',
    path: '/inventory/purchasing',
    vi: 'Mua hàng',
    en: 'Purchasing',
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
    vi: 'Kiểm kê & sổ cái',
    en: 'Audit & Ledger',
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
    vi: 'Thiết lập kho',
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
