import { CheckCircle2, CircleAlert, MessageSquareText, Pencil, Users } from 'lucide-react'
import { useI18n } from '../../i18n'
import type {
  AdminDistributionChannel,
  ChannelDistributionSnapshot,
  LeadDistributionChannel,
} from '../../services/channelDistribution'
import { ChannelIcon } from '../shared'

type Connection = AdminDistributionChannel | LeadDistributionChannel

const platformName = (channel: Connection['channel'], t: (vi: string, en: string) => string) => {
  const labels: Record<Connection['channel'], [string, string]> = {
    messenger: ['Messenger', 'Messenger'],
    telegram: ['Telegram', 'Telegram'],
    tiktok: ['TikTok Shop', 'TikTok Shop'],
    shopee: ['Shopee', 'Shopee'],
    lazada: ['Lazada', 'Lazada'],
  }
  return t(...labels[channel])
}

function CompactPeople({ names }: { names: string[] }) {
  const { t } = useI18n()
  const shown = names.slice(0, 2)
  const extra = names.length - shown.length
  return (
    <div className="channel-table-people" title={names.join(', ')}>
      {shown.length ? (
        shown.map((name, index) => (
          <span
            className="channel-table-avatar"
            style={{ zIndex: shown.length - index }}
            key={`${name}-${index}`}
            title={name}
          >
            {name.trim().charAt(0).toUpperCase()}
          </span>
        ))
      ) : (
        <span className="channel-unassigned-label">
          {t('Chưa có người phụ trách', 'No assignee')}
        </span>
      )}
      {extra > 0 && <span className="channel-table-more">+{extra}</span>}
      {names.length > 0 && (
        <span className="channel-table-names">{names.slice(0, 2).join(', ')}</span>
      )}
    </div>
  )
}

function CompactCategories({ categories }: { categories: string[] }) {
  const { t } = useI18n()
  return categories.length ? (
    <div className="channel-table-tags" title={categories.join(', ')}>
      {categories.slice(0, 3).map((category) => (
        <span key={category}>{category}</span>
      ))}
      {categories.length > 3 && (
        <span className="channel-table-more" title={categories.slice(3).join(', ')}>
          +{categories.length - 3}
        </span>
      )}
    </div>
  ) : (
    <span className="channel-unassigned-label">{t('Chưa gán', 'Not assigned')}</span>
  )
}

export default function ChannelDistributionTable({
  snapshot,
  connections,
  selectedIds,
  onToggle,
  onTogglePage,
  onEdit,
}: {
  snapshot: ChannelDistributionSnapshot
  connections: Connection[]
  selectedIds: string[]
  onToggle: (id: string, selected: boolean) => void
  onTogglePage: (selected: boolean) => void
  onEdit: (id: string) => void
}) {
  const { t } = useI18n()
  const isAdmin = snapshot.role === 'admin'
  const allSelected =
    isAdmin && connections.length > 0 && connections.every((item) => selectedIds.includes(item.id))
  return (
    <div className="channel-table-wrap">
      <table className={`channel-distribution-table ${isAdmin ? 'is-admin' : 'is-manager'}`}>
        <thead>
          <tr>
            {isAdmin && (
              <th className="channel-select-cell">
                <input
                  type="checkbox"
                  aria-label={t('Chọn tất cả trang này', 'Select all on this page')}
                  checked={allSelected}
                  onChange={(event) => onTogglePage(event.target.checked)}
                />
              </th>
            )}
            <th>{t('Kênh & tài khoản', 'Channel & account')}</th>
            <th>{t('Danh mục sản phẩm', 'Product categories')}</th>
            <th>
              {isAdmin ? t('Lead phụ trách', 'Assigned Leads') : t('Sale trong nhóm', 'Team sales')}
            </th>
            <th>{t('Trạng thái', 'Status')}</th>
            <th>{t('Thao tác', 'Actions')}</th>
          </tr>
        </thead>
        <tbody>
          {connections.map((connection) => {
            const managerConnection = 'saleIds' in connection ? connection : null
            const names = managerConnection
              ? managerConnection.saleIds.map((id) =>
                  snapshot.role === 'manager'
                    ? (snapshot.salesOptions.find((person) => person.id === id)?.name ?? id)
                    : id,
                )
              : 'leaderIds' in connection
                ? connection.leaderIds.map((id) =>
                    snapshot.role === 'admin'
                      ? (snapshot.leaders.find((person) => person.id === id)?.name ?? id)
                      : id,
                  )
                : []
            const configured =
              connection.categories.length > 0 &&
              (managerConnection
                ? managerConnection.saleIds.length > 0
                : 'leaderIds' in connection && connection.leaderIds.length > 0)
            const status = managerConnection ? (
              <span className="channel-table-status is-pending">
                <MessageSquareText size={13} />
                {t(
                  `${managerConnection.unassignedOpenCount} chờ gán`,
                  `${managerConnection.unassignedOpenCount} awaiting`,
                )}
              </span>
            ) : configured ? (
              <span className="channel-table-status is-configured">
                <CheckCircle2 size={13} /> {t('Đã cấu hình', 'Configured')}
              </span>
            ) : (
              <span className="channel-table-status needs-setup">
                <CircleAlert size={13} />
                {'leaderIds' in connection && !connection.leaderIds.length
                  ? t('Thiếu Lead', 'Lead needed')
                  : t('Chưa gán danh mục', 'Category needed')}
              </span>
            )
            const peopleLabel = managerConnection
              ? t(
                  `${managerConnection.saleIds.length} Sale`,
                  `${managerConnection.saleIds.length} sales`,
                )
              : t(
                  `${'leaderIds' in connection ? connection.leaderIds.length : 0} Lead`,
                  `${'leaderIds' in connection ? connection.leaderIds.length : 0} Leads`,
                )
            return (
              <tr key={connection.id}>
                {isAdmin && (
                  <td className="channel-select-cell">
                    <input
                      type="checkbox"
                      aria-label={t(
                        `Chọn ${connection.accountName}`,
                        `Select ${connection.accountName}`,
                      )}
                      checked={selectedIds.includes(connection.id)}
                      onChange={(event) => onToggle(connection.id, event.target.checked)}
                    />
                  </td>
                )}
                <td>
                  <div className="channel-table-account">
                    <span className={`channel-platform-icon channel-brand-${connection.channel}`}>
                      <ChannelIcon channel={connection.channel} size={17} />
                    </span>
                    <span>
                      <strong title={connection.accountName}>{connection.accountName}</strong>
                      <small>{platformName(connection.channel, t)}</small>
                    </span>
                  </div>
                </td>
                <td>
                  <CompactCategories categories={connection.categories} />
                </td>
                <td>
                  <div className="channel-table-assignees">
                    <CompactPeople names={names} />
                    {managerConnection && (
                      <small>
                        <Users size={12} /> {peopleLabel}
                      </small>
                    )}
                  </div>
                </td>
                <td>{status}</td>
                <td>
                  <button
                    type="button"
                    className="channel-table-action"
                    aria-label={
                      isAdmin
                        ? t(
                            `Phân công ${connection.accountName}`,
                            `Assign ${connection.accountName}`,
                          )
                        : t(
                            `Chia hội thoại ${connection.accountName}`,
                            `Distribute conversations for ${connection.accountName}`,
                          )
                    }
                    onClick={() => onEdit(connection.id)}
                  >
                    {isAdmin ? <Pencil size={14} /> : <MessageSquareText size={14} />}
                    {isAdmin ? t('Phân công', 'Assign') : t('Chia hội thoại', 'Distribute')}
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!connections.length && (
        <p className="channel-table-empty">
          {t('Không có kênh trong trang này.', 'No channels on this page.')}
        </p>
      )}
    </div>
  )
}
