import { ChevronRight, Link2 } from 'lucide-react'
import { CHANNELS } from '../../lib/inbox'
import type { Channel } from '../../types/inbox'
import { useI18n } from '../../i18n'
import { ChannelIcon } from '../shared'

const liveChannels = new Set<Channel>(['tiktok', 'messenger'])

export function ChannelBar({
  channel,
  onChannel,
  mode,
  onConnections,
  canManageConnections = true,
}: {
  channel: Channel | 'all'
  onChannel: (channel: Channel | 'all') => void
  mode: 'demo' | 'live'
  onConnections: () => void
  canManageConnections?: boolean
}) {
  const { locale, setLocale, t, label } = useI18n()
  const visibleChannels = CHANNELS.filter((c) => mode === 'demo' || liveChannels.has(c.id))
  return (
    <header className="channel-bar">
      <div className="workspace-brand">
        <h1 className="sr-only">{label('Inbox')}</h1>
        <span className="ommi-logo-frame" aria-hidden="true">
          <img src="/ommi-x-mark.png" alt="" />
        </span>
        <span className="brand-name">Ommi-X</span>
        <span className="header-divider" />
        <span className="workspace-label">
          {t('Không gian làm việc', 'Workspace')} <ChevronRight size={12} />{' '}
          <strong>{label('Inbox')}</strong>
        </span>
      </div>
      <div className="channel-integrations" aria-label={t('Lọc theo kênh', 'Filter by channel')}>
        {visibleChannels.map((c) => (
          <button
            key={c.id}
            className={`integration-button ${channel === c.id ? 'active' : ''}`}
            aria-label={t(`Lọc ${label(c.label)}`, `Filter ${c.label}`)}
            aria-pressed={channel === c.id}
            title={`${label(c.label)} · ${mode === 'demo' ? t('Kết nối mô phỏng', 'Simulated connection') : t('Chưa xác minh kết nối', 'Connection unverified')}`}
            onClick={() => onChannel(channel === c.id ? 'all' : c.id)}
          >
            <ChannelIcon channel={c.id} size={20} />
            <span className={`connection-dot ${mode === 'live' ? 'unverified' : ''}`} />
          </button>
        ))}
        {canManageConnections && (
          <button
            className="integration-button manage-connections"
            onClick={onConnections}
            aria-label={t('Quản lý nguồn tin nhắn', 'Manage message sources')}
            title={t('Quản lý nguồn tin nhắn', 'Manage message sources')}
          >
            <Link2 size={19} />
          </button>
        )}
      </div>
      <div
        className="language-switch"
        role="group"
        aria-label={t('Ngôn ngữ giao diện', 'Interface language')}
      >
        <button
          type="button"
          lang="vi"
          aria-label="Tiếng Việt"
          title="Tiếng Việt"
          aria-pressed={locale === 'vi'}
          onClick={() => setLocale('vi')}
        >
          VI
        </button>
        <button
          type="button"
          lang="en"
          aria-label="English"
          title="English"
          aria-pressed={locale === 'en'}
          onClick={() => setLocale('en')}
        >
          EN
        </button>
      </div>
      <div className="environment-pill">
        <span className="environment-dot" />
        {mode === 'demo'
          ? t('Không gian Demo', 'Demo workspace')
          : t('Không gian trực tiếp', 'Live workspace')}
      </div>
    </header>
  )
}
