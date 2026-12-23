import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageSquare, Pencil, Plus, ShoppingBag, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import { initials } from '../../lib/inbox'
import { useOperations } from '../../lib/operationsContext'
import { dateTime, money } from '../../lib/operationDomain'
import { operationLabel } from '../../lib/operationLabels'
import { operationsErrorMessage } from '../../lib/operationErrors'
import type { CustomerLifecycle, CustomerProfile } from '../operations/types'
import {
  ActivityTimeline,
  DetailDrawer,
  RecordLink,
  StatusBadge,
} from '../../components/OperationsUI'
import type { Customer } from '../../types/inbox'
import {
  CustomerClassificationBadges,
  CustomerPotentialControl,
} from '../../components/CustomerClassification'
import { OPS } from '../../components/operationsClasses'

export default function CustomerDrawer({
  customer,
  profile,
  newCustomerWindowDays,
  canRatePotential,
  onClose,
  onEdit,
  run,
  busy,
}: {
  customer: Customer
  profile?: CustomerProfile
  newCustomerWindowDays: number
  canRatePotential: boolean
  onClose: () => void
  onEdit: () => void
  run: ReturnType<typeof useOperations>['run']
  busy: boolean
}) {
  const { t, locale, label } = useI18n()
  const { inbox, data, service } = useOperations()
  const [note, setNote] = useState('')
  const [tag, setTag] = useState('')
  const [error, setError] = useState('')
  const act = async (action: Parameters<typeof run>[0], success: string) => {
    setError('')
    try {
      await run(action, success)
    } catch (cause) {
      setError(operationsErrorMessage(cause, locale))
    }
  }
  const update = (patch: Parameters<typeof service.updateCustomerProfile>[1]) =>
    act(
      () => service.updateCustomerProfile(customer.id, patch),
      t('Đã cập nhật hồ sơ khách hàng.', 'Customer profile updated.'),
    )
  const orders = data.orders.filter((order) => order.customerId === customer.id)
  const tickets = data.tickets.filter((ticket) => ticket.customerId === customer.id)
  const conversations = inbox.conversations.filter(
    (conversation) => conversation.customerId === customer.id,
  )
  const addTag = async (event: React.FormEvent) => {
    event.preventDefault()
    const value = tag.trim()
    if (!value) return
    if (
      profile?.tags.some((existing) => existing.toLocaleLowerCase() === value.toLocaleLowerCase())
    ) {
      setError(t('Nhãn này đã tồn tại.', 'This tag already exists.'))
      return
    }
    try {
      await run(
        () =>
          service.updateCustomerProfile(customer.id, { tags: [...(profile?.tags || []), value] }),
        t('Đã thêm nhãn.', 'Tag added.'),
      )
      setTag('')
      setError('')
    } catch (cause) {
      setError(operationsErrorMessage(cause, locale))
    }
  }
  const addNote = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!note.trim()) return
    try {
      await run(
        () => service.addCustomerNote(customer.id, note.trim()),
        t('Đã lưu ghi chú nội bộ.', 'Internal note saved.'),
      )
      setNote('')
      setError('')
    } catch (cause) {
      setError(operationsErrorMessage(cause, locale))
    }
  }
  return (
    <DetailDrawer
      title={customer.name}
      subtitle={`${customer.id.length > 16 ? `KH-${customer.id.slice(0, 8).toUpperCase()}` : customer.id} · CRM 360°`}
      onClose={onClose}
    >
      <div className={OPS.detailIntro}>
        <span className={OPS.avatar} style={{ backgroundColor: customer.avatarColor }}>
          {initials(customer.name)}
        </span>
        <div>
          <strong>{customer.name}</strong>
          <p>{customer.company || t('Khách hàng cá nhân', 'Individual customer')}</p>
          <span className="membership-badge">{label(customer.membership)}</span>
        </div>
        <button
          className="icon-button shrink-0"
          aria-label={t('Chỉnh sửa khách hàng', 'Edit customer')}
          onClick={onEdit}
        >
          <Pencil size={16} />
        </button>
      </div>
      <div className="space-y-2.5 border-b border-[#eff0f5] px-[21px] py-3.5">
        <CustomerClassificationBadges
          firstInboundAt={customer.firstInboundAt}
          potentialStatus={profile?.potentialStatus ?? customer.potentialStatus}
          windowDays={newCustomerWindowDays}
        />
        {canRatePotential && (
          <CustomerPotentialControl
            value={profile?.potentialStatus ?? customer.potentialStatus}
            disabled={busy}
            onChange={(status) =>
              void act(
                () => service.updateCustomerPotential(customer.id, status),
                t('Đã cập nhật đánh giá tiềm năng.', 'Customer potential rating updated.'),
              )
            }
          />
        )}
      </div>
      <div className={OPS.recordActionsPadded}>
        <Link className="button button-primary" to={`/orders?customer=${customer.id}&create=1`}>
          <Plus size={14} />
          {t('Tạo đơn hàng', 'Create order')}
        </Link>
        <Link className="button button-secondary" to={`/care?customer=${customer.id}&create=1`}>
          <Plus size={14} />
          {t('Tạo yêu cầu hỗ trợ', 'Create ticket')}
        </Link>
      </div>
      <section className={OPS.detailSection}>
        <h3>{t('Thông tin khách hàng', 'Customer information')}</h3>
        <dl className={OPS.detailList}>
          <div>
            <dt>{t('Điện thoại', 'Phone')}</dt>
            <dd>
              {customer.phone ? (
                <a href={`tel:${customer.phone.replace(/[^+\d]/g, '')}`}>{customer.phone}</a>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>
              {customer.email ? <a href={`mailto:${customer.email}`}>{customer.email}</a> : '—'}
            </dd>
          </div>
          <div>
            <dt>{t('Địa chỉ', 'Location')}</dt>
            <dd>{customer.location || '—'}</dd>
          </div>
        </dl>
        <div className={OPS.fieldGrid}>
          <label className={OPS.fieldInGrid}>
            {t('Vòng đời', 'Lifecycle')}
            <select
              disabled={busy}
              value={profile?.status || 'lead'}
              onChange={(e) => void update({ status: e.target.value as CustomerLifecycle })}
            >
              {['lead', 'active', 'inactive'].map((value) => (
                <option key={value} value={value}>
                  {operationLabel(value, locale)}
                </option>
              ))}
            </select>
          </label>
          <label className={OPS.fieldInGrid}>
            {t('Phụ trách', 'Owner')}
            <select
              disabled={busy}
              value={profile?.ownerId || ''}
              onChange={(e) => void update({ ownerId: e.target.value || null })}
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
            {t('Nguồn khách hàng', 'Customer source')}
            <select
              disabled={busy}
              value={profile?.source || 'manual'}
              onChange={(e) => void update({ source: e.target.value as CustomerProfile['source'] })}
            >
              {profile?.source === 'telegram' && (
                <option value="telegram" disabled>
                  {operationLabel('telegram', locale)}
                </option>
              )}
              {[
                'manual',
                'referral',
                'whatsapp',
                'instagram',
                'messenger',
                'livechat',
                'email',
              ].map((value) => (
                <option key={value} value={value}>
                  {operationLabel(value, locale)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>
      <section className={OPS.detailSection}>
        <h3>{t('Nhãn phân loại', 'Customer tags')}</h3>
        <div className={OPS.tagList}>
          {profile?.tags.map((value) => (
            <span className={OPS.tag} key={value}>
              {value}
              <button
                aria-label={t(`Xóa nhãn ${value}`, `Remove tag ${value}`)}
                disabled={busy}
                onClick={() => void update({ tags: profile.tags.filter((item) => item !== value) })}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
        <form className={OPS.noteForm} onSubmit={addTag}>
          <input
            aria-label={t('Nhãn khách hàng mới', 'New customer tag')}
            placeholder={t('Thêm nhãn…', 'Add a tag…')}
            maxLength={40}
            value={tag}
            disabled={busy}
            onChange={(e) => setTag(e.target.value)}
          />
          <button className="button button-secondary" disabled={busy || !tag.trim()}>
            <Plus size={13} />
            {t('Thêm', 'Add')}
          </button>
        </form>
      </section>
      <section className={OPS.detailSection}>
        <h3>
          <ShoppingBag size={15} /> {t('Đơn hàng gần đây', 'Recent orders')} ({orders.length})
        </h3>
        {orders
          .slice()
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 5)
          .map((order) => (
            <div className={OPS.relatedRecord} key={order.id}>
              <RecordLink to={`/orders?id=${order.id}`}>{order.number}</RecordLink>
              <StatusBadge value={order.status} />
              <span>{money(order.total, locale)}</span>
            </div>
          ))}
        {!orders.length && <p className={OPS.muted}>{t('Chưa có đơn hàng.', 'No orders yet.')}</p>}
      </section>
      <section className={OPS.detailSection}>
        <h3>
          {t('Yêu cầu hỗ trợ', 'Support tickets')} ({tickets.length})
        </h3>
        {tickets.slice(0, 5).map((ticket) => (
          <div className={OPS.relatedRecord} key={ticket.id}>
            <RecordLink to={`/care?id=${ticket.id}`}>
              {ticket.number} · {ticket.subject}
            </RecordLink>
            <StatusBadge value={ticket.status} />
          </div>
        ))}
        {!tickets.length && (
          <p className={OPS.muted}>{t('Chưa có yêu cầu hỗ trợ.', 'No support tickets yet.')}</p>
        )}
      </section>
      <section className={OPS.detailSection}>
        <h3>
          <MessageSquare size={15} /> {t('Hội thoại', 'Conversations')} ({conversations.length})
        </h3>
        {conversations.slice(0, 5).map((conversation) => (
          <div className={OPS.relatedRecord} key={conversation.id}>
            <RecordLink to={`/inbox?conversation=${conversation.id}`}>
              {conversation.subject}
            </RecordLink>
            <small>{operationLabel(conversation.channel, locale)}</small>
          </div>
        ))}
      </section>
      <section className={OPS.detailSection}>
        <h3>{t('Ghi chú nội bộ', 'Internal notes')}</h3>
        <form className={OPS.noteForm} onSubmit={addNote}>
          <textarea
            aria-label={t('Ghi chú khách hàng', 'Customer note')}
            placeholder={t(
              'Ghi lại nhu cầu hoặc lần liên hệ…',
              'Record customer needs or a follow-up…',
            )}
            maxLength={2000}
            value={note}
            disabled={busy}
            onChange={(e) => setNote(e.target.value)}
          />
          <button className="button button-secondary" disabled={busy || !note.trim()}>
            {t('Lưu ghi chú', 'Save note')}
          </button>
        </form>
        <ol className={OPS.commentList}>
          {profile?.notes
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
        <h3>{t('Lịch sử thay đổi', 'Activity history')}</h3>
        <ActivityTimeline
          events={data.auditEvents.filter(
            (event) => event.entity === 'customer' && event.entityId === customer.id,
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
