import { useState } from 'react'
import { Clock3 } from 'lucide-react'
import { useI18n } from '../../i18n'
import { useOperations } from '../../lib/operationsContext'
import { dateTime, TICKET_TRANSITIONS } from '../../lib/operationDomain'
import { operationLabel } from '../../lib/operationLabels'
import { operationsErrorMessage } from '../../lib/operationErrors'
import type { Ticket, TicketPatch, TicketStatus } from '../operations/types'
import {
  ActivityTimeline,
  DetailDrawer,
  InlineNotice,
  RecordLink,
  StatusBadge,
} from '../../components/OperationsUI'
import { OPS } from '../../components/operationsClasses'

export default function TicketDrawer({
  ticket,
  now,
  onClose,
}: {
  ticket: Ticket
  now: number
  onClose: () => void
}) {
  const { t, locale } = useI18n()
  const { data, inbox, service, busy, run } = useOperations()
  const [resolution, setResolution] = useState(ticket.resolution)
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const customer = ticket.customer ?? inbox.customers.find((item) => item.id === ticket.customerId)
  const order = data.orders.find((item) => item.id === ticket.orderId)
  const resolved = ['resolved', 'closed'].includes(ticket.status)
  const checkpoint = resolved && ticket.resolvedAt ? Date.parse(ticket.resolvedAt) : now
  const remaining = Date.parse(ticket.dueAt) - checkpoint
  const minutes = Math.ceil(Math.abs(remaining) / 60_000)
  const duration =
    minutes >= 60
      ? t(
          `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút`,
          `${Math.floor(minutes / 60)}h ${minutes % 60}m`,
        )
      : t(`${minutes} phút`, `${minutes}m`)
  const update = async (patch: TicketPatch) => {
    setError('')
    try {
      await run(
        () => service.updateTicket(ticket.id, patch),
        t('Đã cập nhật yêu cầu.', 'Support ticket updated.'),
      )
    } catch (cause) {
      setError(operationsErrorMessage(cause, locale))
    }
  }
  const changeStatus = async (status: TicketStatus) => {
    if (['resolved', 'closed'].includes(status) && resolution.trim().length < 5) {
      setError(
        t(
          'Nhập kết quả xử lý ít nhất 5 ký tự trước khi hoàn tất yêu cầu.',
          'Enter a resolution of at least 5 characters before completing the ticket.',
        ),
      )
      return
    }
    await update({
      status,
      ...(['resolved', 'closed'].includes(status) ? { resolution: resolution.trim() } : {}),
    })
  }
  const addComment = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!comment.trim()) return
    setError('')
    try {
      await run(
        () => service.addTicketComment(ticket.id, comment.trim()),
        t('Đã thêm ghi chú nội bộ.', 'Internal note added.'),
      )
      setComment('')
    } catch (cause) {
      setError(operationsErrorMessage(cause, locale))
    }
  }
  const localDate = (() => {
    const value = new Date(ticket.dueAt)
    return new Date(value.getTime() - value.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
  })()
  return (
    <DetailDrawer
      title={ticket.number}
      subtitle={t('YÊU CẦU HỖ TRỢ', 'SUPPORT TICKET')}
      onClose={onClose}
    >
      <section className={OPS.detailSection}>
        <h3>{ticket.subject}</h3>
        <div className={OPS.recordActions}>
          <StatusBadge value={ticket.status} />
          <StatusBadge value={ticket.priority} />
          <StatusBadge value={ticket.category} />
        </div>
        <p className={OPS.description}>{ticket.description}</p>
      </section>
      <section
        className={`${OPS.slaBase} ${remaining < 0 ? OPS.slaOverdue : OPS.slaNormal} mx-[21px]`}
      >
        <Clock3 size={18} />
        <div>
          <strong>
            {resolved
              ? t('SLA đã dừng', 'SLA timer stopped')
              : remaining < 0
                ? t('SLA quá hạn', 'SLA overdue')
                : t('Trong thời hạn SLA', 'Within SLA')}
          </strong>
          <p>
            {resolved
              ? remaining < 0
                ? t(`Hoàn tất trễ ${duration}`, `Completed ${duration} late`)
                : t('Hoàn tất trước hạn', 'Completed before deadline')
              : remaining < 0
                ? t(`Quá hạn ${duration}`, `Overdue by ${duration}`)
                : t(`Còn ${duration}`, `${duration} remaining`)}
          </p>
          <small>
            {t('Hạn xử lý', 'Due')}: {dateTime(ticket.dueAt, locale)}
          </small>
        </div>
      </section>
      <section className={OPS.detailSection}>
        <h3>{t('Liên kết nghiệp vụ', 'Linked records')}</h3>
        <dl className={OPS.detailList}>
          <div>
            <dt>{t('Khách hàng', 'Customer')}</dt>
            <dd>
              <RecordLink to={`/customers?id=${ticket.customerId}`}>
                {customer?.name || ticket.customerId}
              </RecordLink>
            </dd>
          </div>
          {order && (
            <div>
              <dt>{t('Đơn hàng', 'Order')}</dt>
              <dd>
                <RecordLink to={`/orders?id=${order.id}`}>{order.number}</RecordLink>
              </dd>
            </div>
          )}
          {ticket.conversationId && (
            <div>
              <dt>{t('Hội thoại', 'Conversation')}</dt>
              <dd>
                <RecordLink to={`/inbox?conversation=${ticket.conversationId}`}>
                  {t('Mở hội thoại gốc', 'Open original conversation')}
                </RecordLink>
              </dd>
            </div>
          )}
        </dl>
      </section>
      <section className={OPS.detailSection}>
        <h3>{t('Phân công và xử lý', 'Assignment and resolution')}</h3>
        <div className={OPS.fieldGrid}>
          <label className={OPS.fieldInGrid}>
            {t('Người phụ trách', 'Assignee')}
            <select
              disabled={busy}
              value={ticket.assigneeId || ''}
              onChange={(e) => void update({ assigneeId: e.target.value || null })}
            >
              <option value="">{t('Chưa phân công', 'Unassigned')}</option>
              {inbox.agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                </option>
              ))}
            </select>
          </label>
          <label className={OPS.fieldInGrid}>
            {t('Mức ưu tiên', 'Priority')}
            <select
              disabled={busy}
              value={ticket.priority}
              onChange={(e) => void update({ priority: e.target.value as Ticket['priority'] })}
            >
              {['low', 'normal', 'high', 'urgent'].map((value) => (
                <option key={value} value={value}>
                  {operationLabel(value, locale)}
                </option>
              ))}
            </select>
          </label>
          <label className={OPS.fieldInGrid}>
            {t('Hạn SLA', 'SLA deadline')}
            <input
              aria-label={t('Hạn SLA yêu cầu', 'Ticket SLA deadline')}
              type="datetime-local"
              value={localDate}
              disabled={busy || resolved}
              onChange={(e) => {
                if (e.target.value) void update({ dueAt: new Date(e.target.value).toISOString() })
              }}
            />
          </label>
        </div>
        <label className={`${OPS.field} mt-3.5`}>
          {t('Kết quả xử lý', 'Resolution')}
          <textarea
            rows={3}
            maxLength={5000}
            disabled={busy}
            value={resolution}
            onChange={(e) => setResolution(e.target.value)}
            placeholder={t(
              'Ghi rõ giải pháp và kết quả đã xác nhận với khách…',
              'Describe the solution and confirmed outcome…',
            )}
          />
        </label>
        <div className={OPS.recordActions}>
          <button
            className="button button-secondary"
            disabled={busy || resolution.trim() === ticket.resolution || !resolution.trim()}
            onClick={() => void update({ resolution: resolution.trim() })}
          >
            {t('Lưu kết quả', 'Save resolution')}
          </button>
          {TICKET_TRANSITIONS[ticket.status].map((status) => (
            <button
              className={`button ${status === 'resolved' ? 'button-primary' : 'button-secondary'}`}
              disabled={busy}
              key={status}
              onClick={() => void changeStatus(status)}
            >
              {status === 'open' ? t('Mở lại', 'Reopen') : operationLabel(status, locale)}
            </button>
          ))}
        </div>
      </section>
      <section className={OPS.detailSection}>
        <h3>{t('Trao đổi nội bộ', 'Internal discussion')}</h3>
        <InlineNotice>
          {t(
            'Ghi chú chỉ dành cho đội ngũ nội bộ, không gửi đến khách hàng.',
            'Notes are internal only and are not sent to the customer.',
          )}
        </InlineNotice>
        <form className={OPS.noteForm} onSubmit={addComment}>
          <textarea
            aria-label={t('Ghi chú yêu cầu hỗ trợ', 'Support ticket note')}
            disabled={busy}
            rows={3}
            maxLength={5000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t(
              'Cập nhật tiến độ, phối hợp với đồng đội…',
              'Share progress or coordinate with teammates…',
            )}
          />
          <button className="button button-secondary" disabled={busy || !comment.trim()}>
            {t('Thêm ghi chú', 'Add note')}
          </button>
        </form>
        <ol className={OPS.commentList}>
          {ticket.comments
            .slice()
            .reverse()
            .map((item) => (
              <li key={item.id}>
                <p>{item.text}</p>
                <small>
                  {inbox.agents.find((agent) => agent.id === item.authorId)?.name || item.authorId}{' '}
                  · {dateTime(item.createdAt, locale)}
                </small>
              </li>
            ))}
        </ol>
      </section>
      <section className={OPS.detailSection}>
        <h3>{t('Lịch sử xử lý', 'Activity history')}</h3>
        <ActivityTimeline
          events={data.auditEvents.filter(
            (event) => event.entity === 'ticket' && event.entityId === ticket.id,
          )}
        />
      </section>
      {error && (
        <p className={OPS.formError} role="alert">
          {error}
        </p>
      )}
    </DetailDrawer>
  )
}
