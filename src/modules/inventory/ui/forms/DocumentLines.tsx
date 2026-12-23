import { Trash2 } from 'lucide-react'
import { useI18n } from '../../../../i18n'
import type { DocumentType, InventorySnapshot } from '../../types'
import type { Dispatch, SetStateAction } from 'react'
import { INV } from '../../../../components/inventoryShellClasses'
type Line = {
  key: number
  skuId: string
  quantity: string
  unitCost: string
  locationId: string
  targetLocationId: string
  serialNumbers: string
  supplierWarrantyEndsAt: string
}
type Props = {
  data: InventorySnapshot
  type: DocumentType
  warehouseId: string
  targetWarehouseId: string
  returnToStock: boolean
  lines: Line[]
  busy: boolean
  setLines: Dispatch<SetStateAction<Line[]>>
  cost: (line: Line) => number | null
  updateLine: (key: number, patch: Partial<Line>) => void
}
export function DocumentLines({
  data,
  type,
  warehouseId,
  targetWarehouseId,
  returnToStock,
  lines,
  busy,
  setLines,
  cost,
  updateLine,
}: Props) {
  const { t } = useI18n()
  return (
    <>
      {' '}
      {lines.map((line, index) => {
        const sku = data.skus.find((item) => item.id === line.skuId)
        return (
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
                <label className={INV.spanAll}>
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
    </>
  )
}
