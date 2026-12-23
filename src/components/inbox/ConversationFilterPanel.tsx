import type { InboxData } from '../../types/inbox'
import { CHANNELS, STATUS_LABELS } from '../../lib/inbox'
import type { InboxFilters } from '../../lib/inbox'
import { useI18n } from '../../i18n'
import { INBOX_LIST } from '../inboxListClasses'

export function ConversationFilterPanel({
  data,
  filters,
  currentShopId,
  tiktokShops,
  onFilters,
  onClear,
}: {
  data: InboxData
  filters: InboxFilters
  currentShopId: string
  tiktokShops: { shopId: string; accountName: string }[]
  onFilters: (patch: Partial<InboxFilters>) => void
  onClear: () => void
}) {
  const { t, label } = useI18n()

  return (
    <div className={INBOX_LIST.filters}>
      <label>
        {t('Kênh', 'Channel')}
        <select
          aria-label={t('Lọc theo kênh', 'Filter by channel')}
          value={filters.channel}
          onChange={(e) => onFilters({ channel: e.target.value as InboxFilters['channel'] })}
        >
          <option value="all">{t('Tất cả kênh', 'All channels')}</option>
          {CHANNELS.map((c) => (
            <option key={c.id} value={c.id}>
              {label(c.label)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('Phân loại khách', 'Customer tenure')}
        <select
          aria-label={t('Lọc theo khách mới hoặc khách cũ', 'Filter by customer tenure')}
          value={filters.tenure ?? 'all'}
          onChange={(e) => onFilters({ tenure: e.target.value as InboxFilters['tenure'] })}
        >
          <option value="all">{t('Tất cả khách hàng', 'All customers')}</option>
          <option value="new">{t('Khách mới', 'New customers')}</option>
          <option value="existing">{t('Khách cũ', 'Existing customers')}</option>
          <option value="unknown">{t('Chưa inbox', 'No inbound yet')}</option>
        </select>
      </label>
      <label>
        {t('Tiềm năng', 'Potential')}
        <select
          aria-label={t('Lọc theo tiềm năng', 'Filter by potential')}
          value={filters.potentialStatus ?? 'all'}
          onChange={(e) =>
            onFilters({ potentialStatus: e.target.value as InboxFilters['potentialStatus'] })
          }
        >
          <option value="all">{t('Tất cả đánh giá', 'All ratings')}</option>
          <option value="potential">{t('Tiềm năng', 'Potential')}</option>
          <option value="non_potential">{t('Không tiềm năng', 'Not potential')}</option>
          <option value="unrated">{t('Chưa đánh giá', 'Unrated')}</option>
        </select>
      </label>
      <label>
        {t('Phụ trách', 'Assignee')}
        <select
          aria-label={t('Lọc theo nhân viên', 'Filter by assignee')}
          value={filters.assignee}
          onChange={(e) => onFilters({ assignee: e.target.value })}
        >
          <option value="all">{t('Tất cả nhân viên', 'All teammates')}</option>
          <option value="unassigned">{label('Unassigned')}</option>
          {data.agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('Trạng thái', 'Status')}
        <select
          aria-label={t('Lọc theo trạng thái', 'Filter by status')}
          value={filters.status}
          onChange={(e) => onFilters({ status: e.target.value as InboxFilters['status'] })}
        >
          <option value="all">{t('Tất cả trạng thái', 'All statuses')}</option>
          {Object.entries(STATUS_LABELS).map(([id, statusLabel]) => (
            <option key={id} value={id}>
              {label(statusLabel)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('Tài khoản TikTok Shop', 'TikTok Shop account')}
        <select
          aria-label={t('Lọc theo tài khoản TikTok Shop', 'Filter by TikTok Shop account')}
          value={currentShopId}
          onChange={(e) => onFilters({ shopId: e.target.value })}
        >
          <option value="all">
            {t('Tất cả tài khoản TikTok Shop', 'All TikTok Shop accounts')}
          </option>
          {tiktokShops.map((shop) => (
            <option key={shop.shopId} value={shop.shopId}>
              {shop.accountName}
            </option>
          ))}
        </select>
      </label>
      <button className={INBOX_LIST.textButton} onClick={onClear}>
        {t('Đặt lại bộ lọc', 'Reset filters')}
      </button>
    </div>
  )
}
