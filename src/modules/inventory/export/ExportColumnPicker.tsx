import { useState, type DragEvent, type KeyboardEvent } from 'react'
import { GripVertical } from 'lucide-react'
import {
  datasetLabels,
  exportColumns,
  type ExportColumn,
  type ExportDatasetKey,
} from './exportSchema'
import {
  exportCheckboxClass,
  exportColumnActionBtnClass,
  exportColumnRowClass,
  exportNativeSelectClass,
  exportScrollbarClass,
} from './classes'

type DropIndicator = { key: string; position: 'before' | 'after' } | null

export function ExportColumnPicker({
  activeDataset,
  selected,
  onActiveDatasetChange,
  canViewCost,
  selectedColumns,
  onColumnsChange,
}: {
  activeDataset: ExportDatasetKey
  selected: ExportDatasetKey[]
  onActiveDatasetChange: (key: ExportDatasetKey) => void
  canViewCost: boolean
  selectedColumns: string[]
  onColumnsChange: (value: string[]) => void
}) {
  const [draggingKey, setDraggingKey] = useState<string | null>(null)
  const [dropIndicator, setDropIndicator] = useState<DropIndicator>(null)

  const options = exportColumns[activeDataset].filter((column) => canViewCost || !column.sensitive)
  const optionByKey = new Map(options.map((column) => [column.key, column]))
  const checkedColumns = selectedColumns
    .map((key) => optionByKey.get(key))
    .filter((column): column is ExportColumn => Boolean(column))
  const checkedSet = new Set(checkedColumns.map((column) => column.key))
  const uncheckedColumns = options.filter((column) => !checkedSet.has(column.key))
  const orderedOptions = [...checkedColumns, ...uncheckedColumns]

  const moveByStep = (key: string, delta: -1 | 1) => {
    const keys = checkedColumns.map((column) => column.key)
    const index = keys.indexOf(key)
    const nextIndex = index + delta
    if (index < 0 || nextIndex < 0 || nextIndex >= keys.length) return
    const next = [...keys]
    const [moved] = next.splice(index, 1)
    next.splice(nextIndex, 0, moved)
    onColumnsChange(next)
  }

  const commitDrop = (sourceKey: string, targetKey: string, position: 'before' | 'after') => {
    if (!sourceKey || sourceKey === targetKey) return
    const currentChecked = checkedColumns.map((column) => column.key)
    const withoutSource = currentChecked.filter((key) => key !== sourceKey)
    const targetIndex = withoutSource.indexOf(targetKey)
    if (targetIndex < 0) {
      onColumnsChange([...withoutSource, sourceKey])
      return
    }
    const insertAt = position === 'after' ? targetIndex + 1 : targetIndex
    const next = [...withoutSource]
    next.splice(insertAt, 0, sourceKey)
    onColumnsChange(next)
  }

  const handleDragStart = (event: DragEvent<HTMLDivElement>, key: string) => {
    setDraggingKey(key)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', key)
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>, targetKey: string) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (draggingKey === targetKey) {
      if (dropIndicator) setDropIndicator(null)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const midpoint = rect.top + rect.height / 2
    const position: 'before' | 'after' = event.clientY >= midpoint ? 'after' : 'before'
    if (dropIndicator?.key !== targetKey || dropIndicator.position !== position) {
      setDropIndicator({ key: targetKey, position })
    }
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>, targetKey: string) => {
    event.preventDefault()
    const sourceKey = draggingKey || event.dataTransfer.getData('text/plain')
    const position = dropIndicator?.key === targetKey ? dropIndicator.position : ('before' as const)
    setDraggingKey(null)
    setDropIndicator(null)
    if (sourceKey && optionByKey.has(sourceKey)) commitDrop(sourceKey, targetKey, position)
  }

  const handleKeyReorder = (event: KeyboardEvent<HTMLButtonElement>, key: string) => {
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveByStep(key, -1)
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveByStep(key, 1)
    }
  }

  return (
    <section role="group" aria-label={`Cột · ${datasetLabels[activeDataset]}`}>
      <div className="mb-[10px] flex flex-wrap items-center justify-between gap-[10px] text-[12px] text-[#60667d]">
        <label className="flex flex-wrap items-center gap-[10px] font-semibold">
          Cột của bảng
          <select
            className={`${exportNativeSelectClass} !h-[34px] !w-auto max-w-full`}
            value={activeDataset}
            onChange={(event) => onActiveDatasetChange(event.target.value as ExportDatasetKey)}
          >
            {selected.map((key) => (
              <option value={key} key={key}>
                {datasetLabels[key]}
              </option>
            ))}
          </select>
        </label>
        <span>
          {checkedColumns.length}/{options.length} cột
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-[6px]">
          <div className="flex flex-wrap gap-[6px]">
            <button
              type="button"
              className={exportColumnActionBtnClass}
              onClick={() => onColumnsChange(options.map((column) => column.key))}
            >
              Chọn tất cả
            </button>
            <button
              type="button"
              className={exportColumnActionBtnClass}
              onClick={() => onColumnsChange(options.slice(0, 8).map((column) => column.key))}
            >
              8 cột đầu
            </button>
            <button
              type="button"
              className={exportColumnActionBtnClass}
              disabled={checkedColumns.length === 0}
              onClick={() => onColumnsChange([])}
            >
              Bỏ chọn
            </button>
          </div>
          <small className="text-[11px] font-[550] text-[#827c99]">
            Kéo hoặc dùng phím ↑ ↓ để sắp xếp
          </small>
        </div>

        <div
          className={`flex max-h-[min(212px,32dvh)] flex-col gap-[3px] overflow-y-auto rounded-[9px] border border-surface-border bg-white py-[5px] pr-[3px] pl-[5px] ${exportScrollbarClass}`}
        >
          {orderedOptions.map((column) => {
            const index = checkedColumns.findIndex((item) => item.key === column.key)
            const checked = index >= 0
            const dropState = dropIndicator?.key === column.key ? dropIndicator.position : undefined
            return (
              <div
                key={column.key}
                className={exportColumnRowClass}
                draggable
                data-checked={checked || undefined}
                data-dragging={draggingKey === column.key || undefined}
                data-drop={dropState}
                onDragStart={(event) => handleDragStart(event, column.key)}
                onDragOver={(event) => handleDragOver(event, column.key)}
                onDrop={(event) => handleDrop(event, column.key)}
                onDragEnd={() => {
                  setDraggingKey(null)
                  setDropIndicator(null)
                }}
              >
                <button
                  type="button"
                  className="grid h-[22px] w-5 flex-none cursor-grab place-items-center rounded-[5px] border-0 bg-transparent text-[#9e99b3] group-hover/colrow:not-disabled:text-[#5c51cf] disabled:cursor-grab disabled:opacity-35"
                  aria-label={`Kéo hoặc dùng phím mũi tên sắp xếp cột ${column.label}`}
                  title="Giữ chuột kéo thả (hoặc nhấn ↑ / ↓)"
                  disabled={!checked}
                  onKeyDown={(event) => handleKeyReorder(event, column.key)}
                >
                  <GripVertical size={14} aria-hidden="true" />
                </button>
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-[12.5px] text-[#353149]">
                  <input
                    type="checkbox"
                    className={exportCheckboxClass}
                    checked={checked}
                    onChange={(event) =>
                      onColumnsChange(
                        event.target.checked
                          ? [...checkedColumns.map((item) => item.key), column.key]
                          : checkedColumns
                              .map((item) => item.key)
                              .filter((key) => key !== column.key),
                      )
                    }
                  />
                  <span className="truncate">{column.label}</span>
                </label>
                {checked && (
                  <em
                    className="min-w-[22px] flex-none rounded-[6px] px-[6px] py-[2px] text-center text-[10.5px] font-bold text-[#777c91] not-italic"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </em>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
