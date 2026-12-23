import { useState } from 'react'
import type { FormEvent } from 'react'

import { Modal } from '../../../components/shared'
import { useI18n } from '../../../i18n'
import type { InventorySnapshot, PurchaseOrder } from '../types'
import type { RunCommand } from '../InventoryForms'
import { INV } from '../../../components/inventoryShellClasses'
export function PurchaseOrderReceiveForm({
  data,
  purchaseOrder,
  run,
  onClose,
  onReceiptCreated,
}: {
  data: InventorySnapshot
  purchaseOrder: PurchaseOrder
  run: RunCommand
  onClose: () => void
  onReceiptCreated: () => void
}) {
  const { t } = useI18n()
  const [reference, setReference] = useState('')
  const [lines, setLines] = useState(() =>
    Object.fromEntries(
      purchaseOrder.lines.map((line) => [
        line.id,
        { quantity: '0', serialNumbers: '', supplierWarrantyEndsAt: '' },
      ]),
    ),
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const updateLine = (
    lineId: string,
    field: 'quantity' | 'serialNumbers' | 'supplierWarrantyEndsAt',
    value: string,
  ) => setLines((current) => ({ ...current, [lineId]: { ...current[lineId], [field]: value } }))
  const receivableQuantity = (line: PurchaseOrder['lines'][number]) =>
    Math.max(
      0,
      Math.min(
        line.outstandingQuantity,
        line.quantity - line.receivedQuantity - line.pendingReceiptQuantity,
      ),
    )
  const serialList = (value: string) =>
    value
      .split(/[\n,;]+/)
      .map((serial) => serial.trim())
      .filter(Boolean)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const receivedLines: {
      purchaseOrderLineId: string
      quantity: number
      serialNumbers?: string[]
      supplierWarrantyEndsAt?: string
    }[] = []
    let validationError = ''
    for (const line of purchaseOrder.lines) {
      const input = lines[line.id] ?? {
        quantity: '0',
        serialNumbers: '',
        supplierWarrantyEndsAt: '',
      }
      const quantity = Number(input.quantity)
      const sku = data.skus.find((item) => item.id === line.skuId)
      const serialNumbers = serialList(input.serialNumbers)
      if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > receivableQuantity(line)) {
        validationError = t(
          'Số lượng nhận vượt mức còn có thể nhận.',
          'Receipt quantity exceeds the available balance.',
        )
        break
      }
      if (quantity > 0 && sku?.serialTracked && serialNumbers.length !== quantity) {
        validationError = t(
          `Cần nhập đúng ${quantity} serial cho ${sku.name}.`,
          `Enter exactly ${quantity} serial numbers for ${sku.name}.`,
        )
        break
      }
      if (quantity > 0)
        receivedLines.push({
          purchaseOrderLineId: line.id,
          quantity,
          ...(serialNumbers.length ? { serialNumbers } : {}),
          ...(input.supplierWarrantyEndsAt
            ? { supplierWarrantyEndsAt: input.supplierWarrantyEndsAt }
            : {}),
        })
    }
    if (validationError || !receivedLines.length) {
      setError(
        validationError ||
          t(
            'Nhập số lượng nhận lớn hơn 0 cho ít nhất một dòng.',
            'Enter a receipt quantity greater than zero on at least one line.',
          ),
      )
      return
    }
    setBusy(true)
    setError('')
    try {
      await run('purchaseOrder.receive', {
        id: purchaseOrder.id,
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        lines: receivedLines,
      })
      onReceiptCreated()
      onClose()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tạo được phiếu nhận.', 'Unable to create receiving document.'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={`${t('Nhận hàng', 'Receive goods')} · ${purchaseOrder.number}`}
      wide
      onClose={() => {
        if (!busy) onClose()
      }}
    >
      <form className={INV.form} onSubmit={(event) => void submit(event)}>
        <p className={INV.formNote}>
          {t(
            'Phiếu nhận được tạo ở trạng thái nháp. Duyệt và ghi sổ phiếu trong mục Chứng từ để cập nhật số lượng đã nhận và tồn kho.',
            'A receiving document is created as a draft. Approve and post it in Documents to update received quantities and inventory.',
          )}
        </p>
        <label>
          <span>{t('Mã tham chiếu phiếu nhận', 'Receiving reference')}</span>
          <input
            value={reference}
            maxLength={200}
            onChange={(event) => setReference(event.target.value)}
          />
        </label>
        {purchaseOrder.lines.map((line, index) => {
          const sku = data.skus.find((item) => item.id === line.skuId)
          const input = lines[line.id] ?? {
            quantity: '0',
            serialNumbers: '',
            supplierWarrantyEndsAt: '',
          }
          const maxQuantity = receivableQuantity(line)
          return (
            <fieldset key={line.id} disabled={busy} className={INV.documentLine}>
              <legend>
                {t('Dòng hàng', 'Line')} {index + 1}
              </legend>
              <p className={INV.formNote}>
                <strong>
                  {sku?.sku ?? line.skuId} · {sku?.name ?? line.skuId}
                </strong>
                {' · '}
                {t('Đặt', 'Ordered')} {line.quantity}
                {' · '}
                {t('Đã nhận', 'Received')} {line.receivedQuantity}
                {' · '}
                {t('Đang chờ ghi sổ', 'Pending posting')} {line.pendingReceiptQuantity}
              </p>
              <div className={INV.formGrid}>
                <label>
                  <span>{t('Số lượng nhận', 'Receipt quantity')}</span>
                  <input
                    type="number"
                    min="0"
                    max={maxQuantity}
                    step="1"
                    value={input.quantity}
                    disabled={maxQuantity === 0}
                    onChange={(event) => updateLine(line.id, 'quantity', event.target.value)}
                  />
                </label>
                <label>
                  <span>{t('Hạn bảo hành nhà cung cấp', 'Supplier warranty expires')}</span>
                  <input
                    type="date"
                    value={input.supplierWarrantyEndsAt}
                    disabled={maxQuantity === 0 || Number(input.quantity) === 0}
                    onChange={(event) =>
                      updateLine(line.id, 'supplierWarrantyEndsAt', event.target.value)
                    }
                  />
                </label>
                {!!sku?.serialTracked && (
                  <label>
                    <span>
                      {t('Serial Number, mỗi dòng một mã', 'Serial numbers, one per line')}
                    </span>
                    <textarea
                      rows={3}
                      value={input.serialNumbers}
                      disabled={maxQuantity === 0}
                      onChange={(event) => updateLine(line.id, 'serialNumbers', event.target.value)}
                    />
                  </label>
                )}
              </div>
            </fieldset>
          )
        })}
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
          <button
            className="button button-primary"
            disabled={busy || !purchaseOrder.lines.some((line) => receivableQuantity(line) > 0)}
          >
            {busy
              ? t('Đang tạo…', 'Creating…')
              : t('Tạo phiếu nhận nháp', 'Create receiving draft')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
