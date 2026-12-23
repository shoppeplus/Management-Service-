import { useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Modal } from '../../../components/shared'
import { useI18n } from '../../../i18n'
import type { InventorySnapshot, StockRestockRequest } from '../types'
import type { RunCommand } from '../InventoryForms'
import { INV } from '../../../components/inventoryShellClasses'
interface PurchaseOrderLineInput {
  key: number
  skuId: string
  locationId: string
  quantity: string
  unitCost: string
}

export function PurchaseOrderCreateForm({
  data,
  request,
  run,
  onClose,
}: {
  data: InventorySnapshot
  request?: StockRestockRequest
  run: RunCommand
  onClose: () => void
}) {
  const { t } = useI18n()
  const [warehouseId, setWarehouseId] = useState(
    request?.warehouseId ?? data.warehouses.find((warehouse) => warehouse.active)?.id ?? '',
  )
  const [supplierId, setSupplierId] = useState(
    data.suppliers.find((supplier) => supplier.active !== false && supplier.active !== 0)?.id ?? '',
  )
  const [reference, setReference] = useState(request?.number ?? '')
  const [note, setNote] = useState(request?.sourceReference ?? '')
  const [lines, setLines] = useState<PurchaseOrderLineInput[]>(
    request
      ? request.lines.map((line, index) => ({
          key: index + 1,
          skuId: line.skuId,
          locationId: '',
          quantity: String(line.requestedQuantity),
          unitCost: '',
        }))
      : [{ key: 1, skuId: '', locationId: '', quantity: '1', unitCost: '' }],
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const activeSkus = data.skus.filter((sku) => sku.active)
  const locations = data.locations.filter((location) => location.warehouseId === warehouseId)
  const updateLine = (key: number, patch: Partial<PurchaseOrderLineInput>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const duplicateLine = new Set<string>()
    const duplicate = lines.some((line) => {
      const key = `${line.skuId}:${line.locationId}`
      if (duplicateLine.has(key)) return true
      duplicateLine.add(key)
      return false
    })
    if (
      !warehouseId ||
      !supplierId ||
      !lines.length ||
      lines.some(
        (line) =>
          !line.skuId ||
          line.quantity.trim() === '' ||
          !Number.isSafeInteger(Number(line.quantity)) ||
          Number(line.quantity) <= 0 ||
          line.unitCost.trim() === '' ||
          !Number.isSafeInteger(Number(line.unitCost)) ||
          Number(line.unitCost) < 0,
      ) ||
      duplicate
    ) {
      setError(
        t(
          'Chọn kho, nhà cung cấp và kiểm tra SKU, số lượng, giá vốn từng dòng. Mỗi SKU và vị trí chỉ được xuất hiện một lần.',
          'Select a warehouse and supplier, then check every SKU, quantity, and unit cost. Each SKU and location pair can appear once.',
        ),
      )
      return
    }
    setBusy(true)
    setError('')
    try {
      await run('purchaseOrder.create', {
        warehouseId,
        supplierId,
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(request ? { restockRequestId: request.id } : {}),
        lines: lines.map((line) => ({
          skuId: line.skuId,
          quantity: Number(line.quantity),
          unitCost: Number(line.unitCost),
          ...(line.locationId ? { locationId: line.locationId } : {}),
        })),
      })
      onClose()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tạo được đơn mua.', 'Unable to create purchase order.'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={t('Tạo đơn mua hàng', 'Create purchase order')}
      wide
      onClose={() => {
        if (!busy) onClose()
      }}
    >
      <form className={INV.form} onSubmit={(event) => void submit(event)}>
        <p className={INV.formNote}>
          {t(
            'Đơn mua ở trạng thái nháp không làm thay đổi tồn kho. Tồn kho chỉ cập nhật sau khi phiếu nhận hàng được duyệt và ghi sổ.',
            'A draft purchase order does not change stock. Inventory updates only after its receiving document is approved and posted.',
          )}
        </p>
        <fieldset disabled={busy} className={INV.formGrid}>
          <label>
            <span>{t('Kho nhận', 'Receiving warehouse')}</span>
            <select
              required
              value={warehouseId}
              onChange={(event) => {
                setWarehouseId(event.target.value)
                setLines((current) => current.map((line) => ({ ...line, locationId: '' })))
              }}
            >
              <option value="">{t('Chọn kho', 'Select warehouse')}</option>
              {data.warehouses
                .filter((warehouse) => warehouse.active)
                .map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.code} · {warehouse.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            <span>{t('Nhà cung cấp', 'Supplier')}</span>
            <select
              required
              value={supplierId}
              onChange={(event) => setSupplierId(event.target.value)}
            >
              <option value="">{t('Chọn nhà cung cấp', 'Select supplier')}</option>
              {data.suppliers
                .filter((supplier) => supplier.active !== false && supplier.active !== 0)
                .map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            <span>{t('Mã tham chiếu', 'Reference')}</span>
            <input
              value={reference}
              maxLength={200}
              onChange={(event) => setReference(event.target.value)}
            />
          </label>
          <label>
            <span>{t('Ghi chú', 'Note')}</span>
            <input
              value={note}
              maxLength={1000}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
        </fieldset>
        {lines.map((line, index) => (
          <fieldset key={line.key} disabled={busy} className={INV.documentLine}>
            <legend>
              {t('Dòng hàng', 'Line')} {index + 1}
            </legend>
            <div className={INV.formGrid}>
              <label>
                <span>SKU {index + 1}</span>
                <select
                  required
                  value={line.skuId}
                  onChange={(event) => updateLine(line.key, { skuId: event.target.value })}
                >
                  <option value="">{t('Chọn hàng hóa', 'Select item')}</option>
                  {activeSkus.map((sku) => (
                    <option key={sku.id} value={sku.id}>
                      {sku.sku} · {sku.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t('Vị trí nhận', 'Receiving location')}</span>
                <select
                  value={line.locationId}
                  onChange={(event) => updateLine(line.key, { locationId: event.target.value })}
                >
                  <option value="">{t('Vị trí mặc định', 'Default location')}</option>
                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.code} · {location.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t('Số lượng đặt', 'Ordered quantity')}</span>
                <input
                  required
                  type="number"
                  min="1"
                  step="1"
                  value={line.quantity}
                  onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                />
              </label>
              <label>
                <span>{t('Giá vốn / đơn vị (VND)', 'Unit cost (VND)')}</span>
                <input
                  required
                  type="number"
                  min="0"
                  step="1"
                  value={line.unitCost}
                  onChange={(event) => updateLine(line.key, { unitCost: event.target.value })}
                />
              </label>
            </div>
            {lines.length > 1 && (
              <button
                className="button button-secondary"
                type="button"
                aria-label={`${t('Xóa dòng', 'Remove line')} ${index + 1}`}
                onClick={() =>
                  setLines((current) => current.filter((item) => item.key !== line.key))
                }
              >
                <Trash2 size={14} />
                {t('Xóa dòng', 'Remove line')}
              </button>
            )}
          </fieldset>
        ))}
        <button
          className="button button-secondary"
          type="button"
          disabled={busy}
          onClick={() =>
            setLines((current) => [
              ...current,
              {
                key: Math.max(0, ...current.map((line) => line.key)) + 1,
                skuId: '',
                locationId: '',
                quantity: '1',
                unitCost: '',
              },
            ])
          }
        >
          <Plus size={14} />
          {t('Thêm dòng hàng', 'Add line')}
        </button>
        {error && (
          <p className={INV.formError} role="alert">
            {error}
          </p>
        )}
        <div className={INV.formActions}>
          <button
            type="button"
            className="button button-secondary"
            disabled={busy}
            onClick={onClose}
          >
            {t('Hủy', 'Cancel')}
          </button>
          <button className="button button-primary" disabled={busy}>
            {busy ? t('Đang lưu…', 'Saving…') : t('Tạo đơn nháp', 'Create draft')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
