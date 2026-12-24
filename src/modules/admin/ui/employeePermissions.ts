export const roles = ['admin', 'manager', 'staff']

export type PermissionGroupKey =
  | 'warehouse'
  | 'catalog'
  | 'documents'
  | 'reservations'
  | 'purchasing'
  | 'stocktake'
  | 'afterSales'
  | 'sales'
  | 'business'
  | 'accounting'
  | 'other'

export const permissionGroups: {
  key: PermissionGroupKey
  vi: string
  en: string
}[] = [
  { key: 'warehouse', vi: 'Kho và vị trí', en: 'Warehouses and locations' },
  { key: 'catalog', vi: 'Sản phẩm và nhà cung cấp', en: 'Products and suppliers' },
  { key: 'documents', vi: 'Chứng từ kho', en: 'Inventory documents' },
  { key: 'reservations', vi: 'Giữ hàng', en: 'Stock reservations' },
  { key: 'purchasing', vi: 'Yêu cầu nhập và đơn mua', en: 'Restock requests and purchase orders' },
  { key: 'stocktake', vi: 'Kiểm kê', en: 'Stocktakes' },
  { key: 'afterSales', vi: 'Bảo hành và chất lượng', en: 'Warranty and quality' },
  { key: 'sales', vi: 'Đơn bán hàng', en: 'Sales orders' },
  { key: 'business', vi: 'Vận hành và chăm sóc khách hàng', en: 'Operations and customer care' },
  { key: 'accounting', vi: 'Kế toán', en: 'Accounting' },
  { key: 'other', vi: 'Quyền khác', en: 'Other permissions' },
]

export const permissionLabels: Record<
  string,
  { group: PermissionGroupKey; vi: string; en: string }
> = {
  'warehouse.create': { group: 'warehouse', vi: 'Tạo kho mới', en: 'Create a warehouse' },
  'warehouse.update': {
    group: 'warehouse',
    vi: 'Chỉnh sửa thông tin kho',
    en: 'Edit warehouse details',
  },
  'location.create': {
    group: 'warehouse',
    vi: 'Tạo vị trí lưu trữ trong kho',
    en: 'Create a storage location',
  },
  'config.update': {
    group: 'warehouse',
    vi: 'Thay đổi cấu hình kho',
    en: 'Change warehouse settings',
  },
  'supplier.create': {
    group: 'catalog',
    vi: 'Thêm nhà cung cấp',
    en: 'Add a supplier',
  },
  'supplier.update': {
    group: 'catalog',
    vi: 'Chỉnh sửa thông tin nhà cung cấp',
    en: 'Edit supplier details',
  },
  'sku.create': { group: 'catalog', vi: 'Thêm sản phẩm', en: 'Add a product' },
  'sku.update': {
    group: 'catalog',
    vi: 'Chỉnh sửa thông tin sản phẩm',
    en: 'Edit product details',
  },
  'sku.import': {
    group: 'catalog',
    vi: 'Nhập danh sách sản phẩm từ tệp',
    en: 'Import products from a file',
  },
  'document.create': {
    group: 'documents',
    vi: 'Lập chứng từ kho',
    en: 'Create an inventory document',
  },
  'document.approve': {
    group: 'documents',
    vi: 'Phê duyệt chứng từ kho',
    en: 'Approve inventory documents',
  },
  'document.post': {
    group: 'documents',
    vi: 'Ghi sổ chứng từ kho',
    en: 'Post inventory documents',
  },
  'document.cancel': {
    group: 'documents',
    vi: 'Hủy chứng từ kho',
    en: 'Cancel inventory documents',
  },
  'document.transfer_receive': {
    group: 'documents',
    vi: 'Xác nhận nhận hàng chuyển từ kho khác',
    en: 'Confirm receipt of an inter-warehouse transfer',
  },
  'reservation.create': {
    group: 'reservations',
    vi: 'Tạo yêu cầu giữ hàng',
    en: 'Reserve stock',
  },
  'reservation.release': {
    group: 'reservations',
    vi: 'Giải phóng hàng đang được giữ',
    en: 'Release reserved stock',
  },
  'purchaseRequest.create': {
    group: 'purchasing',
    vi: 'Tạo yêu cầu nhập hàng trong Kho',
    en: 'Create a restock request in Inventory',
  },
  'purchaseRequest.read': {
    group: 'purchasing',
    vi: 'Xem yêu cầu nhập hàng của mình',
    en: 'View own restock requests',
  },
  'purchaseRequest.manage': {
    group: 'purchasing',
    vi: 'Quản lý yêu cầu nhập hàng',
    en: 'Manage restock requests',
  },
  'purchaseOrder.create': {
    group: 'purchasing',
    vi: 'Tạo đơn mua hàng',
    en: 'Create a purchase order',
  },
  'purchaseOrder.approve': {
    group: 'purchasing',
    vi: 'Phê duyệt đơn mua hàng',
    en: 'Approve purchase orders',
  },
  'purchaseOrder.cancel': {
    group: 'purchasing',
    vi: 'Hủy đơn mua hàng',
    en: 'Cancel purchase orders',
  },
  'purchaseOrder.receive': {
    group: 'purchasing',
    vi: 'Xác nhận nhận hàng mua',
    en: 'Confirm receipt of purchased goods',
  },
  'accounting.read': {
    group: 'accounting',
    vi: 'Xem sổ kế toán và báo cáo tài chính nội bộ',
    en: 'View the ledger and internal financial reports',
  },
  'accounting.post': {
    group: 'accounting',
    vi: 'Ghi sổ và đảo bút toán kế toán',
    en: 'Post and reverse accounting journal entries',
  },
  'count.create': {
    group: 'stocktake',
    vi: 'Tạo đợt kiểm kê',
    en: 'Create a stocktake',
  },
  'count.record': {
    group: 'stocktake',
    vi: 'Ghi nhận số lượng kiểm kê',
    en: 'Record stocktake counts',
  },
  'count.approve': {
    group: 'stocktake',
    vi: 'Phê duyệt kết quả kiểm kê',
    en: 'Approve stocktake results',
  },
  'warranty.create': {
    group: 'afterSales',
    vi: 'Tạo hồ sơ bảo hành',
    en: 'Create a warranty case',
  },
  'warranty.transition': {
    group: 'afterSales',
    vi: 'Cập nhật trạng thái bảo hành',
    en: 'Update warranty case status',
  },
  'quality.reclassify': {
    group: 'afterSales',
    vi: 'Thay đổi phân loại chất lượng hàng',
    en: 'Change stock quality classification',
  },
  'salesOrder.create': {
    group: 'sales',
    vi: 'Tạo đơn bán hàng',
    en: 'Create a sales order',
  },
  'salesOrder.confirm': {
    group: 'sales',
    vi: 'Xác nhận đơn bán hàng',
    en: 'Confirm sales orders',
  },
  'salesOrder.cancel': {
    group: 'sales',
    vi: 'Hủy đơn bán hàng',
    en: 'Cancel sales orders',
  },
  'salesOrder.fulfill': {
    group: 'sales',
    vi: 'Soạn và xuất hàng cho đơn bán',
    en: 'Prepare and ship sales orders',
  },
  'salesOrder.return': {
    group: 'sales',
    vi: 'Tiếp nhận hàng khách trả',
    en: 'Process customer returns',
  },
  'operations.read': {
    group: 'business',
    vi: 'Xem bảng điều hành và báo cáo',
    en: 'View the operations dashboard and reports',
  },
  'inbox.read': {
    group: 'business',
    vi: 'Xem hộp thư và hội thoại',
    en: 'View the inbox and conversations',
  },
  'inbox.manage': {
    group: 'business',
    vi: 'Quản lý hội thoại, người phụ trách và trạng thái',
    en: 'Manage conversations, assignments, and statuses',
  },
  'inbox.message': {
    group: 'business',
    vi: 'Gửi tin nhắn cho khách hàng',
    en: 'Send messages to customers',
  },
  'customers.manage': {
    group: 'business',
    vi: 'Tạo và cập nhật hồ sơ khách hàng',
    en: 'Create and update customer profiles',
  },
  'crm.manage': {
    group: 'business',
    vi: 'Quản lý phân loại và thông tin khách hàng',
    en: 'Manage customer segments and CRM details',
  },
  'orders.manage': {
    group: 'business',
    vi: 'Quản lý đơn hàng',
    en: 'Manage orders',
  },
  'logistics.manage': {
    group: 'business',
    vi: 'Quản lý giao vận',
    en: 'Manage logistics',
  },
  'care.manage': {
    group: 'business',
    vi: 'Quản lý yêu cầu chăm sóc khách hàng',
    en: 'Manage customer care requests',
  },
  'team.read': {
    group: 'other',
    vi: 'Xem cơ cấu nhóm và phạm vi ngành hàng',
    en: 'View team hierarchy and category scopes',
  },
  'team.manage': {
    group: 'other',
    vi: 'Quản lý phân nhóm F1/F2 và phạm vi ngành hàng',
    en: 'Manage F1/F2 team assignments and category scopes',
  },
  'jobs.read': {
    group: 'other',
    vi: 'Xem danh sách công việc',
    en: 'View work jobs',
  },
  'jobs.assign': {
    group: 'other',
    vi: 'Giao công việc toàn doanh nghiệp',
    en: 'Assign tenant-wide jobs',
  },
  'jobs.assign_team': {
    group: 'other',
    vi: 'Giao công việc cho thành viên trong nhóm',
    en: 'Assign jobs to team members',
  },
  'jobs.execute': {
    group: 'other',
    vi: 'Thực hiện và báo cáo tiến độ công việc',
    en: 'Execute and report job progress',
  },
  'integrations.manage': {
    group: 'other',
    vi: 'Quản lý kết nối kênh và khóa tích hợp',
    en: 'Manage channel connections and integration keys',
  },
  'catalog.manage': {
    group: 'catalog',
    vi: 'Quản lý cây danh mục sản phẩm',
    en: 'Manage product category tree',
  },
  'marketIntelligence.read': {
    group: 'other',
    vi: 'Xem phân tích nghiên cứu thị trường AI',
    en: 'View AI market intelligence reports',
  },
  'inboxAssistant.manage': {
    group: 'business',
    vi: 'Cấu hình trợ lý AI Hộp thư',
    en: 'Configure AI Inbox assistant',
  },
  'settings.manage': {
    group: 'other',
    vi: 'Quản lý cài đặt hệ thống doanh nghiệp',
    en: 'Manage organization settings',
  },
  'inventory.import.review': {
    group: 'catalog',
    vi: 'Kiểm duyệt lô nhập sản phẩm từ Excel',
    en: 'Review Excel catalog import batches',
  },
}

export const permissionLabel = (permission: string, t: (vi: string, en: string) => string) => {
  const label = permissionLabels[permission]
  if (label) return t(label.vi, label.en)
  return permission
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toLocaleUpperCase())
}
