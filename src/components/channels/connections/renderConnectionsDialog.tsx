import { Settings2, ShieldCheck } from 'lucide-react'
import { translateMessage } from '../../../i18n'
import { Modal } from '../../shared'
import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'
import { renderTelegramConnections } from './renderTelegramConnections'
import { renderFacebookConnections } from './renderFacebookConnections'
import { renderTikTokTabs } from './renderTikTokTabs'
import { renderAdsSetup } from './renderAdsSetup'
import { renderLinkedAccounts } from './renderLinkedAccounts'
import { renderChannelDirectory } from './renderChannelDirectory'

export function renderConnectionsDialog(model: ChannelConnectionsViewState) {
  const {
    mode,
    onClose,
    onOpenIntegrations,
    t,
    locale,
    error,
    busy,
    lock,
    isTestEnv,
    adsTargetShopId,
    load,
  } = model
  return (
    <Modal
      title={
        isTestEnv
          ? t('Nguồn tin nhắn & kết nối', 'Message sources & connections')
          : t('Thêm kết nối', 'Add connection')
      }
      wide
      onClose={() => {
        if (!lock.current) onClose()
      }}
    >
      <div className="modal-body channel-connections">
        {mode === 'live' ? (
          <>
            <div className="connection-mode" role="note">
              <ShieldCheck size={17} />
              <span>
                {t(
                  'Kết nối TikTok Shop thật nằm trong Cài đặt không gian làm việc → Sàn thương mại điện tử → TikTok Shop. Chỉ F0 (Owner/Admin) mới có quyền cấu hình.',
                  'Live TikTok Shop accounts are in Workspace Settings → Marketplaces → TikTok Shop. Only F0 (Owner/Admin) can configure them.',
                )}
              </span>
            </div>
            {renderTelegramConnections(model)}
            {renderFacebookConnections(model)}
          </>
        ) : !isTestEnv ? (
          <>
            {renderTikTokTabs(model)}

            {/* BƯỚC 5: Cài đặt TikTok Ads */}
            {adsTargetShopId && renderAdsSetup(model)}

            {renderLinkedAccounts(model)}
          </>
        ) : (
          renderChannelDirectory(model)
        )}
        {error && (
          <div className="connection-error" role="alert">
            <p>{translateMessage(error, locale)}</p>
            <button
              className="button button-secondary"
              disabled={busy !== null}
              onClick={() => void load()}
            >
              {t('Tải lại trạng thái', 'Reload status')}
            </button>
          </div>
        )}
      </div>
      <div className="modal-actions">
        {onOpenIntegrations && (
          <button
            className="button button-secondary"
            disabled={busy !== null}
            onClick={onOpenIntegrations}
          >
            <Settings2 size={14} />
            {t('Mở cài đặt tích hợp', 'Open integration settings')}
          </button>
        )}
        <button className="button button-primary" disabled={busy !== null} onClick={onClose}>
          {t('Về hộp thư', 'Back to inbox')}
        </button>
      </div>
    </Modal>
  )
}
