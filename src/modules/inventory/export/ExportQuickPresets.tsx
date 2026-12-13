import { Check, Sparkles } from 'lucide-react'
import { quickPresets, type ExportDatasetKey } from './exportSchema'

export function ExportQuickPresets({
  available,
  activePreset,
  onSelect,
}: {
  available: ExportDatasetKey[]
  activePreset: string
  onSelect: (id: string) => void
}) {
  return (
    <div className="inv-export-preset-bar">
      <span className="inv-export-preset-label">
        <Sparkles size={14} aria-hidden="true" />
        Mẫu nhanh:
      </span>
      <div className="inv-export-presets" aria-label="Mẫu xuất nhanh">
        {quickPresets.map((preset) => {
          const isCurrent = activePreset === preset.id
          return (
            <button
              type="button"
              key={preset.id}
              data-active={isCurrent || undefined}
              aria-pressed={isCurrent}
              disabled={!preset.datasets.every((dataset) => available.includes(dataset))}
              onClick={() => onSelect(preset.id)}
            >
              {isCurrent && <Check size={13} aria-hidden="true" />}
              {preset.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
