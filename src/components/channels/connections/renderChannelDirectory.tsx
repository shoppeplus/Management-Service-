import { CircleAlert, RefreshCw } from 'lucide-react'
import { CHANNELS, formatDate, formatTime } from '../../../lib/inbox'
import { ChannelIcon } from '../../shared'
import { CONN, connectionStateClass } from '../../inboxSalesClasses'
import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'

export function renderChannelDirectory(model: ChannelConnectionsViewState) {
  const { mode, t, locale, connections, loading, busy, sync, statuses, groups } = model
  return (
    <>
      <p className={CONN.intro}>
        {t(
          'Gom hội thoại từ các shop và trang về một hộp thư. Mỗi tài khoản giữ nguồn riêng để phản hồi đúng kênh.',
          'Bring shop and page conversations into one inbox. Each account keeps its own source for replies.',
        )}
      </p>
      <div className={CONN.mode} role="note">
        <CircleAlert size={17} />
        <span>
          {mode === 'demo'
            ? t(
                'Demo: bấm Nhập tin mẫu để thử hội thoại và lên đơn. Không tự động đồng bộ.',
                'Demo: click Import samples to try conversations and ordering. Automatic sync is off.',
              )
            : t(
                'Tin nhắn chỉ được tải khi bạn bấm Đồng bộ. Chỉ kênh được nhà cung cấp cấp quyền mới có thể kết nối.',
                'Messages are fetched only when you click Sync. Only provider-approved channels can connect.',
              )}
        </span>
      </div>
      {loading ? (
        <p role="status">{t('Đang tải nguồn tin nhắn…', 'Loading message sources…')}</p>
      ) : (
        groups.map((group) => (
          <section className={CONN.group} key={group.name}>
            <h3>
              <group.icon size={16} />
              {group.name}
            </h3>
            {group.channels.map((channel) => {
              const info = CHANNELS.find((item) => item.id === channel)!
              const accounts = connections.filter((item) => item.channel === channel)
              return (
                <div className={CONN.platform} key={channel}>
                  <div className={CONN.platformTitle}>
                    <ChannelIcon channel={channel} />
                    <strong>{info.label}</strong>
                  </div>
                  {accounts.length ? (
                    accounts.map((connection) => (
                      <div className={CONN.account} key={connection.id}>
                        <div>
                          <strong>{connection.accountName}</strong>
                          <span className={connectionStateClass(connection.status)}>
                            {statuses[connection.status]}
                          </span>
                          {connection.detail && <small>{connection.detail}</small>}
                          <small>
                            {connection.lastSyncedAt
                              ? `${t('Lần đồng bộ cuối', 'Last sync')}: ${formatDate(connection.lastSyncedAt, locale)} ${formatTime(connection.lastSyncedAt, locale)}`
                              : t('Chưa đồng bộ tin nhắn', 'No messages synced yet')}
                          </small>
                        </div>
                        <div className={CONN.actions}>
                          {['connected', 'demo'].includes(connection.status) && (
                            <button
                              className="button button-secondary"
                              disabled={busy !== null}
                              onClick={() => void sync(connection)}
                            >
                              <RefreshCw
                                size={13}
                                className={busy === connection.id ? 'spin' : ''}
                              />
                              {busy === connection.id
                                ? t('Đang đồng bộ…', 'Syncing…')
                                : t('Nhập tin mẫu', 'Import samples')}
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className={CONN.empty}>
                      {t('Chưa có tài khoản được cấu hình.', 'No account has been configured.')}
                    </p>
                  )}
                </div>
              )
            })}
          </section>
        ))
      )}
    </>
  )
}
