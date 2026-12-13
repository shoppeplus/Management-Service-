import { useState, type DragEvent, type KeyboardEvent } from 'react'
import { Columns3, GripVertical } from 'lucide-react'
import {
  datasetLabels,
  exportColumns,
  type ExportColumn,
  type ExportDatasetKey,
} from './exportSchema'

type DropIndicator = { key: string; position: 'before' | 'after' } | null

export function ExportColumnPicker({
  activeDataset,
  canViewCost,
  selectedColumns,
  onColumnsChange,
}: {
  activeDataset: ExportDatasetKey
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
    <section
      className="inv-export-card"
      role="group"
      aria-label={`Cột · ${datasetLabels[activeDataset]}`}
    >
      <header className="inv-export-card-head">
        <div className="inv-export-card-title">
          <Columns3 size={15} aria-hidden="true" />
          <span>Cột · {datasetLabels[activeDataset]}</span>
        </div>
        <span className="inv-export-badge">
          {checkedColumns.length}/{options.length}
        </span>
      </header>
      <div className="inv-export-card-content inv-export-columns-wrap">
        <div className="inv-export-column-toolbar">
          <div className="inv-export-column-actions">
            <button
              type="button"
              onClick={() => onColumnsChange(options.map((column) => column.key))}
            >
              Chọn tất cả
            </button>
            <button
              type="button"
              onClick={() => onColumnsChange(options.slice(0, 8).map((column) => column.key))}
            >
              Mặc định
            </button>
            <button
              type="button"
              disabled={checkedColumns.length === 0}
              onClick={() => onColumnsChange([])}
            >
              Bỏ chọn
            </button>
          </div>
          <small className="inv-export-drag-hint">Kéo thả để đổi thứ tự</small>
        </div>

        <div className="inv-export-columns">
          {orderedOptions.map((column) => {
            const index = checkedColumns.findIndex((item) => item.key === column.key)
            const checked = index >= 0
            const dropState = dropIndicator?.key === column.key ? dropIndicator.position : undefined
            return (
              <div
                key={column.key}
                className="inv-export-column-row"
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
                  className="inv-export-drag-handle"
                  aria-label={`Kéo hoặc dùng phím mũi tên sắp xếp cột ${column.label}`}
                  title="Giữ chuột kéo thả (hoặc nhấn ↑ / ↓)"
                  disabled={!checked}
                  onKeyDown={(event) => handleKeyReorder(event, column.key)}
                >
                  <GripVertical size={14} aria-hidden="true" />
                </button>
                <label>
                  <input
                    type="checkbox"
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
                  <span>{column.label}</span>
                </label>
                {checked && (
                  <em className="inv-export-order-pill" aria-hidden="true">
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
