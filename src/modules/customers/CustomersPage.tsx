import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  BadgeCheck,
  MessageSquare,
  Pencil,
  Plus,
  ShoppingBag,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useI18n } from '../../i18n'
import { initials } from '../../lib/inbox'
import { useOperations } from '../../lib/operationsContext'
import { dateTime, money, normalizeSearch } from '../../lib/operationDomain'
import { operationLabel } from '../../lib/operationLabels'
import { operationsErrorMessage } from '../../lib/operationErrors'
import type { CustomerLifecycle, CustomerProfile } from '../operations/types'
import {
  ActivityTimeline,
  DetailDrawer,
  EmptyState,
  Metrics,
  ModulePageHeader,
  RecordLink,
  SearchToolbar,
  StatusBadge,
} from '../../components/OperationsUI'
import CustomerForm from './CustomerForm'
import type { Customer } from '../../types/inbox'
import {
  classifyCustomerTenure,
  MAX_NEW_CUSTOMER_WINDOW_DAYS,
  MIN_NEW_CUSTOMER_WINDOW_DAYS,
} from '../../lib/customerClassification'
import type { CustomerPotentialStatus, CustomerTenure } from '../../lib/customerClassification'
import { isAdministrator, useAppAccess } from '../../lib/access'
import {
  CustomerClassificationBadges,
  CustomerPotentialControl,
} from '../../components/CustomerClassification'

export default function CustomersPage() {
  const { t, locale, label } = useI18n()
  const { inbox, data, busy, run, service } = useOperations()
  const access = useAppAccess()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [membership, setMembership] = useState('all')
  const [owner, setOwner] = useState('all')
  const [tenure, setTenure] = useState<CustomerTenure | 'all'>('all')
  const [potentialStatus, setPotentialStatus] = useState<CustomerPotentialStatus | 'all'>('all')
  const [windowDaysDraft, setWindowDaysDraft] = useState(data.newCustomerWindowDays)
  const [windowError, setWindowError] = useState('')
  const [now, setNow] = useState(Date.now())
  useEffect(() => setWindowDaysDraft(data.newCustomerWindowDays), [data.newCustomerWindowDays])
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const [form, setForm] = useState<Customer | 'new' | null>(null)
  const selected = inbox.customers.find((customer) => customer.id === params.get('id'))
  const profiles = new Map(data.customerProfiles.map((profile) => [profile.customerId, profile]))
  const customers = inbox.customers.filter((customer) => {
    const profile = profiles.get(customer.id)
    return (
      (status === 'all' || profile?.status === status) &&
      (membership === 'all' || customer.membership === membership) &&
      (tenure === 'all' ||
        classifyCustomerTenure(
          customer.firstInboundAt,
          new Date(now).toISOString(),
          data.newCustomerWindowDays,
        ).tenure === tenure) &&
      (potentialStatus === 'all' || profile?.potentialStatus === potentialStatus) &&
      (owner === 'all' ||
        (owner === 'unassigned' ? !profile?.ownerId : profile?.ownerId === owner)) &&
      normalizeSearch(
        [
          customer.id,
          customer.name,
          customer.phone,
          customer.email,
          customer.company,
          ...(profile?.tags || []),
        ].join(' '),
      ).includes(normalizeSearch(search.trim()))
    )
  })
  const clear = () => {
    setSearch('')
    setStatus('all')
    setMembership('all')
    setOwner('all')
    setTenure('all')
    setPotentialStatus('all')
  }
  const canRatePotential =
    access.permissions.includes('inbox.message') || access.permissions.includes('crm.manage')
  const canConfigureWindow = isAdministrator(access)
  const saveWindowDays = async (event: React.FormEvent) => {
    event.preventDefault()
    setWindowError('')
    try {
      await run(
        () => service.updateNewCustomerWindowDays(windowDaysDraft),
        t('Đã lưu ngưỡng phân loại khách mới.', 'New-customer classification window saved.'),
      )
    } catch (cause) {
      setWindowError(operationsErrorMessage(cause, locale))
    }
  }
  const deliveredRevenue = data.orders
    .filter((order) => order.status === 'delivered')
    .reduce((sum, order) => sum + order.total, 0)
  return (
    <div className="ops-page">
      <ModulePageHeader
        eyebrow="CRM 360°"
        title={t('Khách hàng', 'Customers')}
        description={t(
          'Một hồ sơ thống nhất. Hiểu khách hàng qua từng đơn hàng và lần tương tác.',
          'One connected profile. Understand every customer through orders and interactions.',
        )}
        action={
          <button className="button button-primary" onClick={() => setForm('new')}>
            <Plus size={16} />
            {t('Thêm khách hàng', 'Add customer')}
          </button>
        }
      />
      <Metrics
        items={[
          {
            label: t('Tổng khách hàng', 'Total customers'),
            value: inbox.customers.length,
            icon: Users,
          },
          {
            label: t('Khách hàng tiềm năng', 'Leads'),
            value: data.customerProfiles.filter((p) => p.status === 'lead').length,
            icon: UserPlus,
            color: 'amber',
          },
          {
            label: t('Thành viên Vàng / Bạch kim', 'Gold / Platinum members'),
            value: inbox.customers.filter((c) => ['Gold', 'Platinum'].includes(c.membership))
              .length,
            icon: BadgeCheck,
            color: 'green',
          },
          {
            label: t('Giá trị đơn đã giao', 'Delivered order value'),
            value: money(deliveredRevenue, locale),
            icon: ShoppingBag,
            hint: t('Tổng toàn bộ khách hàng', 'Across all customers'),
          },
        ]}
      />
      {canConfigureWindow && (
        <section className="customer-classification-settings">
          <div>
            <h2>{t('Phân loại khách hàng', 'Customer classification')}</h2>
            <p>
              {t(
                'Khách nhắn tin lần đầu trong khoảng này được tính là khách mới.',
                'A first-time inbound message within this window marks a customer as new.',
              )}
            </p>
          </div>
          <form onSubmit={saveWindowDays}>
            <label>
              <span>{t('Ngưỡng khách mới (ngày)', 'New-customer window (days)')}</span>
              <input
                type="number"
                min={MIN_NEW_CUSTOMER_WINDOW_DAYS}
                max={MAX_NEW_CUSTOMER_WINDOW_DAYS}
                step="1"
                value={windowDaysDraft}
                disabled={busy}
                onChange={(event) => setWindowDaysDraft(Number(event.target.value))}
              />
            </label>
            <button
              className="button button-primary"
              disabled={
                busy ||
                !Number.isSafeInteger(windowDaysDraft) ||
                windowDaysDraft < MIN_NEW_CUSTOMER_WINDOW_DAYS ||
                windowDaysDraft > MAX_NEW_CUSTOMER_WINDOW_DAYS ||
                windowDaysDraft === data.newCustomerWindowDays
              }
            >
              {t('Lưu ngưỡng', 'Save window')}
            </button>
          </form>
          {windowError && (
            <p className="ops-form-error" role="alert">
              {windowError}
            </p>
          )}
        </section>
      )}
      <div className={`ops-split ${selected ? 'has-detail' : ''}`}>
        <section className="ops-card">
          <SearchToolbar
            value={search}
            onChange={setSearch}
            placeholder={t('Tìm tên, email, số điện thoại…', 'Search name, email, phone…')}
          >
            <select
              className="ops-filter-select"
              aria-label={t('Lọc theo thời gian khách hàng', 'Filter customer tenure')}
              value={tenure}
              onChange={(e) => setTenure(e.target.value as CustomerTenure | 'all')}
            >
              <option value="all">{t('Tất cả thời gian', 'All tenures')}</option>
              <option value="new">{t('Khách mới', 'New customers')}</option>
              <option value="existing">{t('Khách cũ', 'Existing customers')}</option>
              <option value="unknown">{t('Chưa inbox', 'No inbound yet')}</option>
            </select>
            <select
              className="ops-filter-select"
              aria-label={t('Lọc theo tiềm năng', 'Filter by potential')}
              value={potentialStatus}
              onChange={(e) =>
                setPotentialStatus(e.target.value as CustomerPotentialStatus | 'all')
              }
            >
              <option value="all">{t('Tất cả tiềm năng', 'All ratings')}</option>
              <option value="potential">{t('Tiềm năng', 'Potential')}</option>
              <option value="non_potential">{t('Không tiềm năng', 'Not potential')}</option>
              <option value="unrated">{t('Chưa đánh giá', 'Unrated')}</option>
            </select>
            <select
              className="ops-filter-select"
              aria-label={t('Lọc vòng đời khách hàng', 'Filter customer lifecycle')}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">{t('Tất cả vòng đời', 'All lifecycle stages')}</option>
              {['lead', 'active', 'inactive'].map((value) => (
                <option key={value} value={value}>
                  {operationLabel(value, locale)}
                </option>
              ))}
            </select>
            <select
              className="ops-filter-select"
              aria-label={t('Lọc hạng thành viên', 'Filter membership')}
              value={membership}
              onChange={(e) => setMembership(e.target.value)}
            >
              <option value="all">{t('Tất cả hạng', 'All memberships')}</option>
              {['Standard', 'Silver', 'Gold', 'Platinum'].map((value) => (
                <option key={value} value={value}>
                  {label(value)}
                </option>
              ))}
            </select>
            <select
              className="ops-filter-select"
              aria-label={t('Lọc người phụ trách', 'Filter customer owner')}
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
            >
              <option value="all">{t('Tất cả nhân viên', 'All teammates')}</option>
              <option value="unassigned">{t('Chưa phân công', 'Unassigned')}</option>
              {inbox.agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                </option>
              ))}
            </select>
          </SearchToolbar>
          <div className="ops-record-count">
            {t(`${customers.length} khách hàng`, `${customers.length} customers`)}
          </div>
          {customers.length ? (
            <div className="ops-table-wrap">
              <table className="ops-table">
                <thead>
                  <tr>
                    <th>{t('Khách hàng', 'Customer')}</th>
                    <th>{t('Phân loại', 'Classification')}</th>
                    <th>{t('Liên hệ', 'Contact')}</th>
                    <th>{t('Vòng đời', 'Lifecycle')}</th>
                    <th>{t('Hạng thành viên', 'Membership')}</th>
                    <th>{t('Đơn hàng', 'Orders')}</th>
                    <th>{t('Phụ trách', 'Owner')}</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => {
                    const profile = profiles.get(customer.id)
                    const orders = data.orders.filter((order) => order.customerId === customer.id)
                    return (
                      <tr
                        key={customer.id}
                        className={selected?.id === customer.id ? 'selected' : ''}
                      >
                        <td>
                          <button
                            className="ops-row-button ops-customer-cell"
                            onClick={() => setParams({ id: customer.id })}
                          >
                            <span
                              className="ops-avatar"
                              style={{ backgroundColor: customer.avatarColor }}
                            >
                              {initials(customer.name)}
                            </span>
                            <span>
                              <strong>{customer.name}</strong>
                              <small>
                                {customer.id} · {customer.company || t('Cá nhân', 'Individual')}
                              </small>
                            </span>
                          </button>
                        </td>
                        <td>
                          <CustomerClassificationBadges
                            firstInboundAt={customer.firstInboundAt}
                            potentialStatus={profile?.potentialStatus ?? customer.potentialStatus}
                            windowDays={data.newCustomerWindowDays}
                          />
                        </td>
                        <td>
                          <span>{customer.phone || '—'}</span>
                          <small>{customer.email || '—'}</small>
                        </td>
                        <td>
                          <StatusBadge value={profile?.status || 'lead'} />
                        </td>
                        <td>{label(customer.membership)}</td>
                        <td>
                          <strong>{orders.length}</strong>
                          <small>
                            {money(
                              orders
                                .filter((order) => order.status === 'delivered')
                                .reduce((sum, order) => sum + order.total, 0),
                              locale,
                            )}
                          </small>
                        </td>
                        <td>
                          {inbox.agents.find((agent) => agent.id === profile?.ownerId)?.name ||
                            t('Chưa phân công', 'Unassigned')}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              message={t('Không tìm thấy khách hàng', 'No customers found')}
              onClear={clear}
            />
          )}
        </section>
        {selected && (
          <CustomerDrawer
            key={selected.id}
            customer={selected}
            profile={profiles.get(selected.id)}
            newCustomerWindowDays={data.newCustomerWindowDays}
            canRatePotential={canRatePotential}
            onClose={() => setParams({})}
            onEdit={() => setForm(selected)}
            run={run}
            busy={busy}
          />
        )}
      </div>
      {form && (
        <CustomerForm
          customer={form === 'new' ? null : form}
          onClose={() => setForm(null)}
          onSaved={(customer) => setParams({ id: customer.id })}
        />
      )}
    </div>
  )
}

function CustomerDrawer({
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
    <DetailDrawer title={customer.name} subtitle={`${customer.id} · CRM 360°`} onClose={onClose}>
      <div className="ops-detail-intro">
        <span className="ops-avatar" style={{ backgroundColor: customer.avatarColor }}>
          {initials(customer.name)}
        </span>
        <div>
          <strong>{customer.name}</strong>
          <p>{customer.company || t('Khách hàng cá nhân', 'Individual customer')}</p>
          <span className="membership-badge">{label(customer.membership)}</span>
        </div>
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
        <button
          className="icon-button"
          aria-label={t('Chỉnh sửa khách hàng', 'Edit customer')}
          onClick={onEdit}
        >
          <Pencil size={16} />
        </button>
      </div>
      <div className="ops-record-actions">
        <Link className="button button-primary" to={`/orders?customer=${customer.id}&create=1`}>
          <Plus size={14} />
          {t('Tạo đơn hàng', 'Create order')}
        </Link>
        <Link className="button button-secondary" to={`/care?customer=${customer.id}&create=1`}>
          <Plus size={14} />
          {t('Tạo yêu cầu hỗ trợ', 'Create ticket')}
        </Link>
      </div>
      <section className="ops-detail-section">
        <h3>{t('Thông tin khách hàng', 'Customer information')}</h3>
        <dl className="ops-detail-list">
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
        <div className="ops-field-grid">
          <label className="ops-field">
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
          <label className="ops-field">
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
          <label className="ops-field">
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
      <section className="ops-detail-section">
        <h3>{t('Nhãn phân loại', 'Customer tags')}</h3>
        <div className="ops-tag-list">
          {profile?.tags.map((value) => (
            <span className="ops-tag" key={value}>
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
        <form className="ops-note-form" onSubmit={addTag}>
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
      <section className="ops-detail-section">
        <h3>
          <ShoppingBag size={15} /> {t('Đơn hàng gần đây', 'Recent orders')} ({orders.length})
        </h3>
        {orders
          .slice()
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 5)
          .map((order) => (
            <div className="ops-related-record" key={order.id}>
              <RecordLink to={`/orders?id=${order.id}`}>{order.number}</RecordLink>
              <StatusBadge value={order.status} />
              <span>{money(order.total, locale)}</span>
            </div>
          ))}
        {!orders.length && <p className="ops-muted">{t('Chưa có đơn hàng.', 'No orders yet.')}</p>}
      </section>
      <section className="ops-detail-section">
        <h3>
          {t('Yêu cầu hỗ trợ', 'Support tickets')} ({tickets.length})
        </h3>
        {tickets.slice(0, 5).map((ticket) => (
          <div className="ops-related-record" key={ticket.id}>
            <RecordLink to={`/care?id=${ticket.id}`}>
              {ticket.number} · {ticket.subject}
            </RecordLink>
            <StatusBadge value={ticket.status} />
          </div>
        ))}
        {!tickets.length && (
          <p className="ops-muted">{t('Chưa có yêu cầu hỗ trợ.', 'No support tickets yet.')}</p>
        )}
      </section>
      <section className="ops-detail-section">
        <h3>
          <MessageSquare size={15} /> {t('Hội thoại', 'Conversations')} ({conversations.length})
        </h3>
        {conversations.slice(0, 5).map((conversation) => (
          <div className="ops-related-record" key={conversation.id}>
            <RecordLink to={`/inbox?conversation=${conversation.id}`}>
              {conversation.subject}
            </RecordLink>
            <small>{operationLabel(conversation.channel, locale)}</small>
          </div>
        ))}
      </section>
      <section className="ops-detail-section">
        <h3>{t('Ghi chú nội bộ', 'Internal notes')}</h3>
        <form className="ops-note-form" onSubmit={addNote}>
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
        <ol className="ops-comment-list">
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
      <section className="ops-detail-section">
        <h3>{t('Lịch sử thay đổi', 'Activity history')}</h3>
        <ActivityTimeline
          events={data.auditEvents.filter(
            (event) => event.entity === 'customer' && event.entityId === customer.id,
          )}
        />
      </section>
      {error && (
        <p className="ops-form-error" role="alert">
          {error}
        </p>
      )}
    </DetailDrawer>
  )
}
