import { CircleAlert, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { translateMessage } from '../../../i18n'
import { ChannelIcon } from '../../shared'
import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'

export function renderFacebookConnections(model: ChannelConnectionsViewState) {
  const {
    t,
    locale,
    facebookPages,
    facebookError,
    loading,
    busy,
    facebookConnections,
    connectFacebook,
    syncFacebookPage,
    disconnectFacebookPage,
    statuses,
  } = model
  return (
    <section className="connection-group">
      <h3>
        <ChannelIcon channel="messenger" size={16} />
        Facebook Messenger
      </h3>
      <div className="connection-mode" role="note">
        <CircleAlert size={17} />
        <span>
          {t(
            'Kết nối bằng Facebook OAuth để chọn Page. Tài khoản cần quyền quản trị Page và ứng dụng Meta phải được cấu hình đầy đủ.',
            'Connect with Facebook OAuth to authorize Pages. Your account must manage the Page and the Meta app must be configured.',
          )}
        </span>
      </div>
      {loading ? (
        <p role="status">{t('Đang tải trạng thái Facebook…', 'Loading Facebook status…')}</p>
      ) : facebookPages.length ? (
        facebookPages.map((page) => (
          <div className="connection-account" key={page.pageId}>
            <div>
              <strong>{page.accountName}</strong>
              <span className="connection-state state-connected">{statuses.connected}</span>
              <small>
                {t('Page ID', 'Page ID')}: {page.pageId}
              </small>
              <small>
                {page.webhookSubscribed
                  ? t('Webhook Messenger đã đăng ký.', 'Messenger webhook is subscribed.')
                  : t(
                      'Webhook chưa đăng ký. Kiểm tra cấu hình ứng dụng Meta.',
                      'Webhook is not subscribed. Check Meta app configuration.',
                    )}
              </small>
            </div>
            <div className="connection-actions">
              <button
                className="button button-secondary"
                disabled={busy !== null}
                onClick={() => void syncFacebookPage(page.pageId)}
              >
                <RefreshCw size={13} className={busy === page.pageId ? 'spin' : ''} />
                {busy === page.pageId
                  ? t('Đang đồng bộ…', 'Syncing…')
                  : t('Đồng bộ tin nhắn', 'Sync messages')}
              </button>
              <button
                className="button button-secondary"
                disabled={busy !== null}
                onClick={() => void disconnectFacebookPage(page.pageId)}
              >
                <Trash2 size={13} />
                {t('Ngắt kết nối', 'Disconnect')}
              </button>
            </div>
          </div>
        ))
      ) : facebookConnections.length ? (
        facebookConnections.map((connection) => (
          <div className="connection-account" key={connection.id}>
            <div>
              <strong>{connection.accountName}</strong>
              <span className={`connection-state state-${connection.status}`}>
                {statuses[connection.status]}
              </span>
              {connection.detail && <small>{connection.detail}</small>}
            </div>
          </div>
        ))
      ) : (
        <p className="connection-empty">
          {t('Chưa có Facebook Page được kết nối.', 'No Facebook Page connected.')}
        </p>
      )}
      {facebookError && (
        <p className="connection-error" role="alert">
          {translateMessage(facebookError, locale)}
        </p>
      )}
      <div className="connection-actions">
        <button
          className="button button-primary"
          disabled={busy !== null}
          onClick={() => void connectFacebook()}
        >
          <Plus size={14} />
          {facebookPages.length
            ? t('Thêm Facebook Page', 'Add Facebook Page')
            : t('Kết nối Facebook Page', 'Connect Facebook Page')}
        </button>
      </div>
    </section>
  )
}
