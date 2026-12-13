import { AlertTriangle, BadgeCheck, RefreshCw } from 'lucide-react'
import { useMemo } from 'react'
import { useI18n } from '../../i18n'
import { money } from '../../lib/operationDomain'
import { purchaseValue } from '../../lib/purchaseValue'
import type { InventorySnapshot, PurchaseOrder } from '../../types/inventory'

const formatDate = (value: string, locale: string) =>
  new Date(value).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

interface Props {
  snapshot: InventorySnapshot | null
  pendingOrders: PurchaseOrder[]
  loading: boolean
  error: string
  busyOrder: string
  load: () => Promise<void>
  approveOrder: (order: PurchaseOrder) => Promise<void>
}
export default function PurchaseApprovals({
  snapshot,
  pendingOrders,
  loading,
  error,
  busyOrder,
  load,
  approveOrder,
}: Props) {
  const { t, locale } = useI18n()
  const unlinkedDraftReceipts = useMemo(
    () =>
      snapshot?.documents.filter(
        (document) =>
          document.type === 'receipt' &&
          document.status === 'draft' &&
          !document.purchaseOrderId &&
          !document.sourceDocumentId,
      ) ?? [],
    [snapshot],
  )

  const supplierName = (order: PurchaseOrder) =>
    snapshot?.suppliers.find((supplier) => supplier.id === order.supplierId)?.name ??
    order.supplierId
  const warehouseName = (order: PurchaseOrder) =>
    snapshot?.warehouses.find((warehouse) => warehouse.id === order.warehouseId)?.name ??
    order.warehouseId
  const skuName = (id: string) => snapshot?.skus.find((sku) => sku.id === id)?.name ?? id

  return (
    <section
      className="accountant-approvals"
      aria-label={t('Đơn mua chờ duyệt', 'Purchase orders awaiting approval')}
    >
      {unlinkedDraftReceipts.length > 0 && (
        <div className="accountant-receipt-warning" role="note">
          <AlertTriangle size={17} />
          <div>
            <strong>
              {t('Có phiếu nhập nháp không liên kết đơn mua', 'Unlinked draft receipts found')}
            </strong>
            <p>
              {t(
                'Phiếu PN là chứng từ nhập kho, không phải đơn mua để kế toán duyệt. Nếu đây là hàng bổ sung, nhân viên gửi yêu cầu trong Kho để quản lý lập đơn mua; kế toán duyệt đơn đó trước khi kho nhận hàng.',
                'A PN receipt is a stock document, not a purchase order for accounting approval. Staff submit restock requests in Inventory for the manager to prepare a purchase order; accounting approves it before the warehouse receives goods.',
              )}
            </p>
            <ul>
              {unlinkedDraftReceipts.map((document) => (
                <li key={document.id}>
                  {document.number} · {formatDate(document.createdAt, locale)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <div className="accountant-section-heading">
        <div>
          <h2>{t('Đề xuất mua hàng', 'Purchase proposals')}</h2>
          <p>
            {t(
              'Chỉ duyệt sau khi đối chiếu nhà cung cấp, số lượng và đơn giá.',
              'Approve only after checking the supplier, quantities and unit costs.',
            )}
          </p>
        </div>
        <button
          type="button"
          className="accounting-secondary-button"
          onClick={() => void load()}
          disabled={loading || Boolean(busyOrder)}
        >
          <RefreshCw size={14} className={loading ? 'spin' : ''} />
          {t('Làm mới', 'Refresh')}
        </button>
      </div>

      {loading && (
        <p className="accountant-empty">
          {t('Đang tải đề xuất mua hàng…', 'Loading purchase proposals…')}
        </p>
      )}
      {!loading && pendingOrders.length === 0 && !error && (
        <div className="accountant-empty">
          <BadgeCheck size={26} />
          <strong>{t('Không có đơn mua chờ duyệt', 'No purchase orders need review')}</strong>
          <span>
            {t(
              'Nhân viên gửi yêu cầu bổ sung trong Kho → quản lý lập đơn mua → kế toán duyệt trước khi kho nhận hàng.',
              'Staff submit a restock request in Inventory → the manager creates a purchase order → accounting approves before warehouse receipt.',
            )}
          </span>
        </div>
      )}

      {!loading && pendingOrders.length > 0 && (
        <div className="accountant-order-list">
          {pendingOrders.map((order) => {
            const total = purchaseValue(order.lines)
            return (
              <article className="accountant-order-card" key={order.id}>
                <div className="accountant-order-main">
                  <div className="accountant-order-title">
                    <div>
                      <span className="accountant-order-number">{order.number}</span>
                      <span className="accountant-pending-tag">
                        {t('Chờ duyệt', 'Pending review')}
                      </span>
                    </div>
                    <strong>{money(total, locale)}</strong>
                  </div>
                  <div className="accountant-order-meta">
                    <span>
                      <small>{t('Nhà cung cấp', 'Supplier')}</small>
                      {supplierName(order)}
                    </span>
                    <span>
                      <small>{t('Kho nhận', 'Receiving warehouse')}</small>
                      {warehouseName(order)}
                    </span>
                    <span>
                      <small>{t('Ngày lập', 'Created')}</small>
                      {formatDate(order.createdAt, locale)}
                    </span>
                    <span>
                      <small>{t('Số mặt hàng', 'Line items')}</small>
                      {order.lines.length}
                    </span>
                  </div>
                  {order.reference && (
                    <p className="accountant-order-reference">
                      {t('Tham chiếu', 'Reference')}: {order.reference}
                    </p>
                  )}
                  {order.note && <p className="accountant-order-note">{order.note}</p>}
                  <details className="accountant-order-details">
                    <summary>{t('Kiểm tra chi tiết mặt hàng', 'Review line-item details')}</summary>
                    <div className="accountant-line-list">
                      {order.lines.map((line) => (
                        <div key={line.id}>
                          <span>
                            <strong>{skuName(line.skuId)}</strong>
                            <small>
                              {t('Số lượng', 'Quantity')}: {line.quantity}
                            </small>
                          </span>
                          <span>
                            {money(line.unitCost, locale)} × {line.quantity}
                            <strong>{money(purchaseValue([line]), locale)}</strong>
                          </span>
                        </div>
                      ))}
                    </div>
                    <small className="accountant-created-by">
                      {t('Người lập', 'Prepared by')}: {order.createdBy}
                    </small>
                  </details>
                </div>
                <button
                  type="button"
                  className="accountant-approve-button"
                  disabled={Boolean(busyOrder)}
                  onClick={() => void approveOrder(order)}
                >
                  {busyOrder === order.id ? (
                    <RefreshCw size={15} className="spin" />
                  ) : (
                    <BadgeCheck size={16} />
                  )}
                  {busyOrder === order.id
                    ? t('Đang duyệt…', 'Approving…')
                    : t('Duyệt đơn', 'Approve order')}
                </button>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
