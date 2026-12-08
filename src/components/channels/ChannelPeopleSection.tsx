import type { ReactNode } from 'react'
import { Search } from 'lucide-react'
import { useI18n } from '../../i18n'

export default function ChannelPeopleSection({
  label,
  search,
  onSearch,
  people,
  selectedIds,
  busy,
  onToggle,
  onToggleAll,
  renderPerson,
}: {
  label: string
  search: string
  onSearch: (value: string) => void
  people: Array<{ id: string; name: string }>
  selectedIds: string[]
  busy: boolean
  onToggle: (id: string, checked: boolean) => void
  onToggleAll: () => void
  renderPerson?: (personId: string) => ReactNode
}) {
  const { t } = useI18n()
  const allSelected = people.length > 0 && people.every((person) => selectedIds.includes(person.id))
  return (
    <section className="channel-drawer-section">
      <div className="channel-drawer-section-heading">
        <div>
          <h3>{label}</h3>
          <small>{t(`${selectedIds.length} đã chọn`, `${selectedIds.length} selected`)}</small>
        </div>
        <button type="button" onClick={onToggleAll} disabled={!people.length || busy}>
          {allSelected ? t('Bỏ chọn', 'Clear') : t('Chọn tất cả', 'Select all')}
        </button>
      </div>
      {people.length > 4 && (
        <label className="channel-drawer-search">
          <Search size={14} />
          <input
            value={search}
            placeholder={t('Tìm nhân sự…', 'Search people…')}
            aria-label={t('Tìm nhân sự', 'Search people')}
            onChange={(event) => onSearch(event.target.value)}
          />
        </label>
      )}
      <div className="channel-drawer-checklist channel-drawer-people-list">
        {people.map((person) => (
          <label className="channel-drawer-option channel-drawer-person" key={person.id}>
            <input
              type="checkbox"
              aria-label={person.name}
              checked={selectedIds.includes(person.id)}
              disabled={busy}
              onChange={(event) => onToggle(person.id, event.target.checked)}
            />
            <span className="channel-person-avatar" aria-hidden="true">
              {person.name.trim().charAt(0).toUpperCase()}
            </span>
            <span className="channel-drawer-person-name">{person.name}</span>
            {renderPerson?.(person.id)}
          </label>
        ))}
        {!people.length && (
          <p className="channel-drawer-no-results">
            {t('Không có nhân sự phù hợp.', 'No matching people.')}
          </p>
        )}
      </div>
    </section>
  )
}
