import type { FormEvent } from 'react'
import { useState } from 'react'
import { Package } from 'lucide-react'
import { Modal } from '../../../components/shared'
import { useI18n } from '../../../i18n'

import type { RunCommand } from '../../../types/inventory'
import { InventoryApiError } from '../../../services/inventory'
import type { InventorySnapshot } from '../../../types/inventory'
import type { InventorySalesOrder } from '../../../types/inventorySales'
import { RestockRequestCreateForm } from '../../../components/RestockRequestCreateForm'
import { OrderStockBadge } from '../../../components/OrderStockBadge'
import { notifyInboxUpdated } from '../../../components/notifications/inboxEvents'
import { INV } from '../../../components/inventoryShellClasses'
export function SalesActionForm({
  data,
  order,
  kind,
  run,
  onClose,
}: {
  data: InventorySnapshot
  order: InventorySalesOrder
  kind: 'confirm' | 'cancel' | 'fulfill' | 'return'
  run: RunCommand
  onClose: () => void
}) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [stockInsufficient, setStockInsufficient] = useState(false)
  const [restockOpen, setRestockOpen] = useState(false)
  const returning = kind === 'return'
  const requestedBySku = new Map<string, number>()
  if (kind === 'confirm') {
    for (const line of order.lines)
      requestedBySku.set(line.skuId, (requestedBySku.get(line.skuId) ?? 0) + line.quantity)
  }
  const restockLines = [...requestedBySku].flatMap(([skuId, requestedQuantity]) => {
    const available = data.balances
      .filter((balance) => balance.warehouseId === order.warehouseId && balance.skuId === skuId)
      .reduce((total, balance) => total + balance.available, 0)
    return available < requestedQuantity ? [{ skuId, requestedQuantity }] : []
  })
  const hasShortage = kind === 'confirm' && restockLines.length > 0
  const title = {
    confirm: t('Xác nhận & giữ hàng', 'Confirm & reserve'),
    cancel: t('Hủy đơn bán', 'Cancel sales order'),
    fulfill: t('Xuất kho đơn bán', 'Fulfill sales order'),
    return: t('Nhận hàng trả', 'Receive return'),
  }[kind]
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    setError('')
    setStockInsufficient(false)
    setBusy(true)
    try {
      const lineInputs = order.lines.flatMap((line) => {
        const serialNumbers = String(fields.get(`serial-${line.id}`) ?? '')
          .split(/[\s,;]+/)
          .map((value) => value.trim())
          .filter(Boolean)
        if (returning) {
          const quantity = Number(fields.get(`quantity-${line.id}`) ?? 0)
          return quantity > 0 ? [{ lineId: line.id, quantity, serialNumbers }] : []
        }
        return serialNumbers.length ? [{ lineId: line.id, serialNumbers }] : []
      })
      if (returning && !lineInputs.length)
        throw new Error(
          t(
            'Chọn ít nhất một số lượng trả lớn hơn 0.',
            'Enter at least one positive return quantity.',
          ),
        )
      await run(`salesOrder.${kind}`, {
        id: order.id,
        ...(hasShortage ? { allowPartialShortage: true } : {}),
        ...(['cancel', 'return'].includes(kind)
          ? { reason: String(fields.get('reason') ?? '').trim() }
          : {}),
        ...(['fulfill', 'return'].includes(kind) ? { lines: lineInputs } : {}),
      })
      notifyInboxUpdated()
      onClose()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể lưu nghiệp vụ.', 'Unable to save operation.'),
      )
      setStockInsufficient(
        kind === 'confirm' &&
          data.permissions.includes('purchaseRequest.create') &&
          restockLines.length > 0 &&
          cause instanceof InventoryApiError &&
          (cause.code === 'INSUFFICIENT_STOCK' || cause.code === 'INSUFFICIENT_COMPONENT_STOCK'),
      )
    } finally {
      setBusy(false)
    }
  }
  if (restockOpen) {
    return (
      <RestockRequestCreateForm
        data={data}
        run={run}
        initialRequest={{
          warehouseId: order.warehouseId,
          sourceReference: order.number,
          note: t(
            `Phát sinh do đơn bán ${order.number} không đủ tồn để giữ hàng.`,
            `Requested because sales order ${order.number} could not reserve available stock.`,
          ),
          lines: restockLines,
        }}
        onClose={() => setRestockOpen(false)}
        onCreated={onClose}
      />
    )
  }
  return (
    <Modal
      title={`${title} · ${order.number}`}
      onClose={() => {
        if (!busy) onClose()
      }}
    >
      <form className={INV.form} onSubmit={(event) => void submit(event)}>
        <fieldset disabled={busy}>
          <p>
            {kind === 'confirm'
              ? hasShortage
                ? t(
                    'Một số sản phẩm không đủ tồn kho. Xác nhận sẽ giữ ngay phần tồn hiện có, tự động tạo phiếu yêu cầu nhập bổ sung và thông báo cho người quản kho.',
                    'Some items are short of stock. Confirming will reserve available stock now, create a replenishment request, and notify the warehouse manager.',
                  )
                : t(
                    'Máy chủ sẽ giữ đủ toàn bộ các dòng hàng. Nếu một dòng thiếu hàng, toàn bộ xác nhận sẽ bị hủy.',
                    'The server reserves every line together. If any line is short, the entire confirmation is rolled back.',
                  )
              : kind === 'fulfill'
                ? t(
                    'Lệnh này tạo, duyệt và ghi sổ phiếu xuất bằng lượng đã giữ của đơn bán.',
                    'This creates, approves and posts an issue from the stock reserved for this order.',
                  )
                : returning
                  ? t(
                      'Chỉ nhận lại hàng còn được phép trả, theo phiếu xuất và giá vốn gốc.',
                      'Only remaining returnable quantities can be received against the original issue and carrying value.',
                    )
                  : t(
                      'Hủy đơn sẽ giải phóng lượng hàng còn giữ.',
                      'Cancelling releases the stock still reserved.',
                    )}
          </p>
          {kind === 'confirm' &&
            order.lines.map((line) => {
              const available = data.balances
                .filter(
                  (balance) =>
                    balance.warehouseId === order.warehouseId && balance.skuId === line.skuId,
                )
                .reduce((total, balance) => total + balance.available, 0)
              return (
                <section className={INV.documentLine} key={line.id}>
                  <strong>
                    {line.sku} · {line.name} ({t('Đặt', 'Qty')}: {line.quantity})
                  </strong>
                  <OrderStockBadge available={available} requested={line.quantity} />
                </section>
              )
            })}
          {['fulfill', 'return'].includes(kind) &&
            order.lines.map((line) => {
              const tracked = Boolean(data.skus.find((sku) => sku.id === line.skuId)?.serialTracked)
              return (
                <section className={INV.documentLine} key={line.id}>
                  <strong>
                    {line.sku} · {line.name}
                  </strong>
                  {returning && (
                    <label>
                      <span>
                        {t('Số lượng trả', 'Return quantity')} · {line.sku}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={line.returnableQuantity}
                        step={1}
                        name={`quantity-${line.id}`}
                        defaultValue={0}
                      />
                    </label>
                  )}
                  {tracked && (
                    <label>
                      <span>
                        {t('Serial', 'Serial')} · {line.sku}
                      </span>
                      <textarea
                        required={!returning}
                        name={`serial-${line.id}`}
                        rows={3}
                        placeholder={t('Mỗi serial một dòng', 'One serial per line')}
                        maxLength={50000}
                      />
                    </label>
                  )}
                  {!returning && (
                    <small>
                      {t('Số lượng', 'Quantity')}: {line.quantity}
                    </small>
                  )}
                </section>
              )
            })}
          {['cancel', 'return'].includes(kind) && (
            <label>
              <span>{t('Lý do', 'Reason')} *</span>
              <textarea
                name="reason"
                required
                minLength={kind === 'return' ? 5 : 3}
                maxLength={2000}
              />
            </label>
          )}
        </fieldset>
        {error && (
          <div className={INV.formError} role="alert">
            <p>{error}</p>
            {stockInsufficient && (
              <button
                type="button"
                className="button button-secondary"
                disabled={busy}
                onClick={() => setRestockOpen(true)}
              >
                <Package size={14} />
                {t('Tạo yêu cầu nhập hàng', 'Create restock request')}
              </button>
            )}
          </div>
        )}
        <div className={INV.formActions}>
          <button
            type="button"
            className="button button-secondary"
            disabled={busy}
            onClick={onClose}
          >
            {t('Đóng', 'Close')}
          </button>
          <button className="button button-primary" disabled={busy}>
            {busy ? t('Đang xử lý…', 'Processing…') : title}
          </button>
        </div>
      </form>
    </Modal>
  )
}
