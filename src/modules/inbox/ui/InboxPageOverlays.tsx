import { lazy, Suspense } from 'react'
import {
  Check,
  CheckCircle2,
  CircleAlert,
  Command,
  LoaderCircle,
  MessageSquare,
  RotateCcw,
  X,
  Zap,
} from 'lucide-react'
import { Modal } from '../../../components/shared'
import IntegrationSettingsPanel from '../../../components/IntegrationSettingsPanel'
import { LoadingSkeleton } from '../../../components/LoadingSkeleton'
import { useI18n, translateMessage } from '../../../i18n'
import { canAccessModule } from '../../../lib/access'
import type { Customer, Conversation, InboxData } from '../../../types/inbox'
import type { Dispatch, SetStateAction } from 'react'
import { useAppAccess } from '../../../lib/access'

const ChannelConnections = lazy(() => import('../../../components/ChannelConnections'))
const QuotationBuilder = lazy(() => import('../../../components/QuotationBuilder'))

type Toast = { id: number; text: string; kind: 'success' | 'error' }
type Props = {
  toasts: Toast[]
  onDismissToast: (id: number) => void
  busy: boolean
  modal: string | null
  onSetModal: (modal: string | null) => void
  error: string
  data: InboxData | null
  selected?: Conversation
  customer?: Customer
  mode: 'demo' | 'live'
  onReset: () => void
  onNotify: (text: string, kind?: 'success' | 'error') => void
  setData: Dispatch<SetStateAction<InboxData | null>>
}

export function InboxPageOverlays({
  toasts,
  onDismissToast,
  busy,
  modal,
  onSetModal,
  error,
  data,
  selected,
  customer,
  mode,
  onReset,
  onNotify,
  setData,
}: Props) {
  const { locale, t, label } = useI18n()
  const access = useAppAccess()
  return (
    <>
      <div className="toast-container" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast-${toast.kind}`}
            role={toast.kind === 'error' ? 'alert' : 'status'}
          >
            {toast.kind === 'success' ? <CheckCircle2 size={18} /> : <CircleAlert size={18} />}
            <span>{translateMessage(toast.text, locale)}</span>
            <button
              aria-label={t('Đóng thông báo', 'Dismiss notification')}
              className="icon-button"
              onClick={() => onDismissToast(toast.id)}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
      {busy && (
        <div className="saving-indicator">
          <LoaderCircle size={12} className="spin" /> {t('Đang lưu', 'Saving')}
        </div>
      )}
      {modal &&
        (modal === `quotation:${selected?.id}` && selected && customer ? (
          <Suspense fallback={<LoadingSkeleton showInboxNavigation={false} />}>
            <QuotationBuilder
              key={selected.id}
              customer={customer}
              conversation={selected}
              onClose={() => onSetModal(null)}
              onNotify={onNotify}
            />
          </Suspense>
        ) : modal === 'connections' ? (
          <Suspense fallback={<LoadingSkeleton showInboxNavigation={false} />}>
            <ChannelConnections
              mode={mode}
              onClose={() => onSetModal(null)}
              onOpenIntegrations={
                canAccessModule('Admin', access) ? () => onSetModal('Settings') : undefined
              }
              onSynced={setData}
              onNotify={onNotify}
            />
          </Suspense>
        ) : (
          <Modal
            title={
              modal === 'help'
                ? t('Chào mừng đến với không gian làm việc', 'Welcome to your workspace')
                : modal === 'reset'
                  ? t('Đặt lại không gian Demo?', 'Reset Demo workspace?')
                  : modal === 'Settings'
                    ? t('Cài đặt không gian làm việc', 'Workspace settings')
                    : `${label(modal)} · SmartSales Suite`
            }
            wide={modal === 'Settings'}
            className={modal === 'Settings' ? 'integration-settings-modal' : ''}
            onClose={() => {
              if (!busy) onSetModal(null)
            }}
          >
            {modal === 'help' ? (
              <div className="help-content">
                <div className="help-symbol">
                  <Zap size={26} />
                </div>
                <h3>{t('Mọi hội thoại. Một không gian.', 'Every conversation. One workspace.')}</h3>
                <p>
                  {t(
                    'Gom tin nhắn từ sàn và mạng xã hội. Mở Nguồn tin nhắn để liên kết hoặc thử nhập mẫu; tạo đơn ngay trong hội thoại của khách.',
                    'Bring marketplace and social messages together. Open Message sources to connect or import samples, then create orders inside customer conversations.',
                  )}
                </p>
                <div className="help-item">
                  <Command size={16} />
                  <span>
                    <kbd>/</kbd> {t('Tìm kiếm hội thoại', 'Search conversations')} <br />
                    <kbd>Ctrl + Enter</kbd> {t('Gửi tin nhắn', 'Send message')}
                  </span>
                </div>
                <div className="mode-explanation">
                  <strong>
                    {mode === 'demo'
                      ? t('Bạn đang ở chế độ Demo', 'You are in Demo Mode')
                      : t('Bạn đang ở chế độ trực tiếp', 'You are in Live Mode')}
                  </strong>
                  <p>
                    {mode === 'demo'
                      ? t(
                          'Dữ liệu được lưu trên trình duyệt này. Kênh liên lạc, trạng thái gửi và Trợ lý AI đều là mô phỏng; không gửi tin đến khách hàng thực.',
                          'Data is saved in this browser. Channels, delivery status and AI Support are simulated; no messages are sent to real customers.',
                        )
                      : t(
                          'Dữ liệu được tải từ API đã cấu hình. Kết nối nhà cung cấp kênh phải được xác minh tại backend.',
                          'Data comes from the configured API. Channel provider connections must be verified by the backend.',
                        )}
                  </p>
                </div>
                <button className="button button-primary" onClick={() => onSetModal(null)}>
                  {t('Bắt đầu sử dụng', 'Let’s get started')} <Check size={15} />
                </button>
              </div>
            ) : modal === 'reset' ? (
              <div className="modal-body">
                <p>
                  {error || !data
                    ? t(
                        'Khôi phục toàn bộ dữ liệu Demo để sửa lỗi: hồ sơ khách hàng, hội thoại, đơn hàng, tồn kho, vận đơn và ticket sẽ trở về dữ liệu mẫu. Mọi thay đổi Demo sẽ bị xóa.',
                        'Recover all Demo data: customers, conversations, orders, stock, shipments and tickets will return to seed data. All Demo changes will be deleted.',
                      )
                    : t(
                        'Khôi phục 15 hội thoại ban đầu sẽ xóa tin nhắn, ghi chú hội thoại và bản nháp Demo. Hồ sơ khách hàng, đơn hàng, vận đơn và ticket được giữ nguyên.',
                        'Restoring the original 15 conversations deletes Demo messages, conversation notes and drafts. Customer profiles, orders, shipments and tickets are preserved.',
                      )}
                </p>
                <div className="modal-actions">
                  <button
                    className="button button-secondary"
                    disabled={busy}
                    onClick={() => onSetModal(null)}
                  >
                    {t('Hủy', 'Cancel')}
                  </button>
                  <button className="button button-danger" disabled={busy} onClick={onReset}>
                    <RotateCcw size={14} />
                    {t('Đặt lại dữ liệu Demo', 'Reset Demo data')}
                  </button>
                </div>
              </div>
            ) : modal === 'Settings' ? (
              <div className="modal-body">
                <IntegrationSettingsPanel onManageChannels={() => onSetModal('connections')} />
                {mode === 'demo' && (
                  <button className="button button-secondary" onClick={() => onSetModal('reset')}>
                    <RotateCcw size={14} /> {t('Đặt lại dữ liệu Demo', 'Reset Demo data')}
                  </button>
                )}
              </div>
            ) : (
              <div className="modal-body module-preview">
                <div className="empty-icon">
                  <MessageSquare size={28} />
                </div>
                <h3>
                  {t(`${label(modal)} nằm trong kế hoạch phát triển`, `${modal} is on the roadmap`)}
                </h3>
                <p>
                  {t(
                    'Phân hệ này sẽ được triển khai trong các giai đoạn tiếp theo. Hộp thư đa kênh hiện đã sẵn sàng để trải nghiệm ở chế độ Demo.',
                    'This module is planned for upcoming sprints. Omnichannel Inbox is available to explore in Demo Mode.',
                  )}
                </p>
                <button className="button button-primary" onClick={() => onSetModal(null)}>
                  {t('Quay lại hộp thư', 'Back to Inbox')}
                </button>
              </div>
            )}
          </Modal>
        ))}
    </>
  )
}
