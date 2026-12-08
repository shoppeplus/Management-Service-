import { dateTime, money } from '../../../../lib/operationDomain'
import type { LiveOrdersWorkspaceViewState } from './useLiveOrdersWorkspaceModel'

export function renderOrdersProductCell(model: LiveOrdersWorkspaceViewState) {
  const { t, locale, data, busy, setOperation, orders, can, statusLabel, warehouseName } = model
  if (!data) return null
  return (
    <tbody>
      {orders.map((order) => (
        <tr key={order.id}>
          <td>
            <strong>{order.number}</strong>
            <small>{dateTime(order.createdAt, locale)}</small>
            {order.reference && <small>{order.reference}</small>}
          </td>
          <td>{order.customerReference}</td>
          <td>{warehouseName(order.warehouseId)}</td>
          <td className="orders-product-cell">
            {order.lines.map((line) => (
              <div key={line.id}>
                <strong>{line.name}</strong>
                <small>
                  {line.sku} · {line.quantity} × {money(line.unitPrice, locale)}
                  {line.returnedQuantity > 0
                    ? ` · ${t('Đã trả', 'Returned')}: ${line.returnedQuantity}`
                    : ''}
                </small>
              </div>
            ))}
          </td>
          <td>
            {money(
              order.lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0),
              locale,
            )}
          </td>
          <td>
            <span className={`ops-badge ops-badge-${order.status}`}>
              <span />
              {statusLabel(order.status)}
            </span>
          </td>
          <td>
            <div className="orders-row-actions">
              {order.status === 'draft' && can('salesOrder.confirm') && (
                <button
                  disabled={busy}
                  onClick={() => setOperation({ id: order.id, kind: 'confirm' })}
                >
                  {t('Xác nhận', 'Confirm')}
                </button>
              )}
              {['draft', 'confirmed'].includes(order.status) && can('salesOrder.cancel') && (
                <button
                  disabled={busy}
                  onClick={() => setOperation({ id: order.id, kind: 'cancel' })}
                >
                  {t('Hủy đơn', 'Cancel')}
                </button>
              )}
              {order.status === 'confirmed' && can('salesOrder.fulfill') && (
                <button
                  disabled={busy}
                  onClick={() => setOperation({ id: order.id, kind: 'fulfill' })}
                >
                  {t('Xuất kho', 'Fulfill')}
                </button>
              )}
              {order.status === 'fulfilled' &&
                order.lines.some((line) => line.returnableQuantity > 0) &&
                can('salesOrder.return') && (
                  <button
                    disabled={busy}
                    onClick={() => setOperation({ id: order.id, kind: 'return' })}
                  >
                    {t('Nhận trả hàng', 'Receive return')}
                  </button>
                )}
              {order.fulfillmentDocumentId && (
                <small className="orders-issue-reference">
                  {t('Phiếu xuất', 'Issue')}:{' '}
                  {data.documents.find((document) => document.id === order.fulfillmentDocumentId)
                    ?.number ?? order.fulfillmentDocumentId}
                </small>
              )}
            </div>
          </td>
        </tr>
      ))}
    </tbody>
  )
}
