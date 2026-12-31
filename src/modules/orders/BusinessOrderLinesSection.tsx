import { Plus, Trash2 } from 'lucide-react'
import { useI18n } from '../../i18n'
import { money } from '../../lib/operationDomain'
import { getWarehouseStockAvailability, stockOptionSuffix } from '../../lib/orderStockStatus'
import type { Product } from '../operations/types'
import type { InventorySnapshot } from '../inventory/types'
import { OrderAvailability } from './OrderAvailability'
import { OPS } from '../../components/operationsClasses'

export type OrderLineInput = { key: number; productId: string; quantity: string }

export function BusinessOrderLinesSection({
  lines,
  products,
  productById,
  duplicateIndexes,
  inventory,
  warehouseId,
  lineTotal,
  busy,
  onUpdateLine,
  onRemoveLine,
  onAddLine,
}: {
  lines: readonly OrderLineInput[]
  products: readonly Product[]
  productById: ReadonlyMap<string, Product>
  duplicateIndexes: ReadonlySet<number>
  inventory: InventorySnapshot
  warehouseId: string
  lineTotal: number
  busy: boolean
  onUpdateLine: (key: number, patch: Partial<OrderLineInput>) => void
  onRemoveLine: (key: number) => void
  onAddLine: () => void
}) {
  const { locale, t } = useI18n()
  return (
    <>
      {lines.map((line, index) => {
        const product = productById.get(line.productId)
        return (
          <section className={OPS.formSection} key={line.key}>
            <label className={OPS.field}>
              {t(`Sản phẩm ${index + 1}`, `Product ${index + 1}`)}
              <select
                required
                value={line.productId}
                disabled={busy}
                onChange={(event) => onUpdateLine(line.key, { productId: event.target.value })}
              >
                <option value="">{t('Chọn sản phẩm', 'Select a product')}</option>
                {products.map((item) => {
                  const hasWarehouseRow = inventory.skus.some((sku) => sku.id === item.id)
                  const available = hasWarehouseRow
                    ? getWarehouseStockAvailability(inventory.balances, warehouseId, item.id)
                        .available
                    : item.stock
                  return (
                    <option key={item.id} value={item.id}>
                      {item.sku} · {item.name} · {money(item.price, locale)}
                      {stockOptionSuffix(available, t)}
                    </option>
                  )
                })}
              </select>
            </label>
            <label className={OPS.field}>
              {t(`Số lượng ${index + 1}`, `Quantity ${index + 1}`)}
              <input
                required
                type="number"
                min="1"
                max="999"
                step="1"
                value={line.quantity}
                disabled={busy}
                onChange={(event) => onUpdateLine(line.key, { quantity: event.target.value })}
              />
            </label>
            {product && (
              <div className={OPS.formHint}>
                <div>
                  {t('Đơn giá', 'Unit price')}: {money(product.price, locale)}
                  {duplicateIndexes.has(index) &&
                    ` · ${t('Trùng mã hàng — sẽ tự động gộp số lượng', 'Duplicate SKU — quantities will merge')}`}
                </div>
                <OrderAvailability
                  key={JSON.stringify([product.id, warehouseId])}
                  inventory={inventory}
                  productId={product.id}
                  warehouseId={warehouseId}
                  requestedQuantity={Number(line.quantity) || 1}
                  fallbackAvailable={product.stock}
                />
              </div>
            )}
            {lines.length > 1 && (
              <button
                type="button"
                className="button button-secondary"
                disabled={busy}
                onClick={() => onRemoveLine(line.key)}
              >
                <Trash2 size={14} />
                {t('Xóa dòng', 'Remove line')}
              </button>
            )}
          </section>
        )
      })}
      <button
        type="button"
        className="button button-secondary"
        disabled={busy || lines.length >= 50}
        onClick={onAddLine}
      >
        <Plus size={14} />
        {t('Thêm sản phẩm', 'Add product')}
      </button>
      <p className={OPS.formHint}>
        {t('Tạm tính', 'Subtotal')}: {money(lineTotal, locale)}
      </p>
    </>
  )
}
