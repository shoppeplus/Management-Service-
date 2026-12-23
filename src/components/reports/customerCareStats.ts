import type { Conversation, InboxData } from '../../types/inbox'
import type { OperationsData, Ticket } from '../../types/operations'
import type { DashboardData } from '../../lib/dashboardMetrics'
import { isConfirmedOutgoingMessage, isInPeriod } from './reportUtils'

export const TICKET_STATUSES = ['open', 'in_progress', 'waiting', 'resolved', 'closed'] as const
export const TICKET_CATEGORIES = ['delivery', 'return', 'payment', 'product', 'other'] as const

export const isActiveConversation = (status: string) => status === 'open' || status === 'pending'
export const isActiveTicket = (status: string) =>
  ['open', 'in_progress', 'waiting'].includes(status)

export type ChannelStat = {
  conversations: number
  open: number
  unread: number
  overdue: number
  incoming: number
  outgoing: number
  notes: number
}

export type CategoryStat = {
  category: (typeof TICKET_CATEGORIES)[number]
  total: number
  open: number
  urgent: number
  overdue: number
}

export type MessageActivityEntry = {
  conversation: Conversation
  message: Conversation['messages'][number]
}

export type CustomerCareStats = {
  customers: Map<string, string>
  agents: Map<string, string>
  teams: Map<string, string>
  conversations: Conversation[]
  tickets: Ticket[]
  messageActivity: MessageActivityEntry[]
  recentMessages: MessageActivityEntry[]
  incomingCount: number
  outgoingCount: number
  noteCount: number
  activeConversations: Conversation[]
  openTickets: Ticket[]
  overdueConversations: Conversation[]
  overdueTickets: Ticket[]
  createdTicketsInPeriod: Ticket[]
  resolvedTicketsInPeriod: Ticket[]
  responseTimes: number[]
  averageFirstResponse: number | null
  medianFirstResponse: number | null
  noFirstResponse: number
  channelStats: Map<string, ChannelStat>
  periodMessagesByConversation: Map<string, number[]>
  categories: CategoryStat[]
  isOverdue: (dueAt: string) => boolean
}

export function buildCustomerCareStats(
  inbox: InboxData,
  data: OperationsData,
  overview: DashboardData,
  now: Date,
): CustomerCareStats {
  const start = new Date(`${overview.period.start}T00:00:00`).getTime()
  const end = now.getTime()
  const nowTime = now.getTime()
  const customers = new Map(inbox.customers.map((customer) => [customer.id, customer.name]))
  const agents = new Map(inbox.agents.map((agent) => [agent.id, agent.name]))
  const teams = new Map(inbox.teams.map((team) => [team.id, team.name]))
  const isOverdue = (dueAt: string) => {
    const time = Date.parse(dueAt)
    return Number.isFinite(time) && time < nowTime
  }
  const conversations = [...inbox.conversations].sort((left, right) =>
    right.lastMessageAt.localeCompare(left.lastMessageAt),
  )
  const tickets = [...data.tickets].sort((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  )
  const messageActivity = inbox.conversations.flatMap((conversation) =>
    conversation.messages
      .filter((message) => isInPeriod(message.sentAt, start, end))
      .map((message) => ({ conversation, message })),
  )
  const periodMessages = messageActivity.map((item) => item.message)
  const incomingCount = periodMessages.filter((message) => message.type === 'incoming').length
  const outgoingCount = periodMessages.filter(isConfirmedOutgoingMessage).length
  const noteCount = periodMessages.filter((message) => message.type === 'note').length
  const activeConversations = conversations.filter((conversation) =>
    isActiveConversation(conversation.status),
  )
  const openTickets = tickets.filter((ticket) => isActiveTicket(ticket.status))
  const overdueConversations = activeConversations.filter((conversation) =>
    isOverdue(conversation.dueAt),
  )
  const overdueTickets = openTickets.filter((ticket) => isOverdue(ticket.dueAt))
  const createdTicketsInPeriod = tickets.filter((ticket) =>
    isInPeriod(ticket.createdAt, start, end),
  )
  const resolvedTicketsInPeriod = tickets.filter(
    (ticket) => ticket.resolvedAt && isInPeriod(ticket.resolvedAt, start, end),
  )
  const firstResponseRecords = conversations.flatMap((conversation) => {
    const messages = conversation.messages
      .filter((message) => Date.parse(message.sentAt) <= end)
      .sort((left, right) => Date.parse(left.sentAt) - Date.parse(right.sentAt))
    const firstIncoming = messages.find(
      (message) => message.type === 'incoming' && isInPeriod(message.sentAt, start, end),
    )
    if (!firstIncoming) return []
    const incomingTime = Date.parse(firstIncoming.sentAt)
    const response = messages.find(
      (message) => isConfirmedOutgoingMessage(message) && Date.parse(message.sentAt) > incomingTime,
    )
    return [
      {
        conversation,
        responseMinutes: response
          ? Math.max(0, (Date.parse(response.sentAt) - incomingTime) / 60000)
          : null,
      },
    ]
  })
  const responseTimes = firstResponseRecords
    .map((record) => record.responseMinutes)
    .filter((value): value is number => value !== null)
  const averageFirstResponse = responseTimes.length
    ? responseTimes.reduce((total, value) => total + value, 0) / responseTimes.length
    : null
  const sortedResponseTimes = [...responseTimes].sort((left, right) => left - right)
  const medianFirstResponse = sortedResponseTimes.length
    ? sortedResponseTimes[Math.floor(sortedResponseTimes.length / 2)]
    : null
  const noFirstResponse = firstResponseRecords.filter(
    (record) => record.responseMinutes === null,
  ).length
  const channelStats = new Map<string, ChannelStat>()
  const periodMessagesByConversation = new Map<string, number[]>()
  for (const { conversation, message } of messageActivity) {
    const stats = channelStats.get(conversation.channel) ?? {
      conversations: 0,
      open: 0,
      unread: 0,
      overdue: 0,
      incoming: 0,
      outgoing: 0,
      notes: 0,
    }
    if (message.type === 'incoming') stats.incoming += 1
    else if (isConfirmedOutgoingMessage(message)) stats.outgoing += 1
    else if (message.type === 'note') stats.notes += 1
    channelStats.set(conversation.channel, stats)
    const times = periodMessagesByConversation.get(conversation.id) ?? [0, 0, 0]
    if (message.type === 'incoming') times[0] += 1
    else if (isConfirmedOutgoingMessage(message)) times[1] += 1
    else if (message.type === 'note') times[2] += 1
    periodMessagesByConversation.set(conversation.id, times)
  }
  for (const conversation of conversations) {
    const stats = channelStats.get(conversation.channel) ?? {
      conversations: 0,
      open: 0,
      unread: 0,
      overdue: 0,
      incoming: 0,
      outgoing: 0,
      notes: 0,
    }
    stats.conversations += 1
    if (isActiveConversation(conversation.status)) {
      stats.open += 1
      if (conversation.unread > 0) stats.unread += 1
      if (isOverdue(conversation.dueAt)) stats.overdue += 1
    }
    channelStats.set(conversation.channel, stats)
  }
  const categories = TICKET_CATEGORIES.map((category) => {
    const matching = tickets.filter((ticket) => ticket.category === category)
    return {
      category,
      total: matching.length,
      open: matching.filter((ticket) => isActiveTicket(ticket.status)).length,
      urgent: matching.filter((ticket) => ticket.priority === 'urgent').length,
      overdue: matching.filter((ticket) => isActiveTicket(ticket.status) && isOverdue(ticket.dueAt))
        .length,
    }
  })
  const recentMessages = [...messageActivity]
    .sort((left, right) => right.message.sentAt.localeCompare(left.message.sentAt))
    .slice(0, 100)

  return {
    customers,
    agents,
    teams,
    conversations,
    tickets,
    messageActivity,
    recentMessages,
    incomingCount,
    outgoingCount,
    noteCount,
    activeConversations,
    openTickets,
    overdueConversations,
    overdueTickets,
    createdTicketsInPeriod,
    resolvedTicketsInPeriod,
    responseTimes,
    averageFirstResponse,
    medianFirstResponse,
    noFirstResponse,
    channelStats,
    periodMessagesByConversation,
    categories,
    isOverdue,
  }
}
