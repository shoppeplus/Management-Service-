import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BadgeCheck, Clock3, Headphones, Plus, UserRoundCheck } from 'lucide-react'
import { useI18n } from '../../i18n'
import { useOperations } from '../../lib/operationsContext'
import { dateTime, normalizeSearch } from '../../lib/operationDomain'
import { operationLabel } from '../../lib/operationLabels'
import type { Ticket } from '../operations/types'
import {
  EmptyState,
  Metrics,
  ModulePageHeader,
  SearchToolbar,
  StatusBadge,
} from '../../components/OperationsUI'
import TicketForm from './TicketForm'
import TicketDrawer from './TicketDrawer'
import { OPS } from '../../components/operationsClasses'

export default function CarePage() {
  const { t, locale } = useI18n()
  const { data, inbox } = useOperations()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [priority, setPriority] = useState('all')
  const [assignee, setAssignee] = useState('all')
  const [creating, setCreating] = useState(false)
  const createOpen = creating || params.get('create') === '1'
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) setNow(Date.now())
    }, 60_000)
    return () => clearInterval(timer)
  }, [])
  const selected = data.tickets.find((ticket) => ticket.id === params.get('id'))
  const customerForTicket = (ticket: Ticket) =>
    ticket.customer ?? inbox.customers.find((item) => item.id === ticket.customerId)
  const open = data.tickets.filter((ticket) => !['resolved', 'closed'].includes(ticket.status))
  const filtered = data.tickets
    .filter((ticket) => {
      const customer = customerForTicket(ticket)
      return (
        (status === 'all' || ticket.status === status) &&
        (priority === 'all' || ticket.priority === priority) &&
        (assignee === 'all' ||
          (assignee === 'unassigned' ? !ticket.assigneeId : ticket.assigneeId === assignee)) &&
        normalizeSearch(
          [ticket.number, ticket.subject, ticket.description, customer?.name, customer?.phone].join(
            ' ',
          ),
        ).includes(normalizeSearch(search.trim()))
      )
    })
    .sort(
      (a, b) =>
        Number(['resolved', 'closed'].includes(a.status)) -
          Number(['resolved', 'closed'].includes(b.status)) || a.dueAt.localeCompare(b.dueAt),
    )
  const clear = () => {
    setSearch('')
    setStatus('all')
    setPriority('all')
    setAssignee('all')
  }
  const closeForm = () => {
    setCreating(false)
    setParams(
      (old) => {
        const next = new URLSearchParams(old)
        next.delete('create')
        return next
      },
      { replace: true },
    )
  }
  return (
    <div className={OPS.page}>
      <ModulePageHeader
        eyebrow={t('CHĂM SÓC KHÁCH HÀNG', 'CUSTOMER CARE')}
        title={t('Giải quyết trọn vẹn từng yêu cầu', 'Resolve every customer request')}
        description={t(
          'Theo dõi yêu cầu, phân công nhân viên và xử lý đúng hạn trên cùng một nơi.',
          'Track support requests, assign teammates and meet every deadline in one place.',
        )}
        action={
          <button className="button button-primary" onClick={() => setCreating(true)}>
            <Plus size={16} />
            {t('Tạo yêu cầu hỗ trợ', 'Create support ticket')}
          </button>
        }
      />
      <Metrics
        items={[
          { label: t('Đang cần xử lý', 'Active requests'), value: open.length, icon: Headphones },
          {
            label: t('SLA quá hạn', 'Overdue SLA'),
            value: open.filter((ticket) => Date.parse(ticket.dueAt) < now).length,
            icon: Clock3,
            color: 'amber',
            hint: t('Chỉ tính yêu cầu chưa giải quyết', 'Unresolved requests only'),
          },
          {
            label: t('Chưa phân công', 'Unassigned'),
            value: open.filter((ticket) => !ticket.assigneeId).length,
            icon: UserRoundCheck,
          },
          {
            label: t('Đã giải quyết / đóng', 'Resolved / closed'),
            value: data.tickets.length - open.length,
            icon: BadgeCheck,
            color: 'green',
          },
        ]}
      />
      <div className={selected ? OPS.splitWithDetail : OPS.split}>
        <section className={OPS.card}>
          <SearchToolbar
            value={search}
            onChange={setSearch}
            placeholder={t('Tìm mã, nội dung, khách hàng…', 'Search ticket, subject, customer…')}
          >
            <select
              className={OPS.filterSelect}
              aria-label={t('Lọc trạng thái yêu cầu', 'Filter ticket status')}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">{t('Tất cả trạng thái', 'All statuses')}</option>
              {['open', 'in_progress', 'waiting', 'resolved', 'closed'].map((value) => (
                <option key={value} value={value}>
                  {operationLabel(value, locale)}
                </option>
              ))}
            </select>
            <select
              className={OPS.filterSelect}
              aria-label={t('Lọc ưu tiên yêu cầu', 'Filter ticket priority')}
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="all">{t('Tất cả ưu tiên', 'All priorities')}</option>
              {['low', 'normal', 'high', 'urgent'].map((value) => (
                <option key={value} value={value}>
                  {operationLabel(value, locale)}
                </option>
              ))}
            </select>
            <select
              className={OPS.filterSelect}
              aria-label={t('Lọc nhân viên xử lý', 'Filter ticket assignee')}
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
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
            {t(`${filtered.length} yêu cầu hỗ trợ`, `${filtered.length} support tickets`)}
          </div>
          {filtered.length ? (
            <div className={OPS.tableWrap}>
              <table className={OPS.table}>
                <thead>
                  <tr>
                    <th>{t('Yêu cầu', 'Request')}</th>
                    <th>{t('Khách hàng', 'Customer')}</th>
                    <th>{t('Trạng thái', 'Status')}</th>
                    <th>{t('Ưu tiên', 'Priority')}</th>
                    <th>{t('Hạn SLA', 'SLA deadline')}</th>
                    <th>{t('Phụ trách', 'Assignee')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((ticket) => (
                    <tr key={ticket.id} className={selected?.id === ticket.id ? 'selected' : ''}>
                      <td>
                        <button
                          className={OPS.rowButton}
                          onClick={() => setParams({ id: ticket.id })}
                        >
                          <strong>{ticket.number}</strong>
                          <span>{ticket.subject}</span>
                        </button>
                      </td>
                      <td>{customerForTicket(ticket)?.name || ticket.customerId}</td>
                      <td>
                        <StatusBadge value={ticket.status} />
                      </td>
                      <td>
                        <StatusBadge value={ticket.priority} />
                      </td>
                      <td>
                        <span
                          className={
                            !['resolved', 'closed'].includes(ticket.status) &&
                            Date.parse(ticket.dueAt) < now
                              ? OPS.overdue
                              : ''
                          }
                        >
                          {dateTime(ticket.dueAt, locale)}
                        </span>
                        <small>
                          {['resolved', 'closed'].includes(ticket.status)
                            ? t('Đã dừng bộ đếm', 'Timer stopped')
                            : Date.parse(ticket.dueAt) < now
                              ? t('Quá hạn xử lý', 'Overdue')
                              : t('Trong thời hạn', 'Within deadline')}
                        </small>
                      </td>
                      <td>
                        {inbox.agents.find((agent) => agent.id === ticket.assigneeId)?.name ||
                          t('Chưa phân công', 'Unassigned')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              message={t('Không tìm thấy yêu cầu hỗ trợ', 'No support tickets found')}
              onClear={clear}
            />
          )}
        </section>
        {selected && (
          <TicketDrawer
            key={selected.id}
            ticket={selected}
            now={now}
            onClose={() => setParams({})}
          />
        )}
      </div>
      {createOpen && (
        <TicketForm
          customerId={params.get('customer')}
          orderId={params.get('order')}
          onClose={closeForm}
          onCreated={(id) => {
            setCreating(false)
            setParams((old) => {
              const next = new URLSearchParams(old)
              next.delete('create')
              if (id) next.set('id', id)
              return next
            })
          }}
        />
      )}
    </div>
  )
}
