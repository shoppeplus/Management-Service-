import { PackageCheck } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Modal } from '../../components/shared'
import { useI18n } from '../../i18n'
import { APP_MODE } from '../../services/inboxService'
import { getCarrier } from './service'
import { operationsErrorMessage } from '../operations/service'
import { useOperations } from '../../lib/operationsContext'
import { money } from '../../lib/operationDomain'
import type { CarrierId } from '../operations/types'
import { carrierNames } from './carrierNames'
import { OPS } from '../../components/operationsClasses'

export default function CreateShipmentForm({
  initialOrderId,
  onClose,
  onCreated,
}: {
  initialOrderId?: string
  onClose: () => void
  onCreated: (id: string) => void
}) {
  const { locale, t } = useI18n()
  const { data, inbox, service, run, busy } = useOperations()
  const eligibleOrders = data.orders.filter(
    (order) =>
      order.status === 'packing' &&
      !data.shipments.some(
        (shipment) => shipment.orderId === order.id && shipment.status !== 'cancelled',
      ),
  )
  const [orderId, setOrderId] = useState(
    eligibleOrders.some((order) => order.id === initialOrderId) ? initialOrderId! : '',
  )
  const [carrierId, setCarrierId] = useState<CarrierId>(() =>
    APP_MODE === 'demo' ? 'demo-express' : 'manual',
  )
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const selected = data.orders.find((order) => order.id === orderId)
  const disabled = busy || submitting
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (disabled) return
    if (!eligibleOrders.some((order) => order.id === orderId)) {
      setError(
        t(
          'Chọn một đơn đã đóng gói và chưa có vận đơn hoạt động.',
          'Select a packing order without an active shipment.',
        ),
      )
      return
    }
    setError('')
    setSubmitting(true)
    try {
      let createdId = ''
      const previousIds = new Set(data.shipments.map((shipment) => shipment.id))
      await run(
        async () => {
          const next = await service.createShipment({ orderId, carrierId })
          createdId = next.shipments.find((shipment) => !previousIds.has(shipment.id))?.id || ''
          return next
        },
        APP_MODE === 'demo'
          ? t('Đã tạo vận đơn mô phỏng.', 'Demo shipment created.')
          : t('Đã tạo phiếu vận chuyển nội bộ.', 'Internal shipment record created.'),
      )
      onCreated(createdId)
    } catch (cause) {
      setError(operationsErrorMessage(cause, locale))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title={
        APP_MODE === 'demo'
          ? t('Tạo vận đơn Demo', 'Create Demo shipment')
          : t('Tạo phiếu vận chuyển', 'Create shipment record')
      }
      onClose={() => {
        if (!busy && !submitting) onClose()
      }}
    >
      <form className={OPS.form} onSubmit={submit}>
        <div className="modal-body">
          <p className={OPS.inlineNotice}>
            {APP_MODE === 'demo'
              ? t(
                  'Adapter mô phỏng: không đặt lấy hàng và không gửi dữ liệu cho hãng vận chuyển thực.',
                  'Simulated adapter: no pickup is booked and no data is sent to a real carrier.',
                )
              : t(
                  'Phiếu này chỉ ghi nhận vận chuyển nội bộ, không kết nối hoặc đặt dịch vụ hãng vận chuyển.',
                  'This record tracks internal fulfillment only; it does not connect to or book a carrier.',
                )}
          </p>
          {eligibleOrders.length ? (
            <>
              <label className={OPS.field}>
                {t('Đơn hàng sẵn sàng giao', 'Order ready to ship')}
                <select
                  required
                  disabled={disabled}
                  value={orderId}
                  onChange={(event) => setOrderId(event.target.value)}
                >
                  <option value="">{t('Chọn đơn hàng', 'Select an order')}</option>
                  {eligibleOrders.map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.number} ·{' '}
                      {inbox.customers.find((customer) => customer.id === order.customerId)?.name ||
                        order.recipientName}
                    </option>
                  ))}
                </select>
              </label>
              <label className={OPS.field}>
                {APP_MODE === 'demo'
                  ? t('Đơn vị vận chuyển mô phỏng', 'Simulated carrier')
                  : t('Hình thức vận chuyển', 'Fulfillment method')}
                <select
                  disabled={disabled}
                  value={carrierId}
                  onChange={(event) => setCarrierId(event.target.value as CarrierId)}
                >
                  {(APP_MODE === 'demo'
                    ? Object.entries(carrierNames).filter(([id]) => id !== 'manual')
                    : [['manual', t('Ghi nhận nội bộ', 'Internal record')]]
                  ).map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <p className={OPS.formHint}>
                {APP_MODE === 'demo'
                  ? t(
                      `Giao dự kiến trong ${getCarrier(carrierId)?.deliveryDays || 0} ngày theo đồng hồ Demo.`,
                      `Estimated delivery in ${getCarrier(carrierId)?.deliveryDays || 0} days using the Demo clock.`,
                    )
                  : t(
                      'Không tạo mã vận đơn hoặc ngày giao dự kiến từ hãng.',
                      'No carrier tracking number or estimated delivery date is provided.',
                    )}
              </p>
              {selected && (
                <div className={OPS.shippingPreview}>
                  <dl className={OPS.infoGrid}>
                    <dt>{t('Người nhận', 'Recipient')}</dt>
                    <dd>{selected.recipientName}</dd>
                    <dt>{t('Điện thoại', 'Phone')}</dt>
                    <dd>{selected.recipientPhone}</dd>
                    <dt>{t('Địa chỉ', 'Address')}</dt>
                    <dd>{selected.shippingAddress}</dd>
                    <dt>{t('Phí đã báo khách', 'Customer shipping fee')}</dt>
                    <dd>{money(selected.shippingFee, locale)}</dd>
                    <dt>{t('Thu hộ dự kiến', 'Expected COD')}</dt>
                    <dd>
                      {money(
                        selected.paymentMethod === 'cod' && selected.paymentStatus === 'unpaid'
                          ? selected.total
                          : 0,
                        locale,
                      )}
                    </dd>
                  </dl>
                  <p className={OPS.formHint}>
                    {t(
                      'Phí trong Demo theo đơn hàng, không phải báo giá hãng vận chuyển.',
                      'Demo shipping fees follow the order, not a real carrier quote.',
                    )}
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className={OPS.empty}>
              <PackageCheck size={28} />
              <h3>{t('Chưa có đơn sẵn sàng giao', 'No orders ready to ship')}</h3>
              <p>
                {t(
                  'Xác nhận đơn và chuyển sang đóng gói trước khi tạo vận đơn.',
                  'Confirm an order and start packing before creating its shipment.',
                )}
              </p>
              <Link className="button button-secondary" to="/orders">
                {t('Mở đơn hàng', 'Open orders')}
              </Link>
            </div>
          )}
          {error && (
            <p className={OPS.formError} role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="modal-actions">
          <button
            type="button"
            className="button button-secondary"
            disabled={busy || submitting}
            onClick={onClose}
          >
            {t('Hủy', 'Cancel')}
          </button>
          <button
            className="button button-primary"
            type="submit"
            disabled={disabled || !eligibleOrders.length || !orderId}
          >
            {submitting
              ? t('Đang tạo…', 'Creating…')
              : APP_MODE === 'demo'
                ? t('Tạo vận đơn Demo', 'Create Demo shipment')
                : t('Tạo phiếu vận chuyển', 'Create shipment record')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
