import { Link } from 'react-router-dom'
import { OperationsStateContext } from '../../lib/operationsContext'
import { useContext, useState } from 'react'
import { Modal } from '../../components/shared'
import { dateTime } from '../../lib/operationDomain'
import type { InventorySalesOrder } from '../../types/inventorySales'
import type { useInventoryPageController } from './useInventoryPageController'
import { Panel, Table } from './ui/InventoryPrimitives'
import { INV } from '../../components/inventoryShellClasses'

type Controller = ReturnType<typeof useInventoryPageController>
type Mode = 'fulfill' | 'return'

function serialList(value: string) {
  return value
    .split(/[\n,]/)
    .map((serial) => serial.trim())
    .filter(Boolean)
}

export function InventoryFulfillmentPanel({ controller }: { controller: Controller }) {
  const { data, t, locale, busy, loading, inventoryEnabled, run } = controller
  const operations = useContext(OperationsStateContext)?.data
  const linked = new Map(operations?.orders.map((order) => [order.id, order.status]))
  const [selected, setSelected] = useState<{ order: InventorySalesOrder; mode: Mode } | null>(null)
  const [reason, setReason] = useState('')
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [dispositions, setDispositions] = useState<Record<string, string>>({})
  const [serials, setSerials] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  if (!data) return null
  const can = (action: string) => data.permissions.includes(action)
  const open = (order: InventorySalesOrder, mode: Mode) => {
    setSelected({ order, mode })
    setReason('')
    setFormError('')
    setQuantities(
      Object.fromEntries(
        order.lines.map((line) => [line.id, mode === 'return' ? 0 : line.quantity]),
      ),
    )
    setDispositions(Object.fromEntries(order.lines.map((line) => [line.id, 'restock_good'])))
    setSerials(Object.fromEntries(order.lines.map((line) => [line.id, ''])))
  }
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selected) return
    const lines = selected.order.lines
      .filter((line) => selected.mode === 'fulfill' || (quantities[line.id] ?? 0) > 0)
      .map((line) => ({
        lineId: line.id,
        ...(selected.mode === 'return'
          ? {
              quantity: quantities[line.id] ?? 0,
              disposition: dispositions[line.id] ?? 'restock_good',
            }
          : {}),
        serialNumbers: serialList(serials[line.id] ?? ''),
      }))
    if (selected.mode === 'return' && !lines.length) {
      setFormError(
        t(
          'Nhập số lượng hoàn cho ít nhất một dòng.',
          'Enter a return quantity for at least one line.',
        ),
      )
      return
    }
    if (selected.mode === 'return' && reason.trim().length < 5) {
      setFormError(t('Lý do cần tối thiểu 5 ký tự.', 'Reason must contain at least 5 characters.'))
      return
    }
    try {
      await run(
        selected.mode === 'fulfill' ? 'salesOrder.fulfill' : 'salesOrder.return',
        selected.mode === 'fulfill'
          ? { id: selected.order.id, lines }
          : { id: selected.order.id, reason: reason.trim(), lines },
      )
      setSelected(null)
    } catch {
      setFormError('')
    }
  }
  const orders = data.salesOrders.filter(
    (order) =>
      (can('salesOrder.fulfill') && order.status === 'confirmed') ||
      (can('salesOrder.return') &&
        ['fulfilled', 'returned'].includes(order.status) &&
        order.lines.some((line) => line.returnableQuantity > 0)),
  )

  return (
    <Panel title={t('Đóng gói đơn bán & kiểm định hàng hoàn', 'Sales fulfillment & return QC')}>
      <p className={INV.panelNote}>
        {t(
          'Đơn Pre-order còn thiếu chỉ xuất được khi hàng đã về đủ. Hàng hoàn được phân loại riêng theo từng dòng trước khi đưa lại vào tồn bán.',
          'Pre-orders with shortages can ship when the remaining stock is available. Classify each returned line before restocking.',
        )}
      </p>
      <Table
        layout="operations"
        columns={[
          t('Đơn bán', 'Sales order'),
          t('Khách hàng', 'Customer'),
          t('Hàng & tình trạng', 'Items & status'),
          t('Ngày tạo', 'Created'),
          t('Thao tác', 'Actions'),
        ]}
        empty={
          !orders.length ? t('Không có đơn cần xử lý.', 'No orders need processing.') : undefined
        }
      >
        {orders.map((order) => (
          <tr key={order.id}>
            <td>
              <strong>{order.number}</strong>
              <small>{order.reference || '—'}</small>
            </td>
            <td>{order.customerReference}</td>
            <td>
              {order.lines.map((line) => (
                <div key={line.id}>
                  <strong>{line.name}</strong> · {line.quantity}
                  {line.shortageQuantity ? (
                    <small className={INV.warningText}>
                      {t('Thiếu để đặt trước', 'Pre-order shortage')}: {line.shortageQuantity}
                    </small>
                  ) : null}
                </div>
              ))}
              <small>
                {t('Trạng thái', 'Status')}: {order.status}
              </small>
            </td>
            <td>{dateTime(order.createdAt, locale)}</td>
            <td>
              <div className={INV.actions}>
                {order.status === 'confirmed' && linked.has(order.id) && can('orders.manage') && (
                  <Link to={'/orders?search=' + encodeURIComponent(order.number)}>
                    {t('Mở đơn để đóng gói giao hàng', 'Open order to pack for shipping')}
                  </Link>
                )}
                {order.status === 'confirmed' &&
                  linked.get(order.id) !== 'packing' &&
                  can('salesOrder.fulfill') && (
                    <button
                      className="button button-primary"
                      disabled={busy || loading || !inventoryEnabled}
                      onClick={() => open(order, 'fulfill')}
                    >
                      {linked.has(order.id)
                        ? t('Xuất kho trực tiếp', 'Fulfill directly')
                        : t('Đóng gói / xuất kho', 'Pack & fulfill')}
                    </button>
                  )}
                {['fulfilled', 'returned'].includes(order.status) &&
                  can('salesOrder.return') &&
                  order.lines.some((line) => line.returnableQuantity > 0) && (
                    <button
                      className="button button-secondary"
                      disabled={busy || loading || !inventoryEnabled}
                      onClick={() => open(order, 'return')}
                    >
                      {t('Nhận hàng hoàn & kiểm định', 'Receive return & inspect')}
                    </button>
                  )}
              </div>
            </td>
          </tr>
        ))}
      </Table>
      {selected && (
        <Modal
          title={
            selected.mode === 'fulfill'
              ? `${t('Đóng gói đơn', 'Fulfill order')} · ${selected.order.number}`
              : `${t('Kiểm định hàng hoàn', 'Return QC')} · ${selected.order.number}`
          }
          wide
          onClose={() => setSelected(null)}
        >
          <form className={INV.formPlain} onSubmit={(event) => void submit(event)}>
            {selected.mode === 'return' && (
              <label>
                {t('Lý do hoàn hàng', 'Return reason')}
                <textarea
                  required
                  minLength={5}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
            )}
            <div className={INV.tableScroll}>
              <table className={INV.table}>
                <thead>
                  <tr>
                    <th>{t('Sản phẩm', 'Product')}</th>
                    <th>
                      {t(
                        selected.mode === 'return' ? 'Số lượng hoàn' : 'Số lượng xuất',
                        selected.mode === 'return' ? 'Return quantity' : 'Fulfill quantity',
                      )}
                    </th>
                    {selected.mode === 'return' && <th>{t('Phân loại QC', 'QC disposition')}</th>}
                    <th>{t('Serial (mỗi dòng một mã)', 'Serials (one per line)')}</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.order.lines.map((line) => (
                    <tr key={line.id}>
                      <td>
                        <strong>{line.name}</strong>
                        <small>{line.sku}</small>
                      </td>
                      <td>
                        {selected.mode === 'return' ? (
                          <input
                            type="number"
                            min={0}
                            max={line.returnableQuantity}
                            value={quantities[line.id] ?? 0}
                            onChange={(event) =>
                              setQuantities((current) => ({
                                ...current,
                                [line.id]: Number(event.target.value),
                              }))
                            }
                          />
                        ) : (
                          line.quantity
                        )}
                      </td>
                      {selected.mode === 'return' && (
                        <td>
                          <select
                            value={dispositions[line.id] ?? 'restock_good'}
                            onChange={(event) =>
                              setDispositions((current) => ({
                                ...current,
                                [line.id]: event.target.value,
                              }))
                            }
                          >
                            <option value="restock_good">
                              {t('Hàng tốt — nhập tồn bán', 'Good — restock')}
                            </option>
                            <option value="damaged">
                              {t('Hàng hỏng — khóa bán', 'Damaged — quarantine')}
                            </option>
                            <option value="warranty_hold">
                              {t('Chờ bảo hành', 'Warranty hold')}
                            </option>
                          </select>
                        </td>
                      )}
                      <td>
                        <textarea
                          aria-label={`${t('Serial', 'Serial')} ${line.sku}`}
                          value={serials[line.id] ?? ''}
                          onChange={(event) =>
                            setSerials((current) => ({ ...current, [line.id]: event.target.value }))
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {formError && (
              <p className={INV.formError} role="alert">
                {formError}
              </p>
            )}
            <div className={INV.formActions}>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setSelected(null)}
              >
                {t('Đóng', 'Close')}
              </button>
              <button type="submit" className="button button-primary" disabled={busy || loading}>
                {selected.mode === 'fulfill'
                  ? t('Xác nhận xuất kho', 'Confirm fulfillment')
                  : t('Ghi nhận hàng hoàn', 'Record returned goods')}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </Panel>
  )
}
