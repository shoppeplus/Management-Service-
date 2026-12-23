import { CircleAlert, CircleCheck, LoaderCircle, Plus, RefreshCw, Unplug } from 'lucide-react'
import { translateMessage } from '../../../i18n'
import { ChannelIcon } from '../../shared'
import type { ChannelConnectionsViewState } from './useChannelConnectionsModel'
import { connectionStateClass } from '../../inboxSalesClasses'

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
    setDisconnectTarget,
    statuses,
    load,
    error,
  } = model
  const disabled = busy !== null || loading
  const message = error || facebookError
  return (
    <section className="grid min-w-0 gap-5 text-(--text) [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-3 text-[15px] font-semibold">
          <ChannelIcon channel="messenger" size={22} />
          Facebook Messenger
          {facebookPages.length > 1 && (
            <span className="text-[12px] font-medium text-(--muted)">
              {t(`${facebookPages.length} Trang`, `${facebookPages.length} Pages`)}
            </span>
          )}
        </h3>
        <button
          className="button button-primary max-[520px]:w-full"
          disabled={disabled}
          onClick={() => void connectFacebook()}
        >
          {busy === 'messenger' ? <LoaderCircle className="spin" size={16} /> : <Plus size={16} />}
          {busy === 'messenger'
            ? t('Đang mở Facebook…', 'Opening Facebook…')
            : facebookPages.length
              ? t('Thêm Facebook Page', 'Add Facebook Page')
              : t('Kết nối Facebook Page', 'Connect Facebook Page')}
        </button>
      </div>
      {message && !loading && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900"
          role="alert"
        >
          {translateMessage(message, locale)}
          <button
            className="button button-secondary"
            disabled={disabled}
            onClick={() => void load()}
          >
            <RefreshCw size={14} />
            {t('Tải lại trạng thái', 'Reload status')}
          </button>
        </div>
      )}
      {loading ? (
        <p role="status" className="flex items-center gap-2 text-(--secondary-text)">
          <LoaderCircle className="spin" size={16} />
          {t('Đang tải trạng thái Facebook…', 'Loading Facebook status…')}
        </p>
      ) : facebookPages.length ? (
        facebookPages.map((page) => (
          <article
            className="min-w-0 rounded-xl border border-(--control-border)"
            key={page.pageId}
            aria-label={page.accountName}
          >
            <div className="p-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <strong className="text-[16px] font-semibold">{page.accountName}</strong>
                <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-0.5 font-medium text-emerald-800">
                  <span className="size-2 rounded-full bg-emerald-600" />
                  {statuses.connected}
                </span>
              </div>
              <p className="text-(--muted) tabular-nums">Page ID: {page.pageId}</p>
              <p
                className={`pt-2 flex items-center gap-2 ${page.webhookSubscribed ? 'text-(--secondary-text)' : 'text-amber-800'}`}
              >
                {page.webhookSubscribed ? (
                  <CircleCheck size={15} className="shrink-0 text-emerald-700" />
                ) : (
                  <CircleAlert size={15} className="shrink-0" />
                )}
                {page.webhookSubscribed
                  ? t('Đã đăng ký nhận tin nhắn qua webhook.', 'Messenger webhook is subscribed.')
                  : t(
                      'Webhook chưa đăng ký. Kiểm tra cấu hình ứng dụng Meta.',
                      'Webhook is not subscribed. Check Meta app configuration.',
                    )}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-(--border) bg-slate-50 px-4 py-3 max-[480px]:[&>button]:w-full">
              <button
                className="button button-secondary"
                disabled={disabled}
                onClick={() => void syncFacebookPage(page.pageId)}
              >
                <RefreshCw size={15} className={busy === page.pageId ? 'spin' : ''} />
                {busy === page.pageId
                  ? t('Đang đồng bộ…', 'Syncing…')
                  : t('Đồng bộ tin nhắn', 'Sync messages')}
              </button>
              <button
                className="button text-rose-700! hover:bg-rose-50!"
                disabled={disabled}
                onClick={() => setDisconnectTarget(page.pageId)}
              >
                <Unplug size={15} />
                {t('Ngắt kết nối', 'Disconnect')}
              </button>
            </div>
          </article>
        ))
      ) : message ? null : facebookConnections.length ? (
        facebookConnections.map((connection) => (
          <div className="rounded-xl border border-(--control-border) p-5" key={connection.id}>
            <div className="flex flex-wrap items-center gap-3">
              <strong className="text-[14px]">{connection.accountName}</strong>
              <span className={connectionStateClass(connection.status)}>
                {statuses[connection.status]}
              </span>
            </div>
            {connection.detail && <p className="text-(--secondary-text)">{connection.detail}</p>}
          </div>
        ))
      ) : (
        <p className="rounded-xl bg-slate-50 p-5 text-[13px] text-(--secondary-text)">
          {t(
            'Chưa có Trang nào được kết nối. Đăng nhập Facebook bằng tài khoản quản trị và chọn Trang để nhận tin nhắn.',
            'No Facebook Page connected. Sign in with a Page admin account and choose a Page to receive messages.',
          )}
        </p>
      )}
    </section>
  )
}
