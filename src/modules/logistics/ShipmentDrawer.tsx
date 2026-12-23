import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Modal } from '../../components/shared'
import { useI18n } from '../../i18n'
import { APP_MODE } from '../../services/inboxService'
import { operationsErrorMessage } from '../operations/service'
import { useOperations } from '../../lib/operationsContext'
import { dateTime, money, SHIPMENT_TRANSITIONS } from '../../lib/operationDomain'
import type { Order, Shipment, ShipmentStatus } from '../operations/types'
import {
  ActivityTimeline,
  DetailDrawer,
  RecordLink,
  StatusBadge,
} from '../../components/OperationsUI'
import { carrierNames } from './carrierNames'
import { OPS } from '../../components/operationsClasses'

export default function ShipmentDrawer({ selected, order }: { selected: Shipment; order: Order }) {
  const { locale, t } = useI18n()
  const { inbox, data, service, busy, run } = useOperations()
  const [, setParams] = useSearchParams()
  const [description, setDescription] = useState('')
  const [actualDeliveredAt, setActualDeliveredAt] = useState('')
  const [pendingTransition, setPendingTransition] = useState<ShipmentStatus | null>(null)
  const [error, setError] = useState('')
  const customer = inbox.customers.find((record) => record.id === order?.customerId)
  const transitionLabel = (next: ShipmentStatus) =>
    APP_MODE === 'demo'
      ? next === 'in_transit'
        ? t('Mô phỏng lấy hàng / giao lại', 'Simulate pickup / retry')
        : next === 'delivered'
          ? t('Mô phỏng giao thành công', 'Simulate successful delivery')
          : next === 'exception'
            ? t('Mô phỏng sự cố giao hàng', 'Simulate delivery exception')
            : next === 'returned'
              ? t('Mô phỏng hoàn hàng', 'Simulate return')
              : t('Hủy vận đơn Demo', 'Cancel Demo shipment')
      : next === 'in_transit'
        ? t('Ghi nhận đang vận chuyển', 'Record in transit')
        : next === 'delivered'
          ? t('Ghi nhận đã giao', 'Record delivered')
          : next === 'exception'
            ? t('Ghi nhận sự cố', 'Record exception')
            : next === 'returned'
              ? t('Ghi nhận hàng hoàn về', 'Record returned')
              : t('Hủy phiếu vận chuyển', 'Cancel shipment record')
  const advance = async (shipment: Shipment, next: ShipmentStatus) => {
    if (busy) return
    if (['exception', 'returned'].includes(next) && !description.trim()) {
      setError(
        t(
          'Nhập lý do sự cố hoặc hoàn hàng để lưu lịch sử.',
          'Enter the exception or return reason for the tracking history.',
        ),
      )
      return
    }
    setError('')
    try {
      await run(
        () =>
          service.advanceShipment(
            shipment.id,
            next,
            description.trim() || undefined,
            next === 'delivered' && actualDeliveredAt ? actualDeliveredAt : undefined,
          ),
        t('Đã cập nhật vận đơn và đơn hàng liên quan.', 'Shipment and related order updated.'),
      )
      setDescription('')
      setActualDeliveredAt('')
      setPendingTransition(null)
    } catch (cause) {
      setError(operationsErrorMessage(cause, locale))
    }
  }

  return (
    <>
      <DetailDrawer
        title={selected.trackingNumber}
        subtitle={
          APP_MODE === 'demo'
            ? t('CHI TIẾT VẬN ĐƠN DEMO', 'DEMO SHIPMENT DETAILS')
            : t('CHI TIẾT PHIẾU VẬN CHUYỂN', 'SHIPMENT RECORD DETAILS')
        }
        onClose={() =>
          setParams((previous) => {
            const next = new URLSearchParams(previous)
            next.delete('id')
            next.delete('order')
            return next
          })
        }
      >
        <section className={OPS.detailSection}>
          <div className={OPS.detailSummary}>
            <StatusBadge value={selected.status} />
            {APP_MODE === 'demo' && <span className={OPS.demoLabel}>DEMO</span>}
          </div>
          <p>
            <strong>{carrierNames[selected.carrierId] || selected.carrierId}</strong>
          </p>
          <RecordLink to={`/orders?id=${order.id}`}>{order.number}</RecordLink>
          <RecordLink to={`/customers?id=${order.customerId}`}>
            {customer?.name || order.recipientName}
          </RecordLink>
        </section>
        <section className={OPS.detailSection}>
          <h3>{t('Thông tin giao nhận', 'Delivery details')}</h3>
          <dl className={OPS.infoGrid}>
            <dt>{t('Người nhận', 'Recipient')}</dt>
            <dd>{order.recipientName}</dd>
            <dt>{t('Điện thoại', 'Phone')}</dt>
            <dd>{order.recipientPhone}</dd>
            <dt>{t('Địa chỉ', 'Address')}</dt>
            <dd>{order.shippingAddress}</dd>
            <dt>{t('Phí vận chuyển', 'Shipping fee')}</dt>
            <dd>{money(selected.shippingFee, locale)}</dd>
            <dt>{t('Thu hộ COD', 'COD amount')}</dt>
            <dd>{money(selected.codAmount, locale)}</dd>
            <dt>
              {APP_MODE === 'demo'
                ? t('Dự kiến giao', 'Estimated delivery')
                : t('Ngày tạo phiếu', 'Record created')}
            </dt>
            <dd>
              {dateTime(
                APP_MODE === 'demo' ? selected.estimatedDeliveryAt : selected.createdAt,
                locale,
              )}
            </dd>
          </dl>
        </section>
        {SHIPMENT_TRANSITIONS[selected.status].length > 0 && (
          <section className={OPS.detailSection}>
            <h3>
              {APP_MODE === 'demo'
                ? t('Mô phỏng tiến trình', 'Simulate tracking')
                : t('Ghi nhận tiến trình nội bộ', 'Record internal fulfillment')}
            </h3>
            <label className={OPS.field}>
              {t('Ghi chú tiến trình / lý do sự cố', 'Tracking note / exception reason')}
              <textarea
                rows={2}
                maxLength={1000}
                disabled={busy}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder={t(
                  'Bắt buộc khi báo sự cố hoặc hoàn hàng…',
                  'Required for an exception or return…',
                )}
              />
            </label>
            <div className={OPS.recordActions}>
              {SHIPMENT_TRANSITIONS[selected.status].map((next) => (
                <button
                  className={`button ${next === 'delivered' ? 'button-primary' : 'button-secondary'}`}
                  key={next}
                  disabled={busy}
                  onClick={() => {
                    if (['cancelled', 'delivered', 'returned'].includes(next)) {
                      setPendingTransition(next)
                      setError('')
                    } else void advance(selected, next)
                  }}
                >
                  {transitionLabel(next)}
                </button>
              ))}
            </div>
            {error && !pendingTransition && (
              <p className={OPS.formError} role="alert">
                {error}
              </p>
            )}
          </section>
        )}
        <section className={OPS.detailSection}>
          <h3>{t('Theo dõi hành trình', 'Tracking history')}</h3>
          <ol className={OPS.timeline}>
            {selected.events
              .slice()
              .reverse()
              .map((event) => (
                <li key={event.id}>
                  <span className={OPS.trackingDot} />
                  <div>
                    <StatusBadge value={event.status} />
                    <p>{event.description}</p>
                    <time dateTime={event.createdAt}>{dateTime(event.createdAt, locale)}</time>
                  </div>
                </li>
              ))}
          </ol>
        </section>
        <section className={OPS.detailSection}>
          <RecordLink to={`/care?customer=${order.customerId}&order=${order.id}&create=1`}>
            {t('Tạo yêu cầu hỗ trợ giao hàng', 'Create delivery support ticket')}
          </RecordLink>
        </section>
        <section className={OPS.detailSection}>
          <h3>{t('Lịch sử vận hành', 'Operations history')}</h3>
          <ActivityTimeline
            events={data.auditEvents.filter(
              (event) => event.entity === 'shipment' && event.entityId === selected.id,
            )}
          />
        </section>
      </DetailDrawer>
      {pendingTransition && (
        <Modal
          title={transitionLabel(pendingTransition)}
          onClose={() => {
            if (!busy) {
              setPendingTransition(null)
              setError('')
            }
          }}
        >
          <div className="modal-body">
            <p>
              {pendingTransition === 'delivered'
                ? t(
                    'Nhập ngày bàn giao thực tế theo xác nhận giao hàng. Nếu chưa có căn cứ, bỏ trống để hồ sơ bảo hành chờ đối soát.',
                    'Enter the actual handover date from delivery evidence. Leave blank if unavailable; warranty records will require reconciliation.',
                  )
                : pendingTransition === 'returned' && APP_MODE === 'live'
                  ? t(
                      'Ghi nhận hàng hoàn về. Nhận hàng và kiểm định riêng trong Kho. Tiền đã thu không tự hoàn.',
                      'Record the return. Receive and inspect the goods separately in Inventory. Payments are not automatically refunded.',
                    )
                  : pendingTransition === 'returned'
                    ? t(
                        'Đơn sẽ chuyển sang hoàn hàng và sản phẩm được nhập lại kho một lần. Tiền đã thu không tự hoàn; cần ghi nhận hoàn tiền riêng tại đơn hàng.',
                        'The order will be marked returned and items will be restocked once. Collected funds are not automatically refunded; record the refund separately on the order.',
                      )
                    : t(
                        'Hủy vận đơn chờ lấy hàng. Đơn hàng vẫn ở trạng thái đóng gói để có thể tạo vận đơn thay thế.',
                        'Cancel the shipment awaiting pickup. The order remains in packing so a replacement shipment can be created.',
                      )}
            </p>
            {pendingTransition === 'delivered' && (
              <label className={OPS.field}>
                {t('Ngày giao thực tế (theo chứng từ)', 'Actual delivery date (from evidence)')}
                <input
                  type="date"
                  value={actualDeliveredAt}
                  disabled={busy}
                  onChange={(event) => setActualDeliveredAt(event.target.value)}
                />
              </label>
            )}
            {['returned', 'exception'].includes(pendingTransition) && (
              <label className={OPS.field}>
                {t('Lý do hoàn hàng', 'Return reason')}
                <textarea
                  required
                  rows={2}
                  maxLength={1000}
                  value={description}
                  disabled={busy}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </label>
            )}
            {error && (
              <p className={OPS.formError} role="alert">
                {error}
              </p>
            )}
          </div>
          <div className="modal-actions">
            <button
              className="button button-secondary"
              disabled={busy}
              onClick={() => {
                setPendingTransition(null)
                setError('')
              }}
            >
              {t('Quay lại', 'Go back')}
            </button>
            <button
              className="button button-primary"
              disabled={busy || (pendingTransition === 'returned' && !description.trim())}
              onClick={() => void advance(selected, pendingTransition)}
            >
              {busy
                ? t('Đang xử lý…', 'Processing…')
                : APP_MODE === 'demo'
                  ? t('Xác nhận mô phỏng', 'Confirm simulation')
                  : pendingTransition === 'delivered'
                    ? t('Xác nhận đã giao', 'Confirm delivery')
                    : pendingTransition === 'returned'
                      ? t('Xác nhận hàng hoàn về', 'Confirm return')
                      : t('Xác nhận hủy phiếu', 'Confirm cancellation')}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
