import { useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Modal } from '../../../../components/shared'
import { useI18n } from '../../../../i18n'
import type { DocumentType, InventorySnapshot } from '../../types'
import { returnUnitCost } from '../../returnValuation'
import type { RunCommand } from './SimpleForms'

export function DocumentForm({
  data,
  run,
  onClose,
  canCreateStandaloneReceipt,
}: {
  data: InventorySnapshot
  run: RunCommand
  onClose: () => void
  canCreateStandaloneReceipt: boolean
}) {
  const { t } = useI18n()
  const [type, setType] = useState<DocumentType>(canCreateStandaloneReceipt ? 'receipt' : 'issue')
  const [warehouseId, setWarehouseId] = useState(
    data.warehouses.find((warehouse) => warehouse.active)?.id ?? '',
  )
  const [targetWarehouseId, setTargetWarehouseId] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [returnToStock, setReturnToStock] = useState(false)
  const [sourceDocumentId, setSourceDocumentId] = useState('')
  const [reference, setReference] = useState('')
  const [reason, setReason] = useState('')
  const [lines, setLines] = useState([
    {
      key: 1,
      skuId: '',
      quantity: '1',
      unitCost: '',
      locationId: '',
      targetLocationId: '',
      serialNumbers: '',
      supplierWarrantyEndsAt: '',
    },
  ])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const updateLine = (key: number, patch: Partial<(typeof lines)[number]>) =>
    setLines((old) => old.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  const serialList = (line: (typeof lines)[number]) =>
    line.serialNumbers
      .split(/[\n,;]+/)
      .map((serial) => serial.trim())
      .filter(Boolean)
  const cost = (line: (typeof lines)[number]) =>
    returnToStock
      ? returnUnitCost(data, sourceDocumentId, line.skuId, Number(line.quantity), serialList(line))
      : line.unitCost === ''
        ? null
        : Number(line.unitCost)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setError('')
    if (type === 'transfer' && targetWarehouseId === warehouseId) {
      setError(t('Kho nguồn và kho đích phải khác nhau.', 'Source and destination must differ.'))
      return
    }
    if (type === 'receipt' && !canCreateStandaloneReceipt && !returnToStock) {
      setError(
        t(
          'Phiếu nhập mua phải được tạo từ đơn mua đã được kế toán duyệt.',
          'Purchase receipts must be created from a purchase order approved by accounting.',
        ),
      )
      return
    }
    if (
      lines.some(
        (line) =>
          !line.skuId ||
          !Number.isSafeInteger(Number(line.quantity)) ||
          Number(line.quantity) === 0 ||
          (type !== 'adjustment' && Number(line.quantity) < 1) ||
          ((type === 'receipt' || (type === 'adjustment' && Number(line.quantity) > 0)) &&
            (cost(line) === null || !Number.isSafeInteger(cost(line)) || Number(cost(line)) < 0)),
      )
    ) {
      setError(
        t(
          'Kiểm tra SKU, số lượng nguyên và giá vốn VND của từng dòng.',
          'Check each SKU, integer quantity and unit cost in VND.',
        ),
      )
      return
    }
    if (returnToStock && new Set(lines.map((line) => line.skuId)).size !== lines.length) {
      setError(
        t(
          'Phiếu trả chỉ dùng một dòng cho mỗi SKU để đối soát giá vốn gốc.',
          'Use one line per SKU on returns to reconcile original carrying cost.',
        ),
      )
      return
    }
    setBusy(true)
    try {
      await run('document.create', {
        type,
        warehouseId,
        ...(type === 'transfer' ? { targetWarehouseId } : {}),
        ...(supplierId && type === 'receipt' ? { supplierId } : {}),
        ...(returnToStock && type === 'receipt' ? { returnToStock: true, sourceDocumentId } : {}),
        reference,
        reason,
        lines: lines.map((line) => ({
          skuId: line.skuId,
          quantity: Number(line.quantity),
          ...(cost(line) !== null &&
          (type === 'receipt' || (type === 'adjustment' && Number(line.quantity) > 0))
            ? { unitCost: cost(line) }
            : {}),
          ...(line.locationId ? { locationId: line.locationId } : {}),
          ...(line.targetLocationId && type === 'transfer'
            ? { targetLocationId: line.targetLocationId }
            : {}),
          ...(line.serialNumbers.trim()
            ? {
                serialNumbers: line.serialNumbers
                  .split(/[\n,;]+/)
                  .map((serial) => serial.trim())
                  .filter(Boolean),
              }
            : {}),
          ...(type === 'receipt' && !returnToStock && line.supplierWarrantyEndsAt
            ? { supplierWarrantyEndsAt: line.supplierWarrantyEndsAt }
            : {}),
        })),
      })
      onClose()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tạo được phiếu.', 'Unable to create document.'),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title={t('Tạo chứng từ kho', 'Create stock document')}
      wide
      onClose={() => {
        if (!busy) onClose()
      }}
    >
      <form className="inv-form modal-body" onSubmit={(event) => void submit(event)}>
        <p className="inv-note">
          {t(
            'Phiếu nháp chưa thay đổi tồn. Duyệt và ghi sổ là hai bước riêng; phiếu ghi sổ không thể sửa hoặc xóa.',
            'Drafts do not change stock. Approval and posting are separate; posted documents cannot be edited or deleted.',
          )}
        </p>
        <fieldset disabled={busy} className="inv-form-grid">
          <label>
            <span>{t('Loại chứng từ', 'Document type')}</span>
            <select
              value={type}
              onChange={(event) => {
                const nextType = event.target.value as DocumentType
                setType(nextType)
                setReturnToStock(nextType === 'receipt' && !canCreateStandaloneReceipt)
              }}
            >
              <option value="receipt">
                {canCreateStandaloneReceipt
                  ? t('Nhập kho', 'Receipt')
                  : t('Hàng khách trả', 'Customer return')}
              </option>
              <option value="issue">{t('Xuất kho', 'Issue')}</option>
              <option value="transfer">{t('Điều chuyển', 'Transfer')}</option>
              <option value="adjustment">
                {t('Điều chỉnh có lý do', 'Adjustment with reason')}
              </option>
            </select>
          </label>
          <label>
            <span>{t('Kho nguồn / kho nhập', 'Source / receiving warehouse')}</span>
            <select
              required
              value={warehouseId}
              onChange={(event) => {
                setWarehouseId(event.target.value)
                setLines((old) => old.map((line) => ({ ...line, locationId: '' })))
              }}
            >
              <option value="">{t('Chọn kho', 'Select warehouse')}</option>
              {data.warehouses
                .filter((warehouse) => warehouse.active)
                .map((warehouse) => (
                  <option value={warehouse.id} key={warehouse.id}>
                    {warehouse.code} · {warehouse.name}
                  </option>
                ))}
            </select>
          </label>
          {type === 'transfer' && (
            <label>
              <span>{t('Kho đích', 'Destination')}</span>
              <select
                required
                value={targetWarehouseId}
                onChange={(event) => {
                  setTargetWarehouseId(event.target.value)
                  setLines((old) => old.map((line) => ({ ...line, targetLocationId: '' })))
                }}
              >
                <option value="">{t('Chọn kho đích', 'Select destination')}</option>
                {data.warehouses
                  .filter((warehouse) => warehouse.active && warehouse.id !== warehouseId)
                  .map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>
                      {warehouse.code} · {warehouse.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {type === 'receipt' && canCreateStandaloneReceipt && (
            <label>
              <span>{t('Nhà cung cấp', 'Supplier')}</span>
              <select value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
                <option value="">{t('Không áp dụng', 'Not applicable')}</option>
                {data.suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {type === 'receipt' && canCreateStandaloneReceipt && (
            <label className="inv-checkbox">
              <span>
                {t('Nhập lại hàng đã xuất / khách trả', 'Return previously issued stock')}
              </span>
              <input
                type="checkbox"
                checked={returnToStock}
                onChange={(event) => setReturnToStock(event.target.checked)}
              />
            </label>
          )}
          {type === 'receipt' && !canCreateStandaloneReceipt && (
            <p className="inv-note inv-panel-note">
              {t(
                'Phiếu nhập trong biểu mẫu này chỉ dùng cho hàng khách trả có tham chiếu phiếu xuất gốc.',
                'Receipts in this form are only for customer returns linked to an original issue.',
              )}
            </p>
          )}
          {returnToStock && (
            <label>
              <span>{t('Phiếu xuất gốc đã ghi sổ', 'Original posted issue')}</span>
              <select
                required
                value={sourceDocumentId}
                onChange={(event) => {
                  setSourceDocumentId(event.target.value)
                  setReference(
                    data.documents.find((document) => document.id === event.target.value)?.number ??
                      '',
                  )
                }}
              >
                <option value="">{t('Chọn phiếu xuất', 'Select issue')}</option>
                {data.documents
                  .filter((document) => document.type === 'issue' && document.status === 'posted')
                  .map((document) => (
                    <option key={document.id} value={document.id}>
                      {document.number} · {document.reference}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <label>
            <span>{t('Mã tham chiếu / đơn mua', 'Reference / purchase order')}</span>
            <input
              required={returnToStock}
              value={reference}
              maxLength={200}
              onChange={(event) => setReference(event.target.value)}
            />
          </label>
          <label>
            <span>
              {t('Lý do nghiệp vụ', 'Business reason')}
              {type === 'adjustment' || returnToStock ? ' *' : ''}
            </span>
            <input
              required={type === 'adjustment' || returnToStock}
              minLength={type === 'adjustment' || returnToStock ? 5 : undefined}
              value={reason}
              maxLength={1000}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
        </fieldset>
        {lines.map((line, index) => {
          const sku = data.skus.find((item) => item.id === line.skuId)
          return (
            <fieldset key={line.key} disabled={busy} className="inv-document-line">
              <legend>
                {t('Dòng hàng', 'Line')} {index + 1}
              </legend>
              <div className="inv-form-grid">
                <label>
                  <span>SKU {index + 1}</span>
                  <select
                    required
                    value={line.skuId}
                    onChange={(event) => updateLine(line.key, { skuId: event.target.value })}
                  >
                    <option value="">{t('Chọn hàng hóa', 'Select item')}</option>
                    {data.skus
                      .filter((item) => item.active)
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.sku} · {item.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  <span>
                    {t('Số lượng', 'Quantity')} {index + 1}
                  </span>
                  <input
                    required
                    type="number"
                    step="1"
                    min={type === 'adjustment' ? undefined : 1}
                    value={line.quantity}
                    onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                  />
                </label>
                {(type === 'receipt' || (type === 'adjustment' && Number(line.quantity) > 0)) && (
                  <label>
                    <span>
                      {t('Giá vốn / đơn vị (VND)', 'Unit cost (VND)')} {index + 1}
                    </span>
                    <input
                      type="number"
                      required
                      step="1"
                      min="0"
                      readOnly={returnToStock}
                      value={returnToStock ? (cost(line) ?? '') : line.unitCost}
                      onChange={(event) => updateLine(line.key, { unitCost: event.target.value })}
                    />
                  </label>
                )}
                {type === 'receipt' && !returnToStock && (
                  <label>
                    <span>{t('Hạn bảo hành nhà cung cấp', 'Supplier warranty expires')}</span>
                    <input
                      type="date"
                      value={line.supplierWarrantyEndsAt}
                      onChange={(event) =>
                        updateLine(line.key, { supplierWarrantyEndsAt: event.target.value })
                      }
                    />
                  </label>
                )}
                <label>
                  <span>
                    {t('Vị trí nguồn / nhận', 'Source / receiving location')} {index + 1}
                  </span>
                  <select
                    value={line.locationId}
                    onChange={(event) => updateLine(line.key, { locationId: event.target.value })}
                  >
                    <option value="">{t('Vị trí mặc định', 'Default location')}</option>
                    {data.locations
                      .filter((location) => location.warehouseId === warehouseId)
                      .map((location) => (
                        <option key={location.id} value={location.id}>
                          {location.code} · {location.name}
                        </option>
                      ))}
                  </select>
                </label>
                {type === 'transfer' && (
                  <label>
                    <span>
                      {t('Vị trí đích', 'Destination location')} {index + 1}
                    </span>
                    <select
                      value={line.targetLocationId}
                      onChange={(event) =>
                        updateLine(line.key, { targetLocationId: event.target.value })
                      }
                    >
                      <option value="">{t('Vị trí mặc định', 'Default location')}</option>
                      {data.locations
                        .filter((location) => location.warehouseId === targetWarehouseId)
                        .map((location) => (
                          <option key={location.id} value={location.id}>
                            {location.code} · {location.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {!!sku?.serialTracked && (
                  <label className="inv-span-all">
                    <span>
                      {t('Serial Number — mỗi dòng một mã', 'Serial numbers — one per line')}{' '}
                      {index + 1}
                    </span>
                    <textarea
                      required
                      rows={3}
                      value={line.serialNumbers}
                      onChange={(event) =>
                        updateLine(line.key, { serialNumbers: event.target.value })
                      }
                    />
                  </label>
                )}
              </div>
              {lines.length > 1 && (
                <button
                  className="button button-secondary"
                  type="button"
                  aria-label={`${t('Xóa dòng', 'Remove line')} ${index + 1}`}
                  onClick={() => setLines((old) => old.filter((item) => item.key !== line.key))}
                >
                  <Trash2 size={14} />
                  {t('Xóa dòng', 'Remove line')}
                </button>
              )}
            </fieldset>
          )
        })}
        <button
          className="button button-secondary"
          disabled={busy || lines.length >= 50}
          type="button"
          onClick={() =>
            setLines((old) => [
              ...old,
              {
                key: Math.max(...old.map((line) => line.key)) + 1,
                skuId: '',
                quantity: '1',
                unitCost: '',
                locationId: '',
                targetLocationId: '',
                serialNumbers: '',
                supplierWarrantyEndsAt: '',
              },
            ])
          }
        >
          <Plus size={14} />
          {t('Thêm dòng hàng', 'Add line')}
        </button>
        {returnToStock && (
          <p className="inv-note">
            {t(
              'Giá vốn được đối soát từ phiếu xuất gốc và các lần trả đã ghi sổ. Chọn đúng SKU, lượng còn được trả và Serial để tính giá; máy chủ sẽ kiểm tra lại khi ghi sổ.',
              'Carrying cost comes from the original issue and posted returns. Select the SKU, remaining return quantity and serials to calculate cost; the server rechecks when posting.',
            )}
          </p>
        )}
        {type === 'adjustment' && (
          <p className="inv-note">
            {t(
              'Số dương để tăng, số âm để giảm. Kiểm kê nên dùng đợt kiểm kê để đối chiếu chênh lệch.',
              'Use positive quantities to increase and negative to decrease. Use stock counts to reconcile count variances.',
            )}
          </p>
        )}
        {error && (
          <p className="inv-error" role="alert">
            {error}
          </p>
        )}
        <div className="inv-actions">
          <button
            className="button button-secondary"
            disabled={busy}
            type="button"
            onClick={onClose}
          >
            {t('Hủy', 'Cancel')}
          </button>
          <button className="button button-primary" disabled={busy}>
            {busy ? t('Đang tạo…', 'Creating…') : t('Tạo phiếu nháp', 'Create draft')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
