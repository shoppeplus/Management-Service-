import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { useI18n } from '../../i18n'
import { CH } from './classes'

export interface ChannelFilterOption {
  value: string
  label: string
  count?: number
}

export default function ChannelFilterDropdown({
  label,
  value,
  options,
  onChange,
  searchable = false,
}: {
  label: string
  value: string
  options: ChannelFilterOption[]
  onChange: (value: string) => void
  searchable?: boolean
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const selected = options.find((option) => option.value === value) ?? options[0]
  const visibleOptions = options.filter((option) =>
    option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  )

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event: WindowEventMap['keydown']) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    const searchInput = menuRef.current?.querySelector<HTMLInputElement>('input')
    if (searchInput) searchInput.focus()
    else menuRef.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus()
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const handleOptionKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const buttons = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [],
    )
    if (!buttons.length) return
    const currentIndex = buttons.findIndex((button) => button === document.activeElement)
    const nextIndex =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? buttons.length - 1
          : (currentIndex + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
    buttons[nextIndex]?.focus()
  }

  const choose = (option: ChannelFilterOption) => {
    onChange(option.value)
    setOpen(false)
    setQuery('')
    triggerRef.current?.focus()
  }

  return (
    <div className={CH.dropdown} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className={CH.dropdownTrigger}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={CH.dropdownLabel}>{selected?.label}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className={CH.dropdownMenu} ref={menuRef}>
          {searchable && options.length > 6 && (
            <label className={CH.dropdownSearch}>
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                value={query}
                aria-label={t('Tìm người phụ trách', 'Search assignees')}
                placeholder={t('Tìm nhanh…', 'Search…')}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          )}
          <div
            className={CH.dropdownOptions}
            role="listbox"
            aria-label={label}
            onKeyDown={handleOptionKeyDown}
          >
            {visibleOptions.map((option) => {
              const isSelected = option.value === value
              return (
                <button
                  type="button"
                  role="option"
                  className={CH.dropdownOption}
                  aria-selected={isSelected}
                  aria-label={
                    option.count === undefined
                      ? option.label
                      : t(
                          `${option.label}, ${option.count} kênh`,
                          `${option.label}, ${option.count} ${option.count === 1 ? 'channel' : 'channels'}`,
                        )
                  }
                  tabIndex={isSelected ? 0 : -1}
                  key={option.value}
                  onClick={() => choose(option)}
                >
                  <span>{option.label}</span>
                  {option.count !== undefined && (
                    <small className={CH.dropdownCount}>{option.count}</small>
                  )}
                  {isSelected && <Check size={15} aria-hidden="true" />}
                </button>
              )
            })}
            {!visibleOptions.length && (
              <p>{t('Không có kết quả phù hợp.', 'No matching results.')}</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
