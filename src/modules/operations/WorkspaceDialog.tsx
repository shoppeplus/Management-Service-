import { useState } from 'react'
import { useI18n } from '../../i18n'
import { APP_MODE } from '../../services/inboxService'
import { Modal } from '../../components/shared'
import IntegrationSettingsPanel from '../../components/IntegrationSettingsPanel'
import { useOperations } from '../../lib/operationsContext'
import { OPS } from '../../components/operationsClasses'

export function WorkspaceDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const { t, label } = useI18n()
  const { service, run, busy } = useOperations()
  const [confirming, setConfirming] = useState(false)
  const reset = async () => {
    try {
      await run(
        () => service.reset(),
        t('Đã khôi phục dữ liệu vận hành Demo.', 'Demo operations restored.'),
      )
      onClose()
    } catch {
      /* Provider displays errors. */
    }
  }
  return (
    <Modal
      title={
        name === 'help'
          ? t('Các phân hệ Ommi-X', 'Ommi-X modules')
          : name === 'Settings'
            ? t('Cài đặt vận hành', 'Operations settings')
            : `${label(name)} · Ommi-X`
      }
      wide={name === 'Settings'}
      className={name === 'Settings' ? 'flex! flex-col! [&>.modal-body]:overflow-y-auto' : ''}
      onClose={() => {
        if (!busy) onClose()
      }}
    >
      <div className="modal-body">
        {name === 'help' ? (
          <>
            <p>
              {t(
                'Bắt đầu từ hồ sơ khách hàng, tạo đơn hàng, xác nhận và đóng gói, sau đó tạo vận đơn. Mọi yêu cầu chăm sóc đều có thể liên kết khách hàng, đơn hàng và hội thoại.',
                'Start with a customer profile, create an order, confirm and pack it, then create a shipment. Support requests can be linked to customers, orders and conversations.',
              )}
            </p>
            <p className={OPS.formHint}>
              {t(
                'Mọi kênh và hãng vận chuyển trong chế độ Demo đều là mô phỏng; dữ liệu chỉ lưu trong trình duyệt.',
                'All Demo channels and carriers are simulated; data is saved only in your browser.',
              )}
            </p>
          </>
        ) : name === 'Settings' ? (
          <>
            <IntegrationSettingsPanel />
            {APP_MODE === 'demo' && (
              <div className={OPS.formSection}>
                {confirming ? (
                  <>
                    <p>
                      {t(
                        'Đặt lại đơn hàng, tồn kho, vận đơn, ticket và thông tin chăm sóc về dữ liệu mẫu? Hồ sơ liên hệ và hội thoại vẫn được giữ.',
                        'Reset orders, stock, shipments, tickets and care profiles to seed data? Contact records and conversations will be preserved.',
                      )}
                    </p>
                    <div className={OPS.recordActions}>
                      <button
                        className="button button-secondary"
                        disabled={busy}
                        onClick={() => setConfirming(false)}
                      >
                        {t('Hủy', 'Cancel')}
                      </button>
                      <button
                        className="button button-danger"
                        disabled={busy}
                        onClick={() => void reset()}
                      >
                        {t('Xác nhận khôi phục', 'Confirm restore')}
                      </button>
                    </div>
                  </>
                ) : (
                  <button className="button button-secondary" onClick={() => setConfirming(true)}>
                    {t('Khôi phục dữ liệu vận hành Demo', 'Restore Demo operations')}
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <p>
            {t(
              'Phân hệ này sẽ được bổ sung trong giai đoạn tiếp theo. Khách hàng, chăm sóc khách hàng, đơn hàng và vận chuyển hiện đã có thể sử dụng.',
              'This module is planned for a future release. Customers, Customer Care, Orders and Logistics are available now.',
            )}
          </p>
        )}
        <div className={`${OPS.recordActions} justify-end`}>
          <button className="button button-primary" disabled={busy} onClick={onClose}>
            {t('Đóng', 'Close')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
