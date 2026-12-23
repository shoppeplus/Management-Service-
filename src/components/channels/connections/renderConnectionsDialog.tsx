import { ArrowLeft, Settings2, Unplug } from 'lucide-react'
import { translateMessage } from '../../../i18n'
import { ChannelIcon, Modal } from '../../shared'
import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'
import { renderFacebookConnections } from './renderFacebookConnections'
import { renderTikTokTabs } from './renderTikTokTabs'
import { renderAdsSetup } from './renderAdsSetup'
import { renderLinkedAccounts } from './renderLinkedAccounts'
import { renderChannelDirectory } from './renderChannelDirectory'
import { CONN } from '../../inboxSalesClasses'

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
    disconnectTarget,
    setDisconnectTarget,
  } = model
  const live = mode === 'live'
  const target = model.facebookPages.find((page) => page.pageId === disconnectTarget)
  if (target) {
    const cancel = () => {
      if (!lock.current) setDisconnectTarget(null)
    }
    return (
      <Modal
        key="confirm"
        title={t('Ngắt kết nối Facebook?', 'Disconnect Facebook Page?')}
        onClose={cancel}
      >
        <div className="modal-body">
          <p className="text-[14px] text-(--text) [overflow-wrap:anywhere]">
            <strong>{target.accountName}</strong> · Page ID: {target.pageId}
          </p>
          <p className="mt-2 text-[13px] text-(--secondary-text)">
            {t(
              'Hộp thư sẽ ngừng gửi và nhận tin nhắn của Trang này cho đến khi bạn kết nối lại. Lịch sử trò chuyện vẫn được giữ.',
              'You won’t be able to send or receive messages here until you reconnect this Page. Your chat history will be kept.',
            )}
          </p>
        </div>
        <div className="modal-actions flex-wrap max-[380px]:[&>button]:w-full">
          <button className="button button-secondary" disabled={busy !== null} onClick={cancel}>
            {t('Hủy', 'Cancel')}
          </button>
          <button
            className="button button-danger"
            disabled={busy !== null}
            onClick={() => void model.disconnectFacebookPage(target.pageId)}
          >
            <Unplug size={16} />
            {busy === 'disconnect'
              ? t('Đang ngắt kết nối…', 'Disconnecting…')
              : t('Ngắt kết nối', 'Disconnect')}
          </button>
        </div>
      </Modal>
    )
  }
  return (
    <Modal
      title={
        live
          ? t('Quản lý kết nối', 'Manage connections')
          : isTestEnv
            ? t('Nguồn tin nhắn & kết nối', 'Message sources & connections')
            : t('Thêm kết nối', 'Add connection')
      }
      wide
      className={live ? 'flex flex-col [&>.modal-header>h2]:text-(--text)!' : ''}
      onClose={() => {
        if (!lock.current) onClose()
      }}
    >
      <div className={`modal-body channel-connections ${live ? 'overflow-y-auto' : ''}`}>
        {live ? (
          renderFacebookConnections(model)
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
        {!live && error && (
          <div className={CONN.error} role="alert">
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
        {live && (
          <section className="mt-6 flex items-start gap-3 border-t border-(--border) pt-6">
            <ChannelIcon channel="tiktok" size={20} />
            <div>
              <h3 className="text-[14px] font-semibold text-(--text)">TikTok Shop</h3>
              <p className="text-(--secondary-text)">
                {t(
                  'Chủ sở hữu hoặc quản trị viên có thể kết nối trong Cài đặt → Sàn thương mại điện tử.',
                  'Owners and admins can connect under Settings → Marketplaces.',
                )}
              </p>
            </div>
          </section>
        )}
      </div>
      <div
        className={
          live
            ? 'modal-actions flex-wrap items-center justify-between! max-[480px]:px-3! max-[480px]:[&>button]:px-2!'
            : 'modal-actions'
        }
      >
        {onOpenIntegrations && (
          <button
            className={
              live
                ? 'button text-(--primary)! hover:bg-(--primary-light)!'
                : 'button button-secondary'
            }
            disabled={busy !== null}
            onClick={onOpenIntegrations}
          >
            <Settings2 size={14} />
            {live
              ? t('Cài đặt tích hợp', 'Integration settings')
              : t('Mở cài đặt tích hợp', 'Open integration settings')}
          </button>
        )}
        <button
          className={live ? 'button button-secondary ml-auto' : 'button button-primary'}
          disabled={busy !== null}
          onClick={onClose}
        >
          {live && <ArrowLeft size={15} />}
          {live ? t('Hộp thư', 'Inbox') : t('Về hộp thư', 'Back to inbox')}
        </button>
      </div>
    </Modal>
  )
}
