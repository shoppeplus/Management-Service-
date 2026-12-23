import { useI18n } from '../../../../i18n'
import type { InventorySnapshot } from '../../types'
import { INV } from '../../../../components/inventoryShellClasses'
export function OpeningStockFields({ data }: { data: InventorySnapshot }) {
  const { t } = useI18n()
  return (
    <section className={INV.productSection}>
      <header>
        <span>04</span>
        <div>
          <h3>{t('Tồn đầu kỳ (không bắt buộc)', 'Opening stock (optional)')}</h3>
          <p>
            {t(
              'Ghi nhận tồn qua phiếu nhập đã duyệt và ghi sổ; giá vốn 0 chỉ dùng nếu hàng miễn phí.',
              'Opening stock is recorded through an approved and posted receipt; zero cost is only for free goods.',
            )}
          </p>
        </div>
      </header>
      <div className={INV.productGrid}>
        <label>
          <span>{t('Kho nhập', 'Receiving warehouse')}</span>
          <select
            name="openingWarehouse"
            defaultValue={data.warehouses.find((item) => item.active)?.id ?? ''}
          >
            <option value="">{t('Chọn kho', 'Select warehouse')}</option>
            {data.warehouses
              .filter((item) => item.active)
              .map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          <span>{t('Số lượng ban đầu', 'Opening quantity')}</span>
          <input name="openingQuantity" type="number" min={0} step={1} defaultValue={0} />
        </label>
        <label>
          <span>{t('Giá vốn / đơn vị (VND)', 'Unit cost (VND)')}</span>
          <input name="openingCost" type="number" min={0} step={1} />
        </label>
      </div>
    </section>
  )
}
