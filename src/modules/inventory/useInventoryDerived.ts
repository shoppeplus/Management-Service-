import { useMemo } from 'react'
import { normalizeSearch } from '../../lib/operationDomain'
import type { InventorySnapshot } from './types'

export function useInventoryDerived(
  data: InventorySnapshot | null,
  filters: {
    warehouseFilter: string
    categoryFilter: string
    search: string
    from: string
    to: string
  },
  t: (vi: string, en: string) => string,
) {
  const { warehouseFilter, categoryFilter, search, from, to } = filters
  const skus = useMemo(
    () =>
      data?.skus.filter(
        (sku) =>
          (!categoryFilter || sku.category === categoryFilter) &&
          (!search || normalizeSearch(`${sku.name} ${sku.sku}`).includes(normalizeSearch(search))),
      ) ?? [],
    [data, categoryFilter, search],
  )
  const skuIds = useMemo(() => new Set(skus.map((sku) => sku.id)), [skus])
  const balances =
    data?.balances.filter(
      (balance) =>
        (!warehouseFilter || balance.warehouseId === warehouseFilter) && skuIds.has(balance.skuId),
    ) ?? []
  const inPeriod = (stamp: string) =>
    (!from || stamp.slice(0, 10) >= from) && (!to || stamp.slice(0, 10) <= to)
  const ledger =
    data?.ledger.filter(
      (entry) =>
        (!warehouseFilter || entry.warehouseId === warehouseFilter) &&
        skuIds.has(entry.skuId) &&
        inPeriod(entry.createdAt),
    ) ?? []
  const documents =
    data?.documents.filter(
      (document) =>
        (!warehouseFilter ||
          document.warehouseId === warehouseFilter ||
          document.targetWarehouseId === warehouseFilter) &&
        document.lines.some((line) => skuIds.has(line.skuId)) &&
        inPeriod(document.createdAt),
    ) ?? []
  const purchaseOrders =
    data?.purchaseOrders?.filter(
      (purchaseOrder) =>
        (!warehouseFilter || purchaseOrder.warehouseId === warehouseFilter) &&
        purchaseOrder.lines.some((line) => skuIds.has(line.skuId)) &&
        inPeriod(purchaseOrder.createdAt),
    ) ?? []
  const purchaseRequests =
    data?.purchaseRequests.filter(
      (request) =>
        (!warehouseFilter || request.warehouseId === warehouseFilter) &&
        inPeriod(request.createdAt),
    ) ?? []
  const canCreateStandaloneReceipt = ['owner', 'admin'].includes(data?.actor.role ?? '')
  const availableBySku = new Map<string, number>()
  balances.forEach((balance) =>
    availableBySku.set(balance.skuId, (availableBySku.get(balance.skuId) ?? 0) + balance.available),
  )
  const lowSkus = skus.filter(
    (sku) => sku.active && (availableBySku.get(sku.id) ?? 0) <= sku.reorderPoint,
  )
  const expiredReservationCount =
    data?.reservations.filter(
      (row) =>
        ['active', 'partial'].includes(row.status) &&
        row.expiresAt &&
        Date.parse(row.expiresAt) <= Date.now(),
    ).length ?? 0
  const warehouseName = (id: string | null) =>
    data?.warehouses.find((warehouse) => warehouse.id === id)?.name ?? '—'
  const skuName = (id: string) => data?.skus.find((sku) => sku.id === id)?.name ?? id
  const locationName = (id: string | null) =>
    data?.locations.find((location) => location.id === id)?.code ?? t('Mặc định', 'Default')
  const statusName = (status: string) =>
    ({
      draft: t('Nháp', 'Draft'),
      approved: t('Đã duyệt', 'Approved'),
      partial: t('Nhận một phần', 'Partially received'),
      posted: t('Đã ghi sổ', 'Posted'),
      in_transit: t('Đang điều chuyển', 'In transit'),
      received: t('Đã nhận', 'Received'),
      cancelled: t('Đã hủy', 'Cancelled'),
      active: t('Đang giữ', 'Active'),
      released: t('Đã giải phóng', 'Released'),
      expired: t('Đã hết hạn', 'Expired'),
      open: t('Đang mở', 'Open'),
      proposed: t('Đã lập đề xuất', 'Proposed'),
      recorded: t('Đã ghi nhận', 'Recorded'),
      completed: t('Hoàn tất', 'Completed'),
      repairing: t('Đang sửa', 'Repairing'),
      returned: t('Đã trả khách', 'Returned to customer'),
      rejected: t('Từ chối', 'Rejected'),
      in_stock: t('Trong kho', 'In stock'),
      issued: t('Đã xuất', 'Issued'),
      available: t('Khả dụng', 'Available'),
      damaged: t('Hàng lỗi', 'Damaged'),
      warranty: t('Bảo hành', 'Warranty'),
    })[status] ?? status
  const typeName = (type: string) =>
    ({
      receipt: t('Nhập', 'Receipt'),
      issue: t('Xuất', 'Issue'),
      transfer: t('Điều chuyển', 'Transfer'),
      adjustment: t('Điều chỉnh', 'Adjustment'),
      transfer_dispatch: t('Xuất điều chuyển', 'Transfer dispatch'),
      transfer_receive: t('Nhận điều chuyển', 'Transfer receipt'),
      count_adjustment: t('Chênh lệch kiểm kê', 'Count variance'),
      quality_reclassify: t('Phân loại tồn', 'Stock classification'),
      reserved: t('Giữ hàng', 'Reservation'),
      released: t('Giải phóng hàng giữ', 'Reservation released'),
      reservation_expired: t('Hết hạn giữ hàng', 'Reservation expired'),
      reservation_consumed: t('Dùng hàng đã giữ', 'Reservation consumed'),
      reservation_opening: t('Số dư giữ đầu kỳ', 'Opening reservation'),
    })[type] ?? type
  const empty = t('Chưa có dữ liệu phù hợp.', 'No matching records.')
  return {
    skus,
    skuIds,
    balances,
    ledger,
    documents,
    purchaseOrders,
    purchaseRequests,
    canCreateStandaloneReceipt,
    availableBySku,
    lowSkus,
    expiredReservationCount,
    warehouseName,
    skuName,
    locationName,
    statusName,
    typeName,
    empty,
    inPeriod,
  }
}
