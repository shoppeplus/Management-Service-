import { useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Modal } from './shared'
import { useI18n } from '../i18n'
import { money } from '../lib/operationDomain'
import { duplicateLineIndexes, mergeSalesOrderLines } from '../lib/orderLines'
import { getWarehouseStockAvailability, stockOptionSuffix } from '../lib/orderStockStatus'
import { OrderStockBadge } from './OrderStockBadge'
import { notifyInboxUpdated } from './notifications/inboxEvents'
import type { RunCommand } from '../types/inventory'

import type { InventorySnapshot } from '../types/inventory'
import { SALES } from './inboxSalesClasses'

type LineInput = {
  key: number
  skuId: string
  quantity: string
  locationId: string
  customerWarrantyMonths: string
}

export interface SalesOrderSeedLine {
  skuId: string
  quantity: string
}

export function SalesOrderCreateForm({
  data,
  run,
  warehouseId,
  initialCustomerReference = '',
  initialReference = '',
  initialNote = '',
  initialLines = [],
  formClassName = '',
  modalClassName = '',
  onClose,
  onCreated,
}: {
  data: InventorySnapshot
  run: RunCommand
  warehouseId?: string
  initialCustomerReference?: string
  initialReference?: string
  initialNote?: string
  initialLines?: SalesOrderSeedLine[]
  formClassName?: string
  modalClassName?: string
  onClose: () => void
  onCreated?: (id: string) => void
}) {
  const { t, locale } = useI18n()
  const [warehouse, setWarehouse] = useState(
    warehouseId || data.warehouses.find((item) => item.active)?.id || '',
  )
  const [lines, setLines] = useState<LineInput[]>([
    ...(initialLines.length
      ? initialLines.map((line, key) => ({
          ...line,
          key,
          locationId: '',
          customerWarrantyMonths: String(
            data.skus.find((sku) => sku.id === line.skuId)?.warrantyMonths ?? '',
          ),
        }))
      : [{ key: 0, skuId: '', quantity: '1', locationId: '', customerWarrantyMonths: '' }]),
  ])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pricedSkus = data.skus.filter((item) => item.active && item.priceKnown)
  const duplicateIndexes = duplicateLineIndexes(lines.map((line) => line.skuId))
  const available = (skuId: string, locationId: string) =>
    data.balances
      .filter(
        (balance) =>
          balance.warehouseId === warehouse &&
          balance.skuId === skuId &&
          (!locationId || balance.locationId === locationId),
      )
      .reduce((total, balance) => total + balance.available, 0)
  const update = (key: number, patch: Partial<LineInput>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      if (
        lines.some(
          (line) =>
            !pricedSkus.some((sku) => sku.id === line.skuId) ||
            !Number.isSafeInteger(Number(line.quantity)) ||
            Number(line.quantity) < 1,
        )
      )
        throw new Error(
          t(
            'Chọn sản phẩm có giá bán và số lượng hợp lệ.',
            'Select priced products and valid quantities.',
          ),
        )
      const merged = mergeSalesOrderLines(
        lines.map((line) => ({
          skuId: line.skuId,
          quantity: Number(line.quantity),
          ...(line.locationId ? { locationId: line.locationId } : {}),
          customerWarrantyMonths:
            line.customerWarrantyMonths === '' ? null : Number(line.customerWarrantyMonths),
        })),
      )
      if (!merged.ok)
        throw new Error(
          merged.reason === 'conflict'
            ? t(
                'Cùng một SKU cần dùng chung vị trí kho và thời hạn bảo hành để tự gộp dòng.',
                'Duplicate SKUs must share the same warehouse location and warranty months to merge.',
              )
            : t(
                'Tổng số lượng của cùng một SKU vượt giới hạn cho phép.',
                'Combined quantity for a SKU exceeds the allowed limit.',
              ),
        )
      const next = await run('salesOrder.create', {
        warehouseId: warehouse,
        customerReference: String(fields.get('customerReference') ?? '').trim(),
        reference: String(fields.get('reference') ?? '').trim(),
        note: String(fields.get('note') ?? '').trim(),
        lines: merged.lines,
      })
      if (!next.result?.id)
        throw new Error(
          t(
            'API chưa trả mã đơn bán. Tải lại dữ liệu để kiểm tra trước khi thử lại.',
            'The API did not return a sales order ID. Reload to verify before retrying.',
          ),
        )
      notifyInboxUpdated()
      onCreated?.(next.result.id)
      onClose()
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t('Không thể tạo đơn.', 'Unable to create order.'),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title={t('Tạo đơn hàng', 'Create order')}
      wide
      className={modalClassName}
      onClose={() => {
        if (!busy) onClose()
      }}
    >
      <form
        className={`modal-body ${SALES.orderForm} ${formClassName}`}
        onSubmit={(event) => void submit(event)}
      >
        <p className="m-0 text-xs leading-[1.6] text-[#777d91]">
          {t(
            'Sản phẩm và giá bán lấy từ danh mục kho. Xác nhận đơn sẽ giữ tồn; chỉ xuất kho mới ghi giảm tồn.',
            'Products and selling prices come from inventory. Confirming reserves stock; fulfillment posts the stock issue.',
          )}
        </p>
        <fieldset disabled={busy}>
          <div className={SALES.orderMeta}>
            <label>
              <span>{t('Kho xuất', 'Source warehouse')} *</span>
              <select
                required
                value={warehouse}
                onChange={(event) => {
                  setWarehouse(event.target.value)
                  setLines((current) => current.map((line) => ({ ...line, locationId: '' })))
                }}
              >
                <option value="">{t('Chọn kho…', 'Select warehouse…')}</option>
                {data.warehouses
                  .filter((item) => item.active)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              <span>{t('Mã hoặc tên khách hàng', 'Customer code or name')} *</span>
              <input
                name="customerReference"
                required
                maxLength={200}
                defaultValue={initialCustomerReference}
              />
            </label>
            <label>
              <span>{t('Mã tham chiếu đơn ngoài', 'External order reference')}</span>
              <input name="reference" maxLength={200} defaultValue={initialReference} />
            </label>
          </div>
          {!pricedSkus.length && (
            <p className="m-0 text-[11px] leading-[1.6] text-[#777d91]" role="status">
              {t(
                'Chưa có sản phẩm đang kinh doanh với giá bán đã thiết lập trong kho.',
                'No active inventory products with a selling price are available.',
              )}
            </p>
          )}
          <section className={SALES.orderLines}>
            <div className={SALES.orderLinesHeading}>
              <div>
                <h3>{t('Sản phẩm trong đơn', 'Order items')}</h3>
                <p>{t('Chọn SKU và số lượng cần bán.', 'Choose products and quantities.')}</p>
              </div>
              <button
                className="button button-secondary"
                type="button"
                disabled={lines.length >= 100}
                onClick={() =>
                  setLines((current) => [
                    ...current,
                    {
                      key: Math.max(...current.map((line) => line.key)) + 1,
                      skuId: '',
                      quantity: '1',
                      locationId: '',
                      customerWarrantyMonths: '',
                    },
                  ])
                }
              >
                <Plus size={14} />
                {t('Thêm dòng hàng', 'Add order line')}
              </button>
            </div>
            <div className={SALES.orderLineList}>
              {lines.map((line, index) => (
                <section className={SALES.orderDocLine} key={line.key}>
                  <label>
                    <span>
                      {t('SKU dòng', 'Line SKU')} {index + 1} *
                    </span>
                    <select
                      required
                      value={line.skuId}
                      onChange={(event) => {
                        const selected = pricedSkus.find((sku) => sku.id === event.target.value)
                        update(line.key, {
                          skuId: event.target.value,
                          customerWarrantyMonths: String(selected?.warrantyMonths ?? ''),
                        })
                      }}
                    >
                      <option value="">{t('Chọn SKU…', 'Select SKU…')}</option>
                      {pricedSkus.map((item) => (
                        <option value={item.id} key={item.id}>
                          {item.sku} · {item.name} · {money(item.price ?? 0, locale)}
                          {stockOptionSuffix(available(item.id, line.locationId), t)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>
                      {t('Vị trí dòng', 'Line location')} {index + 1}
                    </span>
                    <select
                      value={line.locationId}
                      onChange={(event) => update(line.key, { locationId: event.target.value })}
                    >
                      <option value="">{t('Mặc định của kho', 'Warehouse default')}</option>
                      {data.locations
                        .filter((item) => item.warehouseId === warehouse)
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.code} · {item.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    <span>
                      {t('Số lượng dòng', 'Line quantity')} {index + 1} *
                    </span>
                    <input
                      required
                      type="number"
                      min={1}
                      max={999999}
                      step={1}
                      value={line.quantity}
                      onChange={(event) => update(line.key, { quantity: event.target.value })}
                    />
                  </label>
                  <label>
                    <span>
                      {t('Bảo hành khách hàng (tháng)', 'Customer warranty (months)')} {index + 1}
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="1200"
                      step="1"
                      value={line.customerWarrantyMonths}
                      onChange={(event) =>
                        update(line.key, { customerWarrantyMonths: event.target.value })
                      }
                    />
                  </label>
                  <div className={SALES.orderDocNote}>
                    {line.skuId ? (
                      <>
                        <span>
                          {t(
                            `Giá bán: ${money(data.skus.find((sku) => sku.id === line.skuId)?.price ?? 0, locale)}`,
                            `Price: ${money(data.skus.find((sku) => sku.id === line.skuId)?.price ?? 0, locale)}`,
                          )}
                          {duplicateIndexes.has(index) &&
                            ` · ${t('Trùng mã hàng — sẽ tự động gộp số lượng', 'Duplicate SKU — quantities will merge')}`}
                        </span>
                        {(() => {
                          const sku = data.skus.find((item) => item.id === line.skuId)
                          const stock = getWarehouseStockAvailability(
                            data.balances,
                            warehouse,
                            line.skuId,
                            line.locationId,
                          )
                          return (
                            <OrderStockBadge
                              available={stock.available}
                              onHand={stock.onHand}
                              reserved={stock.reserved}
                              requested={Number(line.quantity) || 1}
                              reorderPoint={sku?.reorderPoint ?? 0}
                            />
                          )
                        })()}
                      </>
                    ) : (
                      t(
                        'Giá bán được lấy từ danh mục sản phẩm.',
                        'The selling price is taken from the product catalog.',
                      )
                    )}
                  </div>
                  {lines.length > 1 && (
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() =>
                        setLines((current) => current.filter((item) => item.key !== line.key))
                      }
                    >
                      <Trash2 size={14} />
                      {t('Xóa dòng', 'Remove line')} {index + 1}
                    </button>
                  )}
                </section>
              ))}
            </div>
          </section>
          <label className={SALES.orderNote}>
            <span>{t('Ghi chú', 'Note')}</span>
            <textarea name="note" maxLength={2000} rows={2} defaultValue={initialNote} />
          </label>
        </fieldset>
        {error && (
          <p
            role="alert"
            className="m-0 flex items-start gap-[9px] rounded-lg border border-[#f3d1c9] bg-[#fff2ef] px-4 py-[13px] text-xs leading-[1.6] break-words text-[#9e382b]"
          >
            {error}
          </p>
        )}
        <div className={SALES.orderActions}>
          <button
            type="button"
            className="button button-secondary"
            disabled={busy}
            onClick={onClose}
          >
            {t('Hủy', 'Cancel')}
          </button>
          <button className="button button-primary" disabled={busy}>
            {busy ? t('Đang lưu…', 'Saving…') : t('Lưu đơn nháp', 'Save draft order')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
