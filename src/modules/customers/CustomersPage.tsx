import { useEffect, useRef, useState } from 'react'
import { APP_MODE } from '../../services/inboxService'
import { useSearchParams } from 'react-router-dom'
import { BadgeCheck, Plus, ShoppingBag, UserPlus, Users } from 'lucide-react'
import { useI18n } from '../../i18n'
import { initials } from '../../lib/inbox'
import { useOperations } from '../../lib/operationsContext'
import { money, normalizeSearch } from '../../lib/operationDomain'
import { operationLabel } from '../../lib/operationLabels'
import { operationsErrorMessage } from '../../lib/operationErrors'
import {
  EmptyState,
  Metrics,
  ModulePageHeader,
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
import { CC } from '../../components/customerClassificationClasses'
import { isAdministrator, useAppAccess } from '../../lib/access'
import { CustomerClassificationBadges } from '../../components/CustomerClassification'
import CustomerDrawer from './CustomerDrawer'
import { OPS } from '../../components/operationsClasses'

export default function CustomersPage() {
  const { t, locale, label } = useI18n()
  const { inbox, data, busy, run, service, refresh } = useOperations()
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
  const windowChannel = useRef<BroadcastChannel | null>(null)
  useEffect(() => {
    if (APP_MODE !== 'live' || typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel('smartsales:customer-window')
    windowChannel.current = channel
    channel.onmessage = () => {
      void refresh().catch((cause) => setWindowError(operationsErrorMessage(cause, locale)))
    }
    return () => {
      windowChannel.current = null
      channel.close()
    }
  }, [locale, refresh])
  const [now, setNow] = useState(Date.now())
  useEffect(() => setWindowDaysDraft(data.newCustomerWindowDays), [data.newCustomerWindowDays])
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) setNow(Date.now())
    }, 60_000)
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
      windowChannel.current?.postMessage('refresh')
    } catch (cause) {
      setWindowError(operationsErrorMessage(cause, locale))
    }
  }
  const deliveredRevenue = data.orders
    .filter((order) => order.status === 'delivered')
    .reduce((sum, order) => sum + order.total, 0)
  return (
    <div className={OPS.page}>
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
            label: t('Giai đoạn đầu mối', 'Lead stage'),
            hint: t('Theo vòng đời khách hàng', 'Based on customer lifecycle'),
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
        <section className={CC.settings}>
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
            <p className={OPS.formError} role="alert">
              {windowError}
            </p>
          )}
        </section>
      )}
      <div className={selected ? OPS.splitWithDetail : OPS.split}>
        <section className={OPS.card}>
          <SearchToolbar
            value={search}
            onChange={setSearch}
            placeholder={t('Tìm tên, email, số điện thoại…', 'Search name, email, phone…')}
          >
            <select
              className={OPS.filterSelect}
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
              className={OPS.filterSelect}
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
              className={OPS.filterSelect}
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
              className={OPS.filterSelect}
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
              className={OPS.filterSelect}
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
          <div className={OPS.recordCount}>
            {t(`${customers.length} khách hàng`, `${customers.length} customers`)}
          </div>
          {customers.length ? (
            <div className={OPS.tableWrap}>
              <table className={OPS.table}>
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
                            className={`${OPS.rowButton} ${OPS.customerCell}`}
                            onClick={() => setParams({ id: customer.id })}
                          >
                            <span
                              className={OPS.avatar}
                              style={{ backgroundColor: customer.avatarColor }}
                            >
                              {initials(customer.name)}
                            </span>
                            <span>
                              <strong>{customer.name}</strong>
                              <small>
                                {customer.id.length > 16
                                  ? customer.company || t('Cá nhân', 'Individual')
                                  : `${customer.id} · ${customer.company || t('Cá nhân', 'Individual')}`}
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
