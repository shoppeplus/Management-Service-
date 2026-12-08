import { CircleAlert, CheckCircle2, Pencil } from 'lucide-react'
import { useI18n } from '../../i18n'
import type {
  AdminDistributionChannel,
  DistributionPerson,
} from '../../services/channelDistribution'
import { ChannelIcon } from '../shared'

const platformName = (
  channel: AdminDistributionChannel['channel'],
  t: (vi: string, en: string) => string,
) => {
  const labels: Record<AdminDistributionChannel['channel'], [string, string]> = {
    messenger: ['Messenger', 'Messenger'],
    telegram: ['Telegram', 'Telegram'],
    tiktok: ['TikTok Shop', 'TikTok Shop'],
    shopee: ['Shopee', 'Shopee'],
    lazada: ['Lazada', 'Lazada'],
  }
  return t(...labels[channel])
}

export default function AdminChannelCards({
  connections,
  leaders,
  hasFilters,
  onClearFilters,
  onEdit,
}: {
  connections: AdminDistributionChannel[]
  leaders: DistributionPerson[]
  hasFilters: boolean
  onClearFilters: () => void
  onEdit: (connectionId: string) => void
}) {
  const { t } = useI18n()
  if (!connections.length) {
    return (
      <div className="channel-empty-state">
        <span className="channel-empty-icon">
          <CircleAlert size={22} />
        </span>
        <h3>
          {hasFilters
            ? t('Không tìm thấy kênh phù hợp', 'No matching channels')
            : t('Chưa có kênh kết nối', 'No connected channels')}
        </h3>
        <p>
          {hasFilters
            ? t(
                'Thử đổi từ khóa hoặc bộ lọc để xem thêm kênh.',
                'Try another search or filter to see more channels.',
              )
            : t(
                'Kết nối một kênh để bắt đầu cấu hình danh mục và Lead phụ trách.',
                'Connect a channel to configure its categories and assigned leads.',
              )}
        </p>
        {hasFilters && (
          <button type="button" className="channel-text-button" onClick={onClearFilters}>
            {t('Xóa bộ lọc', 'Clear filters')}
          </button>
        )}
      </div>
    )
  }
  return (
    <div className="channel-distribution-grid">
      {connections.map((connection) => {
        const configured = connection.categories.length > 0 && connection.leaderIds.length > 0
        const leaderNames = connection.leaderIds.map(
          (id) => leaders.find((leader) => leader.id === id)?.name ?? id,
        )
        const status = !connection.leaderIds.length
          ? t('Thiếu Lead', 'Lead needed')
          : !connection.categories.length
            ? t('Chưa gán danh mục', 'Category needed')
            : t('Đã cấu hình', 'Configured')
        return (
          <article className="channel-distribution-card channel-card-summary" key={connection.id}>
            <header className="channel-card-header">
              <span className={`channel-platform-icon channel-brand-${connection.channel}`}>
                <ChannelIcon channel={connection.channel} size={19} />
              </span>
              <span className="channel-card-title">
                <strong title={connection.accountName}>{connection.accountName}</strong>
                <small>{platformName(connection.channel, t)}</small>
              </span>
              <span
                className={`channel-status-pill ${configured ? 'is-configured' : 'needs-setup'}`}
              >
                {configured ? <CheckCircle2 size={13} /> : <CircleAlert size={13} />}
                {status}
              </span>
            </header>
            <div className="channel-card-summary-body">
              <div>
                <small>{t('Danh mục', 'Categories')}</small>
                <span title={connection.categories.join(', ')}>
                  {connection.categories.length
                    ? `${connection.categories.slice(0, 3).join(', ')}${connection.categories.length > 3 ? ` +${connection.categories.length - 3}` : ''}`
                    : t('Chưa gán', 'Not assigned')}
                </span>
              </div>
              <div>
                <small>{t('Lead phụ trách', 'Assigned Leads')}</small>
                <span title={leaderNames.join(', ')}>
                  {leaderNames.length
                    ? `${leaderNames.slice(0, 2).join(', ')}${leaderNames.length > 2 ? ` +${leaderNames.length - 2}` : ''}`
                    : t('Chưa có Lead', 'No Lead assigned')}
                </span>
              </div>
            </div>
            <footer className="channel-card-footer">
              <span className={`channel-draft-state ${configured ? '' : 'is-dirty'}`}>
                <span />
                {configured ? t('Đã đồng bộ', 'Synced') : t('Cần cấu hình', 'Setup needed')}
              </span>
              <button
                type="button"
                className="channel-button-primary"
                aria-label={t(
                  `Phân công ${connection.accountName}`,
                  `Assign ${connection.accountName}`,
                )}
                onClick={() => onEdit(connection.id)}
              >
                <Pencil size={14} /> {t('Phân công', 'Assign')}
              </button>
            </footer>
          </article>
        )
      })}
    </div>
  )
}
