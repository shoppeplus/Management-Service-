import { Link } from 'react-router-dom'
import { dateTime, money } from '../../../../lib/operationDomain'
import { getWarehouseStockAvailability } from '../../../../lib/orderStockStatus'
import { OrderStockBadge } from '../../../../components/OrderStockBadge'
import type { LiveOrdersWorkspaceViewState } from './useLiveOrdersWorkspaceModel'
import { opsBadgeClass } from '../../../../components/operationsClasses'

export function renderOrdersProductCell(model: LiveOrdersWorkspaceViewState) {
  const { t, locale, data, busy, setOperation, orders, can, statusLabel, warehouseName } = model
  if (!data) return null
  const linked = new Map(model.operationsData.orders.map((o) => [o.id, o.status]))
  const ready = new Set(
    model.operationsData.shipments.filter((s) => s.status === 'ready').map((s) => s.orderId),
  )
  const outForDelivery = new Set(
    model.operationsData.shipments
      .filter((s) => s.status === 'in_transit' || s.status === 'exception')
      .map((s) => s.orderId),
  )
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
          <td className="[&>div+div]:mt-[7px]">
            {order.lines.map((line) => {
              const sku = data.skus.find((item) => item.id === line.skuId)
              const stock = getWarehouseStockAvailability(
                data.balances,
                order.warehouseId,
                line.skuId,
                line.locationId,
              )
              const shortage = line.shortageQuantity ?? 0
              return (
                <div key={line.id}>
                  <strong>{line.name}</strong>
                  <small>
                    {line.sku} · {line.quantity} × {money(line.unitPrice, locale)}
                    {line.returnedQuantity > 0
                      ? ` · ${t('Đã trả', 'Returned')}: ${line.returnedQuantity}`
                      : ''}
                  </small>
                  {order.status === 'draft' && (
                    <div>
                      <OrderStockBadge
                        available={stock.available}
                        requested={line.quantity}
                        reorderPoint={sku?.reorderPoint ?? 0}
                        compact
                      />
                    </div>
                  )}
                  {order.status === 'confirmed' && shortage > 0 && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#f6c9a5] bg-[#fff4ea] px-2 py-[2px] text-[10.5px] leading-tight font-semibold text-[#a84909]">
                        {t(
                          `Đã giữ ${Math.max(0, line.quantity - shortage)} · Thiếu ${shortage} (đã báo kho nhập)`,
                          `Reserved ${Math.max(0, line.quantity - shortage)} · Short ${shortage} (restock alerted)`,
                        )}
                      </span>
                      <Link
                        to="/inventory/purchasing"
                        className="text-[11px] font-semibold text-brand-primary hover:underline"
                      >
                        {t('Nhập bổ sung →', 'Restock →')}
                      </Link>
                    </div>
                  )}
                </div>
              )
            })}
          </td>
          <td>
            {money(
              order.lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0),
              locale,
            )}
          </td>
          <td>
            <span className={opsBadgeClass(order.status)}>
              <span />
              {order.status === 'confirmed' && linked.get(order.id) === 'packing'
                ? t('Đang đóng gói', 'Packing')
                : statusLabel(order.status)}
            </span>
          </td>
          <td>
            <div className="flex min-w-[115px] flex-wrap items-center gap-[6px] [&>button]:min-h-[30px] [&>button]:rounded-[6px] [&>button]:border [&>button]:border-[#e3e5ee] [&>button]:bg-white [&>button]:px-[9px] [&>button]:py-[6px] [&>button]:text-[10px] [&>button]:whitespace-nowrap [&>button]:text-[#575d72] [&>button:disabled]:cursor-not-allowed [&>button:disabled]:opacity-55 [&>button:hover:not(:disabled)]:border-[#cfc7ed] [&>button:hover:not(:disabled)]:text-brand-primary">
              {order.status === 'draft' && can('salesOrder.confirm') && (
                <button
                  disabled={busy}
                  onClick={() => setOperation({ id: order.id, kind: 'confirm' })}
                >
                  {t('Xác nhận', 'Confirm')}
                </button>
              )}
              {order.status === 'confirmed' &&
                linked.has(order.id) &&
                linked.get(order.id) !== 'packing' &&
                !order.lines.some((line) => (line.shortageQuantity ?? 0) > 0) &&
                can('orders.manage') && (
                  <button
                    disabled={busy || model.operationsBusy || model.loading}
                    onClick={() => void model.pack(order.id)}
                  >
                    {t('Đóng gói', 'Pack order')}
                  </button>
                )}
              {order.status === 'confirmed' &&
                linked.get(order.id) === 'packing' &&
                can('logistics.manage') && (
                  <Link to={'/logistics?order=' + encodeURIComponent(order.id)}>
                    {t('Vận chuyển', 'Shipping')}
                  </Link>
                )}
              {['draft', 'confirmed'].includes(order.status) &&
                !ready.has(order.id) &&
                can('salesOrder.cancel') && (
                  <button
                    disabled={busy}
                    onClick={() => setOperation({ id: order.id, kind: 'cancel' })}
                  >
                    {t('Hủy đơn', 'Cancel')}
                  </button>
                )}
              {order.status === 'confirmed' &&
                linked.get(order.id) !== 'packing' &&
                can('salesOrder.fulfill') && (
                  <button
                    disabled={busy}
                    onClick={() => setOperation({ id: order.id, kind: 'fulfill' })}
                  >
                    {t('Xuất kho', 'Fulfill')}
                  </button>
                )}
              {order.status === 'fulfilled' &&
                !outForDelivery.has(order.id) &&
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
                <small className="basis-full">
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
