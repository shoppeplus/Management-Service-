import { useMemo, useState } from 'react'
import { Layers3, Search, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import type { BulkAssignmentStrategy } from './channelDistributionTypes'

export default function BulkAssignmentBar({
  selectedCount,
  categories,
  leads,
  busy,
  onClear,
  onApply,
}: {
  selectedCount: number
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
    await onApply(selectedCategories, selectedLeads, strategy)
    setOpen(false)
    setSelectedCategories([])
    setSelectedLeads([])
  }
  if (!selectedCount) return null
  return (
    <>
      <div
        className="channel-bulk-bar"
        role="region"
        aria-label={t('Thao tác hàng loạt', 'Bulk actions')}
      >
        <span className="channel-bulk-count">
          <Layers3 size={16} />
          {t(`Đã chọn ${selectedCount} kênh`, `${selectedCount} channels selected`)}
        </span>
        <div>
          <button type="button" className="channel-button-secondary" onClick={onClear}>
            {t('Bỏ chọn', 'Clear selection')}
          </button>
          <button type="button" className="channel-button-primary" onClick={() => setOpen(true)}>
            {t('Gán hàng loạt', 'Bulk assign')}
          </button>
        </div>
      </div>
      {open && (
        <div
          className="channel-bulk-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) setOpen(false)
          }}
        >
          <section
            className="channel-bulk-dialog"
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
                    `Update ${selectedCount} selected channels.`,
                  )}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('Đóng', 'Close')}
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                <X size={18} />
              </button>
            </header>
            <div className="channel-bulk-content">
              <fieldset>
                <legend>{t('Danh mục sản phẩm', 'Product categories')}</legend>
                {categories.length > 6 && (
                  <label className="channel-drawer-search">
                    <Search size={14} />
                    <input
                      value={categoryQuery}
                      placeholder={t('Tìm danh mục…', 'Search categories…')}
                      aria-label={t('Tìm danh mục', 'Search categories')}
                      onChange={(event) => setCategoryQuery(event.target.value)}
                    />
                  </label>
                )}
                <div className="channel-bulk-options">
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
              <fieldset>
                <legend>{t('Lead phụ trách', 'Assigned Leads')}</legend>
                {leads.length > 4 && (
                  <label className="channel-drawer-search">
                    <Search size={14} />
                    <input
                      value={leadQuery}
                      placeholder={t('Tìm Lead…', 'Search Leads…')}
                      aria-label={t('Tìm Lead', 'Search Leads')}
                      onChange={(event) => setLeadQuery(event.target.value)}
                    />
                  </label>
                )}
                <div className="channel-bulk-options">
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
              <fieldset className="channel-bulk-strategy">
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
                className="channel-button-secondary"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                {t('Hủy', 'Cancel')}
              </button>
              <button
                type="button"
                className="channel-button-primary"
                disabled={busy || !selectedCount}
                onClick={() => void submit()}
              >
                {busy ? t('Đang cập nhật…', 'Updating…') : t('Cập nhật kênh', 'Update channels')}
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  )
}
