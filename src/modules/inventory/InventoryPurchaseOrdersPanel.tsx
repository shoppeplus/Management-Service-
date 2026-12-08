import { ClipboardList, Plus } from 'lucide-react'
import { dateTime, money } from '../../lib/operationDomain'
import { Panel, Table } from './ui/InventoryPrimitives'
import type { useInventoryDerived } from './useInventoryDerived'
import type { useInventoryPageController } from './useInventoryPageController'

type Controller = ReturnType<typeof useInventoryPageController>
type Derived = ReturnType<typeof useInventoryDerived>

export function PurchaseOrdersPanel({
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
    tab,
    busy,
    loading,
    inventoryEnabled,
    setRestockRequestCreateOpen,
    setRestockRequestForOrder,
    setPurchaseOrderCreateOpen,
    setPurchaseOrderReceive,
    setTab,
    execute,
  } = controller
  const {
    purchaseRequests,
    purchaseOrders,
    empty,
    warehouseName,
    skuName,
    locationName,
    statusName,
  } = derived
  const can = (action: string) => Boolean(data?.permissions.includes(action))
  if (!data) return null
  return (
    <>
      {tab === 'purchaseOrders' && (
        <Panel
          title={t('Đơn mua hàng và tiến độ nhận', 'Purchase orders and receiving progress')}
          action={
            <div className="inv-actions">
              {can('purchaseRequest.create') && (
                <button
                  className="button button-secondary"
                  disabled={busy || loading || !inventoryEnabled}
                  onClick={() => setRestockRequestCreateOpen(true)}
                >
                  <ClipboardList size={14} />
                  {t('Tạo yêu cầu nhập hàng', 'Create restock request')}
                </button>
              )}
              {can('purchaseOrder.create') && (
                <button
                  className="button button-secondary"
                  disabled={busy || loading || !inventoryEnabled}
                  onClick={() => {
                    setRestockRequestForOrder(null)
                    setPurchaseOrderCreateOpen(true)
                  }}
                >
                  <Plus size={14} />
                  {t('Tạo đơn mua', 'Create purchase order')}
                </button>
              )}
            </div>
          }
        >
          <p className="inv-note inv-panel-note">
            {t(
              'Số lượng đã nhận chỉ tăng sau khi phiếu nhận được ghi sổ. Có thể nhận nhiều đợt; số đang chờ ghi sổ được giữ riêng để tránh nhận vượt đơn.',
              'Received quantities increase only after the receiving document is posted. Orders can be received in parts; pending receipts are tracked separately to prevent over-receiving.',
            )}
          </p>
          {can('purchaseRequest.read') && (
            <>
              <h3>{t('Yêu cầu bổ sung hàng', 'Restock requests')}</h3>
              <Table
                columns={[
                  t('Yêu cầu', 'Request'),
                  t('Kho', 'Warehouse'),
                  t('Sản phẩm cần bổ sung', 'Requested items'),
                  t('Trạng thái', 'Status'),
                  t('Thao tác', 'Actions'),
                ]}
                empty={!purchaseRequests.length ? empty : undefined}
              >
                {purchaseRequests.map((request) => (
                  <tr key={request.id}>
                    <td>
                      <strong>{request.number}</strong>
                      <small>
                        {request.sourceReference ||
                          request.note ||
                          t('Không có tham chiếu', 'No reference')}
                      </small>
                      <small>{dateTime(request.createdAt, locale)}</small>
                    </td>
                    <td>{warehouseName(request.warehouseId)}</td>
                    <td>
                      {request.lines.map((line) => (
                        <div key={line.id}>
                          <strong>{skuName(line.skuId)}</strong>
                          <small>
                            {t('Cần bổ sung', 'Requested')}: {line.requestedQuantity}
                          </small>
                        </div>
                      ))}
                    </td>
                    <td>
                      <span className={`inv-tag inv-tag-${request.status}`}>
                        {statusName(request.status)}
                      </span>
                      {request.purchaseOrderNumber && (
                        <small>
                          {t('Đơn mua', 'Purchase order')}: {request.purchaseOrderNumber}
                        </small>
                      )}
                    </td>
                    <td>
                      {request.status === 'open' &&
                        can('purchaseRequest.manage') &&
                        can('purchaseOrder.create') && (
                          <button
                            className="button button-primary"
                            disabled={busy || loading || !inventoryEnabled}
                            onClick={() => {
                              setRestockRequestForOrder(request)
                              setPurchaseOrderCreateOpen(true)
                            }}
                          >
                            {t('Lập đề xuất mua', 'Prepare purchase order')}
                          </button>
                        )}
                    </td>
                  </tr>
                ))}
              </Table>
            </>
          )}
          <Table
            columns={[
              t('Đơn mua / nhà cung cấp', 'Order / supplier'),
              t('Kho', 'Warehouse'),
              t('Trạng thái', 'Status'),
              t(
                'Hàng hóa · đặt / đã nhận / chờ ghi sổ / còn lại',
                'Items · ordered / received / pending / outstanding',
              ),
              t('Giá trị đặt', 'Ordered value'),
              t('Thao tác', 'Actions'),
            ]}
            empty={!purchaseOrders.length ? empty : undefined}
          >
            {purchaseOrders.map((purchaseOrder) => {
              const pendingDocuments = data.documents.filter(
                (document) =>
                  document.purchaseOrderId === purchaseOrder.id &&
                  ['draft', 'approved'].includes(document.status),
              )
              const canReceive = purchaseOrder.lines.some(
                (line) => line.quantity - line.receivedQuantity - line.pendingReceiptQuantity > 0,
              )
              return (
                <tr key={purchaseOrder.id}>
                  <td>
                    <strong>{purchaseOrder.number}</strong>
                    <small>
                      {data.suppliers.find((supplier) => supplier.id === purchaseOrder.supplierId)
                        ?.name ?? purchaseOrder.supplierId}
                      {purchaseOrder.reference ? ` · ${purchaseOrder.reference}` : ''}
                    </small>
                    <small>{dateTime(purchaseOrder.createdAt, locale)}</small>
                  </td>
                  <td>{warehouseName(purchaseOrder.warehouseId)}</td>
                  <td>
                    <span className={`inv-tag inv-tag-${purchaseOrder.status}`}>
                      {statusName(purchaseOrder.status)}
                    </span>
                  </td>
                  <td>
                    {purchaseOrder.lines.map((line) => (
                      <div key={line.id}>
                        <strong>{skuName(line.skuId)}</strong>
                        <small>
                          {locationName(line.locationId)} · {line.quantity} /{' '}
                          {line.receivedQuantity} / {line.pendingReceiptQuantity} /{' '}
                          {line.outstandingQuantity}
                        </small>
                      </div>
                    ))}
                  </td>
                  <td>
                    {money(
                      purchaseOrder.lines.reduce(
                        (total, line) => total + line.quantity * line.unitCost,
                        0,
                      ),
                      locale,
                    )}
                  </td>
                  <td>
                    <div className="inv-actions">
                      {purchaseOrder.status === 'draft' && can('purchaseOrder.approve') && (
                        <button
                          className="button button-secondary"
                          disabled={busy || loading || !inventoryEnabled}
                          onClick={() => execute('purchaseOrder.approve', purchaseOrder.id)}
                        >
                          {t('Duyệt đơn', 'Approve order')}
                        </button>
                      )}
                      {['approved', 'partial'].includes(purchaseOrder.status) &&
                        can('purchaseOrder.receive') && (
                          <button
                            className="button button-primary"
                            disabled={busy || loading || !inventoryEnabled || !canReceive}
                            onClick={() => setPurchaseOrderReceive(purchaseOrder)}
                          >
                            {t('Nhận theo đơn', 'Receive order')}
                          </button>
                        )}
                      {['draft', 'approved'].includes(purchaseOrder.status) &&
                        can('purchaseOrder.cancel') && (
                          <button
                            className="button button-secondary"
                            disabled={
                              busy || loading || !inventoryEnabled || pendingDocuments.length > 0
                            }
                            onClick={() => execute('purchaseOrder.cancel', purchaseOrder.id)}
                          >
                            {t('Hủy đơn', 'Cancel order')}
                          </button>
                        )}
                      {purchaseOrder.receiptDocumentIds.length > 0 && (
                        <button
                          className="inv-text-button"
                          disabled={busy || loading}
                          onClick={() => setTab('documents')}
                        >
                          {t('Xem phiếu nhận', 'View receiving documents')}
                        </button>
                      )}
                    </div>
                    {pendingDocuments.length > 0 && (
                      <small>
                        {t(
                          'Có phiếu nhận đang chờ xử lý; hủy phiếu trước khi hủy đơn.',
                          'Receiving documents are pending; cancel them before cancelling the order.',
                        )}
                      </small>
                    )}
                  </td>
                </tr>
              )
            })}
          </Table>
        </Panel>
      )}
    </>
  )
}
