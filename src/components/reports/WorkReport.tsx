import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  DollarSign,
  Headphones,
  MessageSquare,
  Package,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Users,
} from 'lucide-react'
import { CHANNELS } from '../../lib/inbox'
import { useI18n } from '../../i18n'
import { dateTime, money } from '../../lib/operationDomain'
import { operationLabel } from '../../lib/operationLabels'
import type { OrderStatus } from '../../modules/operations/types'
import { Metric, isInPeriod } from './ReportMetric'
import type { AdminReportProps } from './ReportMetric'

const orderStatuses: OrderStatus[] = [
  'draft',
  'confirmed',
  'packing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
]
const isSameDay = (value: string, now: Date) => {
  const date = new Date(value)
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  )
}
const pct = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : '0%')
const maxOf = (values: number[]) => Math.max(1, ...values)

export function WorkReport({ inbox, data, overview, now }: AdminReportProps) {
  const { t, locale } = useI18n()
  const count = (value: number) => value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')
  const start = new Date(`${overview.period.start}T00:00:00`).getTime()
  const end = now.getTime()
  const activeConversation = (status: string) => status === 'open' || status === 'pending'
  const activeTicket = (status: string) => ['open', 'in_progress', 'waiting'].includes(status)
  const overdue = (dueAt: string) => {
    const time = Date.parse(dueAt)
    return Number.isFinite(time) && time < end
  }
  const staff = new Map(
    inbox.agents.map((agent) => [
      agent.id,
      {
        id: agent.id,
        name: agent.name,
        conversations: 0,
        unread: 0,
        overdueConversations: 0,
        urgentConversations: 0,
        tickets: 0,
        overdueTickets: 0,
        urgentTickets: 0,
      },
    ]),
  )
  const addStaff = (id: string | null) => {
    const key = id ?? 'unassigned'
    const row = staff.get(key) ?? {
      id: key,
      name: '',
      conversations: 0,
      unread: 0,
      overdueConversations: 0,
      urgentConversations: 0,
      tickets: 0,
      overdueTickets: 0,
      urgentTickets: 0,
    }
    staff.set(key, row)
    return row
  }
  const conversations = inbox.conversations.filter((conversation) =>
    activeConversation(conversation.status),
  )
  const tickets = data.tickets.filter((ticket) => activeTicket(ticket.status))
  for (const conversation of conversations) {
    const row = addStaff(conversation.assigneeId)
    row.conversations += 1
    if (conversation.unread > 0) row.unread += 1
    if (overdue(conversation.dueAt)) row.overdueConversations += 1
    if (conversation.priority === 'urgent') row.urgentConversations += 1
  }
  for (const ticket of tickets) {
    const row = addStaff(ticket.assigneeId)
    row.tickets += 1
    if (overdue(ticket.dueAt)) row.overdueTickets += 1
    if (ticket.priority === 'urgent') row.urgentTickets += 1
  }
  const workload = [...staff.values()]
    .map((row) => ({ ...row, total: row.conversations + row.tickets }))
    .sort((left, right) => right.total - left.total || left.name.localeCompare(right.name))
  const assignedStaff = workload.filter((row) => row.id !== 'unassigned' && row.total > 0)
  const activeWorkCount = conversations.length + tickets.length
  const unassigned = workload.find((row) => row.id === 'unassigned')
  const overdueConversationCount = conversations.filter((conversation) =>
    overdue(conversation.dueAt),
  ).length
  const overdueTicketCount = tickets.filter((ticket) => overdue(ticket.dueAt)).length
  const ordersInProgress = data.orders.filter((order) =>
    ['draft', 'confirmed', 'packing'].includes(order.status),
  )
  const shipmentExceptions = data.shipments.filter((shipment) => shipment.status === 'exception')
  const eventsInPeriod = [...data.auditEvents]
    .filter((event) => isInPeriod(event.createdAt, start, end))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
  const activity = eventsInPeriod.slice(0, 100)
  const activityByActor = new Map<string, number>()
  for (const event of eventsInPeriod)
    activityByActor.set(event.actorId, (activityByActor.get(event.actorId) ?? 0) + 1)
  const teamStats = new Map(
    inbox.teams.map((team) => [
      team.id,
      { id: team.id, name: team.name, open: 0, unread: 0, overdue: 0 },
    ]),
  )
  for (const conversation of conversations) {
    const key = conversation.teamId ?? 'unassigned'
    const row = teamStats.get(key) ?? {
      id: key,
      name: t('Chưa xếp nhóm', 'No team'),
      open: 0,
      unread: 0,
      overdue: 0,
    }
    row.open += 1
    if (conversation.unread > 0) row.unread += 1
    if (overdue(conversation.dueAt)) row.overdue += 1
    teamStats.set(key, row)
  }
  const statusGroups = [
    {
      label: t('Hội thoại', 'Conversations'),
      statuses: ['open', 'pending', 'resolved', 'closed'],
      values: inbox.conversations.map((conversation) => conversation.status),
    },
    {
      label: t('Yêu cầu chăm sóc', 'Care requests'),
      statuses: ['open', 'in_progress', 'waiting', 'resolved', 'closed'],
      values: data.tickets.map((ticket) => ticket.status),
    },
    {
      label: t('Đơn hàng', 'Orders'),
      statuses: orderStatuses,
      values: data.orders.map((order) => order.status),
    },
    {
      label: t('Vận đơn', 'Shipments'),
      statuses: ['ready', 'in_transit', 'delivered', 'exception', 'returned', 'cancelled'],
      values: data.shipments.map((shipment) => shipment.status),
    },
  ]

  return (
    <>
      <section
        className="dashboard-metrics"
        aria-label={t('Tổng quan khối lượng công việc', 'Workload overview')}
      >
        <Metric
          title={t('Hội thoại đang xử lý', 'Active conversations')}
          value={count(conversations.length)}
          detail={t(
            `${conversations.filter((conversation) => conversation.unread > 0).length} có tin chưa đọc`,
            `${conversations.filter((conversation) => conversation.unread > 0).length} with unread messages`,
          )}
          icon={MessageSquare}
          tone="purple"
        />
        <Metric
          title={t('Yêu cầu chăm sóc đang mở', 'Open care requests')}
          value={count(tickets.length)}
          detail={t(`${overdueTicketCount} quá hạn`, `${overdueTicketCount} overdue`)}
          icon={Headphones}
          tone="amber"
        />
        <Metric
          title={t('Đầu việc chưa phân công', 'Unassigned work')}
          value={count((unassigned?.conversations ?? 0) + (unassigned?.tickets ?? 0))}
          detail={t('Hội thoại + yêu cầu chăm sóc đang mở', 'Open conversations + care requests')}
          icon={ShoppingBag}
          tone="blue"
        />
        <Metric
          title={t('Đầu việc quá hạn', 'Overdue work')}
          value={count(overdueConversationCount + overdueTicketCount)}
          detail={t(
            `${overdueConversationCount} hội thoại · ${overdueTicketCount} yêu cầu`,
            `${overdueConversationCount} conversations · ${overdueTicketCount} requests`,
          )}
          icon={Clock3}
          tone="amber"
        />
        <Metric
          title={t('Đơn cần xử lý', 'Orders to process')}
          value={count(ordersInProgress.length)}
          detail={t('Nháp, xác nhận hoặc đóng gói', 'Draft, confirmed or packing')}
          icon={ShoppingBag}
          tone="blue"
        />
        <Metric
          title={t('Sự cố giao hàng', 'Delivery exceptions')}
          value={count(shipmentExceptions.length)}
          detail={t('Trạng thái vận đơn hiện tại', 'Current shipment snapshot')}
          icon={AlertTriangle}
          tone="amber"
        />
        <Metric
          title={t('Nhân viên có đầu việc', 'Staff with active work')}
          value={count(assignedStaff.length)}
          detail={t(
            `${activeWorkCount} hội thoại / yêu cầu đang mở`,
            `${activeWorkCount} active conversations / requests`,
          )}
          icon={Users}
          tone="green"
        />
        <Metric
          title={t('Hoạt động ghi nhận trong kỳ', 'Recorded activity in period')}
          value={count(eventsInPeriod.length)}
          detail={t(
            `${count(activity.length)} dòng mới nhất được hiển thị`,
            `${count(activity.length)} latest entries shown`,
          )}
          icon={Clock3}
          tone="green"
        />
      </section>
      <section className="admin-report-panel admin-report-full">
        <header>
          <h2>{t('Tải công việc theo nhân viên', 'Staff workload')}</h2>
          <p>
            {t(
              'Ảnh chụp hiện tại: hội thoại và yêu cầu chăm sóc đang mở, theo người phụ trách hiện tại.',
              'Current snapshot of open conversations and care requests by current assignee.',
            )}
          </p>
        </header>
        <div className="admin-report-table-wrap">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Nhân viên', 'Teammate')}</th>
                <th>{t('Hội thoại', 'Conversations')}</th>
                <th>{t('Chưa đọc', 'Unread')}</th>
                <th>{t('Hội thoại quá hạn', 'Overdue conversations')}</th>
                <th>{t('Yêu cầu mở', 'Open requests')}</th>
                <th>{t('Yêu cầu quá hạn', 'Overdue requests')}</th>
                <th>{t('Khẩn cấp', 'Urgent')}</th>
                <th>{t('Tổng đầu việc', 'Total workload')}</th>
                <th>{t('Tỷ trọng tải', 'Load share')}</th>
              </tr>
            </thead>
            <tbody>
              {workload.map((agent) => (
                <tr key={agent.id}>
                  <th scope="row">
                    {agent.id === 'unassigned' ? t('Chưa phân công', 'Unassigned') : agent.name}
                  </th>
                  <td>{count(agent.conversations)}</td>
                  <td>{count(agent.unread)}</td>
                  <td>{count(agent.overdueConversations)}</td>
                  <td>{count(agent.tickets)}</td>
                  <td>{count(agent.overdueTickets)}</td>
                  <td>{count(agent.urgentConversations + agent.urgentTickets)}</td>
                  <td>{count(agent.total)}</td>
                  <td>
                    {activeWorkCount
                      ? `${Math.round((agent.total / activeWorkCount) * 100)}%`
                      : '0%'}
                  </td>
                </tr>
              ))}
              {!workload.length && (
                <tr>
                  <td colSpan={9}>{t('Chưa có dữ liệu phân công.', 'No assignment data yet.')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <div className="admin-report-grid">
        <section className="admin-report-panel">
          <header>
            <h2>{t('Tải hội thoại theo nhóm', 'Conversation workload by team')}</h2>
            <p>
              {t(
                'Chỉ tính hội thoại đang mở hoặc chờ xử lý; ticket chưa có trường nhóm.',
                'Open and pending conversations only; care requests do not have a team field.',
              )}
            </p>
          </header>
          <div className="admin-report-table-wrap">
            <table className="admin-report-table">
              <thead>
                <tr>
                  <th>{t('Nhóm', 'Team')}</th>
                  <th>{t('Hội thoại', 'Conversations')}</th>
                  <th>{t('Chưa đọc', 'Unread')}</th>
                  <th>{t('Quá hạn', 'Overdue')}</th>
                </tr>
              </thead>
              <tbody>
                {[...teamStats.values()]
                  .sort((left, right) => right.open - left.open)
                  .map((team) => (
                    <tr key={team.id}>
                      <th scope="row">{team.name}</th>
                      <td>{count(team.open)}</td>
                      <td>{count(team.unread)}</td>
                      <td>{count(team.overdue)}</td>
                    </tr>
                  ))}
                {!teamStats.size && (
                  <tr>
                    <td colSpan={4}>
                      {t(
                        'Chưa có nhóm hoặc hội thoại đang mở.',
                        'No teams or active conversations.',
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
        <section className="admin-report-panel">
          <header>
            <h2>{t('Hoạt động theo nhân viên', 'Activity by staff')}</h2>
            <p>
              {t(
                'Số bản ghi nhật ký nghiệp vụ trong kỳ; không phải số giờ làm hay số phiên đăng nhập.',
                'Operational audit records in period; not hours worked or login sessions.',
              )}
            </p>
          </header>
          <div className="admin-report-table-wrap">
            <table className="admin-report-table">
              <thead>
                <tr>
                  <th>{t('Người thực hiện', 'Actor')}</th>
                  <th>{t('Bản ghi', 'Records')}</th>
                </tr>
              </thead>
              <tbody>
                {[...activityByActor.entries()]
                  .sort((left, right) => right[1] - left[1])
                  .map(([actorId, total]) => (
                    <tr key={actorId}>
                      <th scope="row">
                        {inbox.agents.find((agent) => agent.id === actorId)?.name ?? actorId}
                      </th>
                      <td>{count(total)}</td>
                    </tr>
                  ))}
                {!activityByActor.size && (
                  <tr>
                    <td colSpan={2}>
                      {t(
                        'Chưa có nhật ký nghiệp vụ trong kỳ.',
                        'No operational audit records in period.',
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <section className="admin-report-panel admin-report-full">
        <header>
          <h2>{t('Khối lượng theo phân hệ và trạng thái', 'Work by module and status')}</h2>
          <p>
            {t(
              'Trạng thái hiện tại của toàn bộ dữ liệu, không chỉ các phát sinh trong kỳ.',
              'Current status of all records, not only those created in the period.',
            )}
          </p>
        </header>
        <div className="admin-report-table-wrap admin-table-scroll">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Phân hệ', 'Module')}</th>
                <th>{t('Trạng thái', 'Status')}</th>
                <th>{t('Số lượng', 'Count')}</th>
                <th>{t('Tỷ trọng phân hệ', 'Share of module')}</th>
              </tr>
            </thead>
            <tbody>
              {statusGroups.flatMap((group) =>
                group.statuses.map((status) => {
                  const total = group.values.filter((value) => value === status).length
                  const share = group.values.length
                    ? Math.round((total / group.values.length) * 100)
                    : 0
                  return (
                    <tr key={`${group.label}-${status}`}>
                      <th scope="row">{group.label}</th>
                      <td>{operationLabel(status, locale)}</td>
                      <td>{count(total)}</td>
                      <td>{share}%</td>
                    </tr>
                  )
                }),
              )}
            </tbody>
          </table>
        </div>
      </section>
      <section className="admin-report-panel admin-report-full">
        <header>
          <h2>{t('Nhật ký nghiệp vụ', 'Operational activity')}</h2>
          <p>
            {t(
              `Hiển thị ${count(activity.length)} / ${count(eventsInPeriod.length)} bản ghi mới nhất trong kỳ`,
              `Showing ${count(activity.length)} latest of ${count(eventsInPeriod.length)} records in period`,
            )}
          </p>
        </header>
        <div className="admin-report-table-wrap admin-table-scroll">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Thời gian', 'Time')}</th>
                <th>{t('Đối tượng / hành động', 'Entity / action')}</th>
                <th>{t('Mô tả', 'Description')}</th>
                <th>{t('Người thực hiện', 'Performed by')}</th>
                <th>{t('Mã bản ghi', 'Record ID')}</th>
              </tr>
            </thead>
            <tbody>
              {activity.map((event) => (
                <tr key={event.id}>
                  <td>{dateTime(event.createdAt, locale)}</td>
                  <td>
                    {operationLabel(event.entity, locale)}
                    <small>{event.action}</small>
                  </td>
                  <td>{event.description}</td>
                  <td>
                    {inbox.agents.find((agent) => agent.id === event.actorId)?.name ??
                      event.actorId}
                  </td>
                  <td>{event.entityId}</td>
                </tr>
              ))}
              {!activity.length && (
                <tr>
                  <td colSpan={5}>
                    {t('Chưa có nhật ký trong kỳ.', 'No activity in this period.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <p className="admin-readonly-note">
        <ShieldCheck size={14} />
        {t(
          'Tải nhân viên chỉ gồm hội thoại và yêu cầu chăm sóc đang mở theo người được giao hiện tại. Nhật ký là audit nghiệp vụ được lưu trong hệ thống; không đại diện giờ công, KPI doanh số, đăng nhập hoặc toàn bộ hoạt động nhân sự.',
          'Staff workload only counts currently assigned open conversations and care requests. The audit log is the operational history stored in this system; it is not work hours, sales KPIs, sign-ins or a complete HR activity record.',
        )}
      </p>
    </>
  )
}
