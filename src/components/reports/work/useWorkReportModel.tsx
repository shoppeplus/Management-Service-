import { useI18n } from '../../../i18n'
import { isInPeriod } from '../reportUtils'
import type { AdminReportProps } from '../reportUtils'
import { orderStatuses } from './orderStatuses'

export function useWorkReportModel({ inbox, data, overview, now }: AdminReportProps) {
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
  return {
    inbox,
    data,
    overview,
    t,
    locale,
    count,
    overdue,
    staff,
    conversations,
    tickets,
    workload,
    assignedStaff,
    activeWorkCount,
    unassigned,
    overdueConversationCount,
    overdueTicketCount,
    ordersInProgress,
    shipmentExceptions,
    eventsInPeriod,
    activity,
    activityByActor,
    teamStats,
    statusGroups,
  }
}
export type WorkReportViewState = ReturnType<typeof useWorkReportModel>
