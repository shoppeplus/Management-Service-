import { useI18n } from '../../i18n'
import type { CatalogImportMode } from '../../lib/excelCatalogValidator'
import type { ImportWarehouse } from './types'
import { catalogImportModes } from './workbookActions'
import { ciErrorClass, ciFieldClass } from './classes'

export function CatalogImportSetupStep({
  mode,
  onModeChange,
  warehouseId,
  onWarehouseChange,
  activeWarehouses,
}: {
  mode: CatalogImportMode
  onModeChange: (mode: CatalogImportMode) => void
  warehouseId: string
  onWarehouseChange: (id: string) => void
  activeWarehouses: ImportWarehouse[]
}) {
  const { t } = useI18n()

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 max-[640px]:grid-cols-1">
        <label className={ciFieldClass}>
          <span>{t('Chế độ nhập', 'Import mode')}</span>
          <select
            value={mode}
            onChange={(event) => onModeChange(event.target.value as CatalogImportMode)}
          >
            {catalogImportModes.map((item) => (
              <option key={item.value} value={item.value}>
                {t(item.vi, item.en)}
              </option>
            ))}
          </select>
        </label>
        <label className={ciFieldClass}>
          <span>{t('Kho nhận hàng', 'Warehouse')}</span>
          <select value={warehouseId} onChange={(event) => onWarehouseChange(event.target.value)}>
            <option value="">{t('Chọn kho đang hoạt động', 'Select an active warehouse')}</option>
            {activeWarehouses.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.code}
              </option>
            ))}
          </select>
        </label>
      </div>

      {!activeWarehouses.length && (
        <p className={ciErrorClass} role="alert">
          {t('Chưa có kho đang hoạt động.', 'No active warehouse is available.')}
        </p>
      )}
    </div>
  )
}
