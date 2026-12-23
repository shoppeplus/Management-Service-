import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Layers3, Search, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import type { AdminDistributionChannel } from '../../services/channelDistribution'
import { RemovalWarning } from './RemovalWarning'
import type { BulkAssignmentStrategy } from './channelDistributionTypes'
import { CH } from './classes'

export default function BulkAssignmentBar({
  selectedCount,
  connections,
  categories,
  leads,
  busy,
  onClear,
  onApply,
}: {
  selectedCount: number
  connections: AdminDistributionChannel[]
  categories: string[]
  leads: Array<{ id: string; name: string }>
  busy: boolean
  onClear: () => void
  onApply: (
    categories: string[],
    leadIds: string[],
    strategy: BulkAssignmentStrategy,
  ) => Promise<void>
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [selectedLeads, setSelectedLeads] = useState<string[]>([])
  const [strategy, setStrategy] = useState<BulkAssignmentStrategy>('replace')
  const [categoryQuery, setCategoryQuery] = useState('')
  const [leadQuery, setLeadQuery] = useState('')
  const [confirming, setConfirming] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const emptyCategories = !selectedCategories.length
  const emptyLeads = !selectedLeads.length
  const needsConfirmation =
    strategy === 'replace' &&
    (emptyCategories ||
      emptyLeads ||
      connections.some((row) => row.leaderIds.some((id) => !selectedLeads.includes(id))))
  const disabled = busy || (strategy === 'append' && emptyCategories && emptyLeads)

  useLayoutEffect(() => {
    if (!open) return
    const target = busy ? dialog : confirming ? cancel : closeButton
    target.current?.focus()
  }, [open, confirming, busy])

  const close = () => {
    if (busy) return
    setOpen(false)
    setConfirming(false)
    setSelectedCategories([])
    setSelectedLeads([])
    setStrategy('replace')
    setCategoryQuery('')
    setLeadQuery('')
    trigger.current?.focus()
  }

  const handleKey = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    }
    if (event.key !== 'Tab') return
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled')
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    if (
      busy ||
      (event.shiftKey
        ? event.target === first || event.target === event.currentTarget
        : event.target === last)
    ) {
      event.preventDefault()
      if (!busy) (event.shiftKey ? last : first)?.focus()
    }
  }
  const filteredCategories = useMemo(
    () =>
      categories.filter((value) =>
        value.toLocaleLowerCase().includes(categoryQuery.trim().toLocaleLowerCase()),
      ),
    [categories, categoryQuery],
  )
  const filteredLeads = useMemo(
    () =>
      leads.filter((value) =>
        value.name.toLocaleLowerCase().includes(leadQuery.trim().toLocaleLowerCase()),
      ),
    [leads, leadQuery],
  )
  const toggle = (values: string[], value: string, checked: boolean) =>
    checked ? [...values, value] : values.filter((item) => item !== value)
  const submit = async () => {
    if (disabled) return
    if (needsConfirmation && !confirming) {
      setConfirming(true)
      return
    }
    await onApply(selectedCategories, selectedLeads, strategy)
    close()
  }
  if (!selectedCount) return null
  return (
    <>
      <div
        className={CH.bulkBar}
        role="region"
        aria-label={t('Thao tác hàng loạt', 'Bulk actions')}
      >
        <span className={CH.bulkCount}>
          <Layers3 size={16} />
          {t(
            `Đã chọn ${selectedCount} kênh`,
            `${selectedCount} channel${selectedCount === 1 ? '' : 's'} selected`,
          )}
        </span>
        <div>
          <button type="button" className={CH.btnSecondary} onClick={onClear}>
            {t('Bỏ chọn', 'Clear selection')}
          </button>
          <button
            ref={trigger}
            type="button"
            className={CH.btnPrimary}
            disabled={busy}
            onClick={() => setOpen(true)}
          >
            {t('Gán hàng loạt', 'Bulk assign')}
          </button>
        </div>
      </div>
      {open && (
        <div
          className={CH.bulkBackdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              event.preventDefault()
              close()
            }
          }}
        >
          <section
            className={CH.bulkDialog}
            ref={dialog}
            tabIndex={-1}
            onKeyDown={handleKey}
            aria-busy={busy}
            role="dialog"
            aria-modal="true"
            aria-labelledby="channel-bulk-title"
          >
            <header>
              <div>
                <h2 id="channel-bulk-title">{t('Gán hàng loạt', 'Bulk assignment')}</h2>
                <p>
                  {t(
                    `Cập nhật ${selectedCount} kênh đã chọn.`,
                    `Update ${selectedCount} selected channel${selectedCount === 1 ? '' : 's'}.`,
                  )}
                </p>
              </div>
              <button
                type="button"
                className={CH.closeBtn}
                aria-label={t('Đóng', 'Close')}
                disabled={busy}
                ref={closeButton}
                onClick={close}
              >
                <X size={18} />
              </button>
            </header>
            {confirming && (
              <RemovalWarning
                connections={connections}
                leaderIds={selectedLeads}
                emptyCategories={emptyCategories}
              />
            )}
            <div className={CH.bulkContent} hidden={confirming}>
              <fieldset disabled={busy || confirming}>
                <legend>{t('Danh mục sản phẩm', 'Product categories')}</legend>
                {categories.length > 6 && (
                  <label className={CH.drawerSearch}>
                    <Search size={14} />
                    <input
                      value={categoryQuery}
                      placeholder={t('Tìm danh mục…', 'Search categories…')}
                      aria-label={t('Tìm danh mục', 'Search categories')}
                      onChange={(event) => setCategoryQuery(event.target.value)}
                    />
                  </label>
                )}
                <div className={CH.bulkOptions}>
                  {filteredCategories.map((category) => (
                    <label key={category}>
                      <input
                        type="checkbox"
                        checked={selectedCategories.includes(category)}
                        onChange={(event) =>
                          setSelectedCategories((current) =>
                            toggle(current, category, event.target.checked),
                          )
                        }
                      />
                      {category}
                    </label>
                  ))}
                  {!filteredCategories.length && (
                    <p>{t('Không có danh mục phù hợp.', 'No matching categories.')}</p>
                  )}
                </div>
              </fieldset>
              <fieldset disabled={busy || confirming}>
                <legend>{t('Lead phụ trách', 'Assigned Leads')}</legend>
                {leads.length > 4 && (
                  <label className={CH.drawerSearch}>
                    <Search size={14} />
                    <input
                      value={leadQuery}
                      placeholder={t('Tìm Lead…', 'Search Leads…')}
                      aria-label={t('Tìm Lead', 'Search Leads')}
                      onChange={(event) => setLeadQuery(event.target.value)}
                    />
                  </label>
                )}
                <div className={CH.bulkOptions}>
                  {filteredLeads.map((lead) => (
                    <label key={lead.id}>
                      <input
                        type="checkbox"
                        checked={selectedLeads.includes(lead.id)}
                        onChange={(event) =>
                          setSelectedLeads((current) =>
                            toggle(current, lead.id, event.target.checked),
                          )
                        }
                      />
                      {lead.name}
                    </label>
                  ))}
                  {!filteredLeads.length && (
                    <p>{t('Không có Lead phù hợp.', 'No matching Leads.')}</p>
                  )}
                </div>
              </fieldset>
              <fieldset disabled={busy || confirming} className={CH.bulkStrategy}>
                <legend>{t('Cách áp dụng', 'Assignment strategy')}</legend>
                <label>
                  <input
                    type="radio"
                    name="bulk-strategy"
                    checked={strategy === 'replace'}
                    onChange={() => setStrategy('replace')}
                  />
                  {t('Thay thế toàn bộ', 'Replace existing assignments')}
                </label>
                <label>
                  <input
                    type="radio"
                    name="bulk-strategy"
                    checked={strategy === 'append'}
                    onChange={() => setStrategy('append')}
                  />
                  {t('Thêm vào danh sách hiện có', 'Add to existing assignments')}
                </label>
              </fieldset>
            </div>
            <footer>
              <button
                type="button"
                className={CH.btnSecondary}
                disabled={busy}
                ref={cancel}
                onClick={close}
              >
                {t('Hủy', 'Cancel')}
              </button>
              <button
                type="button"
                className={CH.btnPrimary}
                disabled={disabled}
                onClick={() => void submit()}
              >
                {busy
                  ? t('Đang cập nhật…', 'Updating…')
                  : confirming
                    ? t('Xác nhận gỡ', 'Confirm removal')
                    : t('Cập nhật kênh', 'Update channels')}
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  )
}
