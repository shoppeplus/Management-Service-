import { CircleAlert, Link2, RefreshCw } from 'lucide-react'
import { formatDate, formatTime } from '../../../lib/inbox'
import { ChannelIcon } from '../../shared'
import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'

export function renderTelegramConnections(model: ChannelConnectionsViewState) {
  const { t, locale, loading, busy, telegramConnections, sync, connect, statuses } = model
  return (
    <section className="connection-group">
      <h3>
        <ChannelIcon channel="telegram" size={16} />
        Telegram Bot
      </h3>
      <div className="connection-mode" role="note">
        <CircleAlert size={17} />
        <span>
          {t(
            'Nhập và kiểm tra token trong Cài đặt tích hợp trước. Sau khi liên kết bot, mở chat riêng, bấm Start rồi quay lại đây để đồng bộ tin nhắn.',
            'Enter and test the token in Integration Settings first. After connecting the bot, open its private chat, press Start, then return here to sync messages.',
          )}
        </span>
      </div>
      {loading ? (
        <p role="status">{t('Đang tải trạng thái Telegram…', 'Loading Telegram status…')}</p>
      ) : telegramConnections.length > 0 ? (
        telegramConnections.map((connection) => (
          <div className="connection-account" key={connection.id}>
            <div>
              <strong>{connection.accountName}</strong>
              <span className={`connection-state state-${connection.status}`}>
                {statuses[connection.status]}
              </span>
              {connection.detail && <small>{connection.detail}</small>}
              <small>
                {connection.lastSyncedAt
                  ? `${t('Lần đồng bộ cuối', 'Last sync')}: ${formatDate(connection.lastSyncedAt, locale)} ${formatTime(connection.lastSyncedAt, locale)}`
                  : t('Chưa đồng bộ tin nhắn', 'No messages synced yet')}
              </small>
            </div>
            <div className="connection-actions">
              {connection.status === 'connected' ? (
                <button
                  className="button button-secondary"
                  disabled={busy !== null}
                  onClick={() => void sync(connection)}
                >
                  <RefreshCw size={13} className={busy === connection.id ? 'spin' : ''} />
                  {busy === connection.id ? t('Đang đồng bộ…', 'Syncing…') : t('Đồng bộ', 'Sync')}
                </button>
              ) : (
                <button
                  className="button button-primary"
                  disabled={busy !== null}
                  onClick={() => void connect('telegram')}
                >
                  <Link2 size={13} />
                  {busy === 'telegram'
                    ? t('Đang liên kết…', 'Connecting…')
                    : t('Liên kết bot Telegram', 'Connect Telegram bot')}
                </button>
              )}
            </div>
          </div>
        ))
      ) : (
        <div className="connection-account">
          <div>
            <strong>
              {t('Chưa có bot Telegram được liên kết.', 'No Telegram bot connected.')}
            </strong>
          </div>
          <div className="connection-actions">
            <button
              className="button button-primary"
              disabled={busy !== null}
              onClick={() => void connect('telegram')}
            >
              <Link2 size={13} />
              {busy === 'telegram'
                ? t('Đang liên kết…', 'Connecting…')
                : t('Liên kết bot Telegram', 'Connect Telegram bot')}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
