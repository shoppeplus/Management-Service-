import { ChevronDown, ClipboardList, FileSpreadsheet, Warehouse } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { quickPresets, type ExportDatasetKey } from './exportSchema'
import type { ExportFileFormat } from './ExportModalFooter'
import { exportFieldClass, exportIconSelectClass, exportSelectWrapClass } from './classes'

type Props = {
  available: ExportDatasetKey[]
  activePreset: string
  onSelect: (id: string) => void
  warehouses: { id: string; name: string }[]
  warehouseId?: string
  onWarehouseChange: (id: string) => void
  format: ExportFileFormat
  onFormatChange: (format: ExportFileFormat) => void
}

export function ExportQuickPresets({
  available,
  activePreset,
  onSelect,
  warehouses,
  warehouseId,
  onWarehouseChange,
  format,
  onFormatChange,
}: Props) {
  const { t } = useI18n()
  return (
    <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,0.85fr)] gap-[14px] max-[740px]:grid-cols-2 max-[740px]:gap-3 max-[370px]:gap-2">
      <label className={`${exportFieldClass} max-[740px]:col-span-full`}>
        {t('Mẫu báo cáo', 'Report template')}
        <span className={exportSelectWrapClass}>
          <ClipboardList size={16} aria-hidden="true" />
          <select
            className={exportIconSelectClass}
            value={activePreset}
            onChange={(event) => onSelect(event.target.value)}
          >
            {!activePreset && (
              <option value="" disabled>
                {t('Tùy chỉnh', 'Custom')}
              </option>
            )}
            {quickPresets
              .filter((preset) => preset.datasets.every((key) => available.includes(key)))
              .map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {t(preset.label, preset.labelEn)}
                </option>
              ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </span>
      </label>
      <label className={exportFieldClass}>
        {t('Kho', 'Warehouse')}
        <span className={exportSelectWrapClass}>
          <Warehouse size={16} aria-hidden="true" />
          <select
            className={exportIconSelectClass}
            value={warehouseId ?? ''}
            onChange={(event) => onWarehouseChange(event.target.value)}
          >
            <option value="">{t('Tất cả kho', 'All warehouses')}</option>
            {warehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
              </option>
            ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </span>
      </label>
      <label className={exportFieldClass}>
        {t('Định dạng', 'Format')}
        <span className={exportSelectWrapClass}>
          <FileSpreadsheet size={16} aria-hidden="true" />
          <select
            className={exportIconSelectClass}
            value={format}
            onChange={(event) => onFormatChange(event.target.value as ExportFileFormat)}
          >
            <option value="xlsx">Excel (.xlsx)</option>
            <option value="csv">CSV (UTF-8)</option>
            <option value="json">JSON</option>
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </span>
      </label>
    </div>
  )
}
