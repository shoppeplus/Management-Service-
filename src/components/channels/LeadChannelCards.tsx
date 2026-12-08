import { MessageSquareText, Users } from 'lucide-react'
import { useI18n } from '../../i18n'
import type {
  LeadDistributionChannel,
  LeadDistributionSnapshot,
} from '../../services/channelDistribution'
import { ChannelIcon } from '../shared'

const platformName = (
  channel: LeadDistributionChannel['channel'],
  t: (vi: string, en: string) => string,
) => {
  const labels: Record<LeadDistributionChannel['channel'], [string, string]> = {
    messenger: ['Messenger', 'Messenger'],
    telegram: ['Telegram', 'Telegram'],
    tiktok: ['TikTok Shop', 'TikTok Shop'],
    shopee: ['Shopee', 'Shopee'],
    lazada: ['Lazada', 'Lazada'],
  }
  return t(...labels[channel])
}

export default function LeadChannelCards({
  snapshot,
  connections,
  hasFilters,
  onClearFilters,
  onEdit,
}: {
  snapshot: LeadDistributionSnapshot
  connections: LeadDistributionChannel[]
  hasFilters: boolean
  onClearFilters: () => void
  onEdit: (connectionId: string) => void
}) {
  const { t } = useI18n()
  if (!connections.length) {
    return (
      <div className="channel-empty-state">
        <span className="channel-empty-icon">
          <Users size={22} />
        </span>
        <h3>
          {hasFilters
            ? t('Không tìm thấy kênh phù hợp', 'No matching channels')
            : t('Chưa có kênh được phân bổ', 'No channels assigned')}
        </h3>
        <p>
          {hasFilters
            ? t(
                'Thử đổi từ khóa hoặc bộ lọc để xem thêm kênh.',
                'Try another search or filter to see more channels.',
              )
            : t(
                'Kênh sẽ xuất hiện tại đây sau khi Admin phân công cho bạn.',
                'Channels will appear here after an Admin assigns them to you.',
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
        const saleNames = connection.saleIds.map(
          (id) => snapshot.salesOptions.find((sale) => sale.id === id)?.name ?? id,
        )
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
              <span className="channel-pending-pill">
                <MessageSquareText size={14} />
                {t(
                  `${connection.unassignedOpenCount} chờ gán`,
                  `${connection.unassignedOpenCount} awaiting`,
                )}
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
                <small>{t('Sale trong nhóm', 'Team sales')}</small>
                <span title={saleNames.join(', ')}>
                  {saleNames.length
                    ? `${saleNames.slice(0, 2).join(', ')}${saleNames.length > 2 ? ` +${saleNames.length - 2}` : ''}`
                    : t('Chưa có Sale', 'No sales assigned')}
                </span>
              </div>
            </div>
            <footer className="channel-card-footer">
              <span className="channel-draft-state">
                <span />
                {t(`${saleNames.length} Sale được chọn`, `${saleNames.length} sales selected`)}
              </span>
              <button
                type="button"
                className="channel-button-primary"
                aria-label={t(
                  `Chia hội thoại ${connection.accountName}`,
                  `Distribute conversations for ${connection.accountName}`,
                )}
                onClick={() => onEdit(connection.id)}
              >
                <MessageSquareText size={14} />
                {t('Chia hội thoại', 'Distribute')}
              </button>
            </footer>
          </article>
        )
      })}
    </div>
  )
}
