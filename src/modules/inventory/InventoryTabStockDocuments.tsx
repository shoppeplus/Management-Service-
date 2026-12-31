import { ArrowUpRight } from 'lucide-react'
import { stockLotsPath } from './InventoryWorkspaceRoutes'
import { Link, useSearchParams } from 'react-router-dom'
import { dateTime } from '../../lib/operationDomain'
import { Panel, Table } from './ui/InventoryPrimitives'
import type { useInventoryDerived } from './useInventoryDerived'
import type { useInventoryPageController } from './useInventoryPageController'
import { INV, INV_WS, invTagClass } from '../../components/inventoryShellClasses'

type Controller = ReturnType<typeof useInventoryPageController>
type Derived = ReturnType<typeof useInventoryDerived>

export function StockAndDocumentsPanels({
  controller,
  derived,
}: {
  controller: Controller
  derived: Derived
}) {
  const {
    data,
    t,
    locale,
    panel,
    busy,
    loading,
    inventoryEnabled,
    setQualityChange,
    setSelectedDocument,
    execute,
    run,
  } = controller
  const approveAndPost = async (id: string) => {
    try {
      await run('document.approve', { id })
      await run('document.post', { id })
    } catch {
      // Lỗi đã được controller hiển thị rõ trên thanh thông báo.
    }
  }
  const { balances, warehouseName, locationName, empty, documents, statusName, typeName } = derived
  const can = (action: string) => Boolean(data?.permissions.includes(action))
  const [params, setParams] = useSearchParams()
  const orderId = panel === 'documents' ? params.get('order') : null
  const order = data?.purchaseOrders?.find((item) => item.id === orderId)
  const visibleDocuments = orderId
    ? documents.filter(
        (item) => item.purchaseOrderId === orderId || order?.receiptDocumentIds.includes(item.id),
      )
    : documents
  if (!data) return null
  return (
    <>
      {panel === 'stock' && (
        <>
          <Panel title={t('Tồn theo SKU · kho · vị trí', 'Stock by SKU · warehouse · location')}>
            <Table
              layout="stock"
              columns={[
                t('Hàng hóa', 'Item'),
                t('Kho / vị trí', 'Warehouse / location'),
                t('Thực tế', 'On hand'),
                t('Khả dụng', 'Available'),
                t('Đang giữ', 'Reserved'),
                t('Hàng hỏng', 'Damaged'),
                t('Bảo hành', 'Warranty'),
                t('Số lô', 'Open lots'),
                t('Hạn BH gần nhất', 'Nearest warranty expiry'),
              ]}
              empty={!balances.length ? empty : undefined}
            >
              {balances.map((balance) => {
                const sku = data.skus.find((item) => item.id === balance.skuId)
                const low = balance.available <= (sku?.reorderPoint ?? 0)
                const lotCount =
                  (balance as typeof balance & { lotCount?: number }).lotCount ??
                  balance.lots?.length ??
                  0
                return (
                  <tr key={`${balance.warehouseId}-${balance.locationId}-${balance.skuId}`}>
                    <td>
                      <strong>{sku?.name}</strong>
                      <small>
                        {sku?.sku} · {sku?.unit}
                      </small>
                    </td>
                    <td>
                      {warehouseName(balance.warehouseId)}
                      <small>{locationName(balance.locationId)}</small>
                    </td>
                    <td>{balance.onHand}</td>
                    <td>
                      <strong className={low ? INV.warningText : ''}>{balance.available}</strong>
                      <small
                        className={
                          balance.available <= 0
                            ? 'font-semibold text-[#a82b3e]'
                            : low
                              ? 'font-semibold text-[#946208]'
                              : 'text-[#226e45]'
                        }
                      >
                        {balance.available <= 0
                          ? t('Hết hàng', 'Out of stock')
                          : low
                            ? t('Sắp hết', 'Low stock')
                            : t('Còn hàng', 'In stock')}
                      </small>
                    </td>
                    <td>{balance.reserved}</td>
                    <td>
                      {balance.damaged ?? 0}
                      {can('quality.reclassify') && (
                        <button
                          className={`${INV.cellTextButton} max-[740px]:mt-1 max-[740px]:!min-h-[32px]`}
                          disabled={busy || loading || !inventoryEnabled}
                          onClick={() => setQualityChange(balance)}
                        >
                          {t('Phân loại hàng', 'Classify stock')}
                        </button>
                      )}
                    </td>
                    <td>{balance.warranty ?? 0}</td>
                    <td>
                      <strong>{lotCount}</strong>
                    </td>
                    <td className="inv-stock-expiry">
                      {balance.nearestWarrantyEndsAt
                        ? dateTime(balance.nearestWarrantyEndsAt, locale)
                        : '—'}
                      {lotCount > 0 && (
                        <Link
                          className="flex min-h-[36px] w-fit items-center gap-[5px] text-[13px] font-semibold text-brand-primary hover:underline hover:underline-offset-[3px] max-[740px]:min-h-[44px]"
                          to={{
                            pathname: stockLotsPath,
                            search: new URLSearchParams({
                              sku: balance.skuId,
                              warehouse: balance.warehouseId,
                              location: balance.locationId ?? '',
                            }).toString(),
                          }}
                        >
                          {t('Xem lô FEFO', 'View FEFO lots')}
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </Link>
                      )}
                    </td>
                  </tr>
                )
              })}
            </Table>
          </Panel>
        </>
      )}

      {panel === 'documents' && (
        <Panel
          title={t(
            'Phiếu nhập · xuất · điều chuyển · điều chỉnh',
            'Receipts · issues · transfers · adjustments',
          )}
        >
          {orderId && (
            <div className={INV_WS.receiptFilter}>
              <strong>
                {t('Phiếu nhận', 'Receipts')} · {order?.number ?? orderId} (
                {data.workspace?.total ?? visibleDocuments.length})
              </strong>
              <button
                type="button"
                className={INV.textButton}
                onClick={() => {
                  const next = new URLSearchParams(params)
                  next.delete('order')
                  setParams(next)
                }}
              >
                {t('Bỏ lọc đơn mua', 'Clear purchase order filter')}
              </button>
            </div>
          )}
          <Table
            layout="documents"
            columns={[
              t('Chứng từ', 'Document'),
              t('Kho', 'Warehouse'),
              t('Trạng thái', 'Status'),
              t('Số dòng', 'Lines'),
              t('Ngày tạo', 'Created'),
              t('Thao tác', 'Actions'),
            ]}
            empty={!visibleDocuments.length ? empty : undefined}
          >
            {visibleDocuments.map((document) => (
              <tr key={document.id}>
                <td>
                  <button
                    className={INV.cellTextButton}
                    onClick={() => setSelectedDocument(document)}
                  >
                    {document.number}
                  </button>
                  <small>
                    {typeName(document.type)} · {document.reference || '—'}
                  </small>
                </td>
                <td>
                  {warehouseName(document.warehouseId)}
                  {document.targetWarehouseId && (
                    <small>→ {warehouseName(document.targetWarehouseId)}</small>
                  )}
                </td>
                <td>
                  <span className={invTagClass(document.status)}>
                    {statusName(document.status)}
                  </span>
                </td>
                <td>{document.lines.length}</td>
                <td>{dateTime(document.createdAt, locale)}</td>
                <td>
                  <div className={INV.actions}>
                    {document.status === 'draft' &&
                      can('document.approve') &&
                      can('document.post') && (
                        <button
                          className="button button-primary"
                          disabled={busy || loading || !inventoryEnabled}
                          onClick={() => void approveAndPost(document.id)}
                        >
                          {t('Duyệt & ghi sổ', 'Approve & post')}
                        </button>
                      )}
                    {document.status === 'draft' && can('document.approve') && (
                      <button
                        className="button button-secondary"
                        disabled={busy || loading || !inventoryEnabled}
                        onClick={() => execute('document.approve', document.id)}
                      >
                        {t('Duyệt', 'Approve')}
                      </button>
                    )}
                    {document.status === 'approved' && can('document.post') && (
                      <button
                        className="button button-primary"
                        disabled={busy || loading || !inventoryEnabled}
                        onClick={() => execute('document.post', document.id)}
                      >
                        {t('Ghi sổ', 'Post')}
                      </button>
                    )}
                    {document.status === 'in_transit' && can('document.transfer_receive') && (
                      <button
                        className="button button-primary"
                        disabled={busy || loading || !inventoryEnabled}
                        onClick={() => execute('document.transfer_receive', document.id)}
                      >
                        {t('Nhận hàng', 'Receive')}
                      </button>
                    )}
                    {['draft', 'approved'].includes(document.status) && can('document.cancel') && (
                      <button
                        className="button button-secondary"
                        disabled={busy || loading || !inventoryEnabled}
                        onClick={() => execute('document.cancel', document.id)}
                      >
                        {t('Hủy phiếu', 'Cancel')}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}
    </>
  )
}
