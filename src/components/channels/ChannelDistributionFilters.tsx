import { LayoutGrid, Search, SlidersHorizontal, Table2 } from 'lucide-react'
import { useI18n } from '../../i18n'
import type {
  AdminDistributionChannel,
  LeadDistributionChannel,
} from '../../services/channelDistribution'
import ChannelFilterDropdown, { type ChannelFilterOption } from './ChannelFilterDropdown'

export type PlatformFilter = 'all' | 'messenger' | 'telegram' | 'tiktok' | 'shopee' | 'lazada'
export type AssignmentFilter = 'all' | 'configured' | 'needs_setup'
export type OwnerFilter = 'all' | 'unassigned' | string
export type DistributionView = 'table' | 'cards'
type Connection = AdminDistributionChannel | LeadDistributionChannel

const platformNames: Record<Exclude<PlatformFilter, 'all'>, [string, string]> = {
  messenger: ['Messenger', 'Messenger'],
  telegram: ['Telegram', 'Telegram'],
  tiktok: ['TikTok Shop', 'TikTok Shop'],
  shopee: ['Shopee', 'Shopee'],
  lazada: ['Lazada', 'Lazada'],
}

export default function ChannelDistributionFilters({
  connections,
  people,
  isManager,
  search,
  platform,
  assignment,
  owner,
  view,
  onSearch,
  onPlatform,
  onAssignment,
  onOwner,
  onView,
}: {
  connections: Connection[]
  people: Array<{ id: string; name: string }>
  isManager: boolean
  search: string
  platform: PlatformFilter
  assignment: AssignmentFilter
  owner: OwnerFilter
  view: DistributionView
  onSearch: (value: string) => void
  onPlatform: (value: PlatformFilter) => void
  onAssignment: (value: AssignmentFilter) => void
  onOwner: (value: OwnerFilter) => void
  onView: (value: DistributionView) => void
}) {
  const { t } = useI18n()
  const availablePlatforms = [...new Set(connections.map((item) => item.channel))]
  const isConfigured = (connection: Connection) =>
    'saleIds' in connection
      ? connection.saleIds.length > 0
      : connection.categories.length > 0 && connection.leaderIds.length > 0
  const assignmentOptions: ChannelFilterOption[] = [
    { value: 'all', label: t('Mọi trạng thái', 'All statuses'), count: connections.length },
    {
      value: 'configured',
      label: t('Đã cấu hình', 'Configured'),
      count: connections.filter(isConfigured).length,
    },
    {
      value: 'needs_setup',
      label: t('Cần cấu hình', 'Needs setup'),
      count: connections.filter((connection) => !isConfigured(connection)).length,
    },
  ]
  const ownerCounts = new Map<string, number>()
  let unassignedCount = 0
  for (const connection of connections) {
    const ownerIds = 'saleIds' in connection ? connection.saleIds : connection.leaderIds
    if (!ownerIds.length) unassignedCount += 1
    for (const id of ownerIds) ownerCounts.set(id, (ownerCounts.get(id) ?? 0) + 1)
  }
  const ownerOptions: ChannelFilterOption[] = [
    { value: 'all', label: t('Mọi người phụ trách', 'All assignees') },
    {
      value: 'unassigned',
      label: t('Chưa có người phụ trách', 'Unassigned'),
      count: unassignedCount,
    },
    ...people.map((person) => ({
      value: person.id,
      label: person.name,
      count: ownerCounts.get(person.id) ?? 0,
    })),
  ]
  return (
    <div className="channel-filter-toolbar">
      <div className="channel-filter-search-row">
        <label className="channel-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={search}
            aria-label={t('Tìm tên tài khoản kênh', 'Search channel account')}
            placeholder={t('Tìm kênh…', 'Search channels…')}
            onChange={(event) => onSearch(event.target.value)}
          />
        </label>
        <div
          className="channel-view-switcher"
          role="group"
          aria-label={t('Chế độ xem', 'View mode')}
        >
          <button
            type="button"
            aria-label={t('Bảng gọn', 'Table view')}
            title={t('Bảng gọn', 'Table view')}
            aria-pressed={view === 'table'}
            className={view === 'table' ? 'active' : ''}
            onClick={() => onView('table')}
          >
            <Table2 size={16} />
          </button>
          <button
            type="button"
            aria-label={t('Thẻ', 'Card view')}
            title={t('Thẻ', 'Card view')}
            aria-pressed={view === 'cards'}
            className={view === 'cards' ? 'active' : ''}
            onClick={() => onView('cards')}
          >
            <LayoutGrid size={16} />
          </button>
        </div>
      </div>
      <div className="channel-filter-options-row">
        <div className="channel-filter-pills" role="group" aria-label={t('Nền tảng', 'Platforms')}>
          <button
            type="button"
            className={platform === 'all' ? 'active' : ''}
            aria-pressed={platform === 'all'}
            onClick={() => onPlatform('all')}
          >
            {t('Tất cả', 'All')} <span>{connections.length}</span>
          </button>
          {availablePlatforms.map((id) => (
            <button
              type="button"
              key={id}
              className={platform === id ? 'active' : ''}
              aria-pressed={platform === id}
              onClick={() => onPlatform(id)}
            >
              {t(...platformNames[id])}
              <span>{connections.filter((item) => item.channel === id).length}</span>
            </button>
          ))}
        </div>
        <div className="channel-filter-controls">
          <div className="channel-filter-control">
            <SlidersHorizontal size={14} aria-hidden="true" />
            <ChannelFilterDropdown
              label={t('Lọc trạng thái phân công', 'Filter assignment status')}
              value={assignment}
              options={assignmentOptions}
              onChange={(value) => onAssignment(value as AssignmentFilter)}
            />
          </div>
          <div className="channel-filter-control">
            <ChannelFilterDropdown
              label={
                isManager
                  ? t('Lọc Sale phụ trách', 'Filter by assigned Sale')
                  : t('Lọc Lead phụ trách', 'Filter by assigned Lead')
              }
              value={owner}
              options={ownerOptions}
              searchable
              onChange={onOwner}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
