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
import { Metric, formatDuration, isInPeriod } from './ReportMetric'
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

export function CustomerCareReport({ inbox, data, overview, now }: AdminReportProps) {
  const { t, locale } = useI18n()
  const count = (value: number) => value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')
  const start = new Date(`${overview.period.start}T00:00:00`).getTime()
  const end = now.getTime()
  const nowTime = now.getTime()
  const customers = new Map(inbox.customers.map((customer) => [customer.id, customer.name]))
  const agents = new Map(inbox.agents.map((agent) => [agent.id, agent.name]))
  const teams = new Map(inbox.teams.map((team) => [team.id, team.name]))
  const ticketStatuses = ['open', 'in_progress', 'waiting', 'resolved', 'closed'] as const
  const ticketCategories = ['delivery', 'return', 'payment', 'product', 'other'] as const
  const activeConversation = (status: string) => status === 'open' || status === 'pending'
  const activeTicket = (status: string) => ['open', 'in_progress', 'waiting'].includes(status)
  const overdue = (dueAt: string) => {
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
  const outgoingCount = periodMessages.filter((message) => message.type === 'outgoing').length
  const noteCount = periodMessages.filter((message) => message.type === 'note').length
  const activeConversations = conversations.filter((conversation) =>
    activeConversation(conversation.status),
  )
  const openTickets = tickets.filter((ticket) => activeTicket(ticket.status))
  const overdueConversations = activeConversations.filter((conversation) =>
    overdue(conversation.dueAt),
  )
  const overdueTickets = openTickets.filter((ticket) => overdue(ticket.dueAt))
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
      (message) => message.type === 'outgoing' && Date.parse(message.sentAt) > incomingTime,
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
  const channelStats = new Map<
    string,
    {
      conversations: number
      open: number
      unread: number
      overdue: number
      incoming: number
      outgoing: number
      notes: number
    }
  >()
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
    else if (message.type === 'outgoing') stats.outgoing += 1
    else stats.notes += 1
    channelStats.set(conversation.channel, stats)
    const times = periodMessagesByConversation.get(conversation.id) ?? [0, 0, 0]
    times[message.type === 'incoming' ? 0 : message.type === 'outgoing' ? 1 : 2] += 1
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
    if (activeConversation(conversation.status)) {
      stats.open += 1
      if (conversation.unread > 0) stats.unread += 1
      if (overdue(conversation.dueAt)) stats.overdue += 1
    }
    channelStats.set(conversation.channel, stats)
  }
  const categories = ticketCategories.map((category) => {
    const matching = tickets.filter((ticket) => ticket.category === category)
    return {
      category,
      total: matching.length,
      open: matching.filter((ticket) => activeTicket(ticket.status)).length,
      urgent: matching.filter((ticket) => ticket.priority === 'urgent').length,
      overdue: matching.filter((ticket) => activeTicket(ticket.status) && overdue(ticket.dueAt))
        .length,
    }
  })
  const recentMessages = [...messageActivity]
    .sort((left, right) => right.message.sentAt.localeCompare(left.message.sentAt))
    .slice(0, 100)

  return (
    <>
      <section
        className="dashboard-metrics"
        aria-label={t('Chỉ số tin nhắn và chăm sóc', 'Messaging and care metrics')}
      >
        <Metric
          title={t('Hội thoại đang xử lý', 'Active conversations')}
          value={count(activeConversations.length)}
          detail={t(
            `${overview.workload.unreadConversations} hội thoại có tin chưa đọc`,
            `${overview.workload.unreadConversations} conversations with unread messages`,
          )}
          icon={MessageSquare}
          tone="purple"
        />
        <Metric
          title={t('Hội thoại quá hạn', 'Overdue conversations')}
          value={count(overdueConversations.length)}
          detail={t('Theo hạn phản hồi hiện tại', 'Against current response deadlines')}
          icon={Clock3}
          tone="amber"
        />
        <Metric
          title={t('Tin nhắn đến trong kỳ', 'Incoming messages')}
          value={count(incomingCount)}
          detail={t(
            `${overview.channels.length} kênh có tin khách gửi`,
            `${overview.channels.length} channels with customer messages`,
          )}
          icon={MessageSquare}
          tone="blue"
        />
        <Metric
          title={t('Phản hồi gửi trong kỳ', 'Replies sent')}
          value={count(outgoingCount)}
          detail={t(
            `${noteCount} ghi chú nội bộ, không gửi khách`,
            `${noteCount} internal notes, not sent to customers`,
          )}
          icon={Headphones}
          tone="green"
        />
        <Metric
          title={t('Phản hồi đầu tiên trung bình', 'Average first response')}
          value={averageFirstResponse === null ? '—' : formatDuration(averageFirstResponse, t)}
          detail={
            medianFirstResponse === null
              ? t('Chưa đủ dữ liệu phản hồi', 'Not enough response data')
              : t(
                  `${responseTimes.length} hội thoại · trung vị ${formatDuration(medianFirstResponse, t)}`,
                  `${responseTimes.length} conversations · median ${formatDuration(medianFirstResponse, t)}`,
                )
          }
          icon={Clock3}
          tone="purple"
        />
        <Metric
          title={t('Yêu cầu chăm sóc đang mở', 'Open care requests')}
          value={count(openTickets.length)}
          detail={t(`${overdueTickets.length} quá hạn`, `${overdueTickets.length} overdue`)}
          icon={Headphones}
          tone="amber"
        />
        <Metric
          title={t('Yêu cầu mới trong kỳ', 'Requests created')}
          value={count(createdTicketsInPeriod.length)}
          detail={t(
            `${resolvedTicketsInPeriod.length} yêu cầu được giải quyết trong kỳ`,
            `${resolvedTicketsInPeriod.length} resolved in period`,
          )}
          icon={Users}
          tone="blue"
        />
        <Metric
          title={t('Chưa ghi nhận phản hồi đầu tiên', 'No first response recorded')}
          value={count(noFirstResponse)}
          detail={t(
            'Hội thoại có tin khách gửi trong kỳ',
            'Conversations with an incoming message in period',
          )}
          icon={AlertTriangle}
          tone="amber"
        />
      </section>

      <section className="admin-report-panel admin-report-full">
        <header>
          <h2>{t('Hiệu quả theo kênh', 'Channel performance')}</h2>
          <p>
            {t(
              'Tin nhắn theo kỳ; hội thoại mở, chưa đọc và quá hạn theo trạng thái hiện tại.',
              'Messages in period; open, unread and overdue conversations reflect current status.',
            )}
          </p>
        </header>
        <div className="admin-report-table-wrap admin-table-scroll">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Kênh', 'Channel')}</th>
                <th>{t('Hội thoại', 'Conversations')}</th>
                <th>{t('Đang mở', 'Open')}</th>
                <th>{t('Chưa đọc', 'Unread')}</th>
                <th>{t('Quá hạn', 'Overdue')}</th>
                <th>{t('Tin đến', 'Incoming')}</th>
                <th>{t('Phản hồi', 'Replies')}</th>
                <th>{t('Ghi chú', 'Notes')}</th>
              </tr>
            </thead>
            <tbody>
              {[...channelStats.entries()]
                .sort((left, right) => right[1].incoming - left[1].incoming)
                .map(([channel, stats]) => (
                  <tr key={channel}>
                    <th scope="row">
                      {t(CHANNELS.find((item) => item.id === channel)?.label ?? channel, channel)}
                    </th>
                    <td>{count(stats.conversations)}</td>
                    <td>{count(stats.open)}</td>
                    <td>{count(stats.unread)}</td>
                    <td>{count(stats.overdue)}</td>
                    <td>{count(stats.incoming)}</td>
                    <td>{count(stats.outgoing)}</td>
                    <td>{count(stats.notes)}</td>
                  </tr>
                ))}
              {!channelStats.size && (
                <tr>
                  <td colSpan={8}>
                    {t('Chưa có hội thoại hoặc tin nhắn.', 'No conversations or messages yet.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="admin-report-grid">
        <section className="admin-report-panel">
          <header>
            <h2>{t('Yêu cầu theo trạng thái', 'Requests by status')}</h2>
            <p>
              {t(
                'Tồn đọng hiện tại; đã giải quyết trong kỳ được thống kê riêng.',
                'Current backlog; period resolutions are reported separately.',
              )}
            </p>
          </header>
          <div className="admin-report-table-wrap">
            <table className="admin-report-table">
              <thead>
                <tr>
                  <th>{t('Trạng thái', 'Status')}</th>
                  <th>{t('Số yêu cầu', 'Requests')}</th>
                  <th>{t('Tỷ trọng', 'Share')}</th>
                </tr>
              </thead>
              <tbody>
                {ticketStatuses.map((status) => {
                  const total = tickets.filter((ticket) => ticket.status === status).length
                  const share = tickets.length ? Math.round((total / tickets.length) * 100) : 0
                  return (
                    <tr key={status}>
                      <th scope="row">{operationLabel(status, locale)}</th>
                      <td>{count(total)}</td>
                      <td>{share}%</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="admin-report-panel">
          <header>
            <h2>{t('Yêu cầu theo nhóm vấn đề', 'Requests by category')}</h2>
            <p>
              {t(
                'Tổng yêu cầu, còn mở, khẩn cấp và quá hạn theo nhóm',
                'Total, open, urgent and overdue by category',
              )}
            </p>
          </header>
          <div className="admin-report-table-wrap">
            <table className="admin-report-table">
              <thead>
                <tr>
                  <th>{t('Nhóm', 'Category')}</th>
                  <th>{t('Tổng', 'Total')}</th>
                  <th>{t('Đang mở', 'Open')}</th>
                  <th>{t('Khẩn cấp', 'Urgent')}</th>
                  <th>{t('Quá hạn', 'Overdue')}</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((item) => (
                  <tr key={item.category}>
                    <th scope="row">{operationLabel(item.category, locale)}</th>
                    <td>{count(item.total)}</td>
                    <td>{count(item.open)}</td>
                    <td>{count(item.urgent)}</td>
                    <td>{count(item.overdue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="admin-report-panel admin-report-full">
        <header>
          <h2>{t('Theo dõi hội thoại', 'Conversation monitoring')}</h2>
          <p>
            {t(
              'Tin nhắn đếm trong kỳ báo cáo; trạng thái phân công và hạn xử lý là hiện tại.',
              'Messages count within the selected period; assignment and due status are current.',
            )}
          </p>
        </header>
        <div className="admin-report-table-wrap admin-table-scroll">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Khách hàng', 'Customer')}</th>
                <th>{t('Chủ đề', 'Subject')}</th>
                <th>{t('Kênh', 'Channel')}</th>
                <th>{t('Trạng thái / ưu tiên', 'Status / priority')}</th>
                <th>{t('Phụ trách / nhóm', 'Assignee / team')}</th>
                <th>{t('Chưa đọc', 'Unread')}</th>
                <th>{t('Tin đến / phản hồi / ghi chú', 'Incoming / replies / notes')}</th>
                <th>{t('Tin cuối', 'Last activity')}</th>
                <th>{t('Hạn xử lý', 'Due')}</th>
              </tr>
            </thead>
            <tbody>
              {conversations.map((conversation) => {
                const messageCounts = periodMessagesByConversation.get(conversation.id) ?? [0, 0, 0]
                return (
                  <tr key={conversation.id}>
                    <td>{customers.get(conversation.customerId) ?? conversation.customerId}</td>
                    <th scope="row">{conversation.subject}</th>
                    <td>
                      {t(
                        CHANNELS.find((item) => item.id === conversation.channel)?.label ??
                          conversation.channel,
                        conversation.channel,
                      )}
                    </td>
                    <td>
                      {operationLabel(conversation.status, locale)} ·{' '}
                      {operationLabel(conversation.priority, locale)}
                    </td>
                    <td>
                      {agents.get(conversation.assigneeId ?? '') ??
                        t('Chưa phân công', 'Unassigned')}
                      <small>
                        {teams.get(conversation.teamId ?? '') ?? t('Chưa có nhóm', 'No team')}
                      </small>
                    </td>
                    <td>{count(conversation.unread)}</td>
                    <td>{messageCounts.map(count).join(' / ')}</td>
                    <td>{dateTime(conversation.lastMessageAt, locale)}</td>
                    <td
                      className={
                        activeConversation(conversation.status) && overdue(conversation.dueAt)
                          ? 'admin-overdue-cell'
                          : ''
                      }
                    >
                      {dateTime(conversation.dueAt, locale)}
                      {activeConversation(conversation.status) && overdue(conversation.dueAt) && (
                        <small>{t('Quá hạn', 'Overdue')}</small>
                      )}
                    </td>
                  </tr>
                )
              })}
              {!conversations.length && (
                <tr>
                  <td colSpan={9}>{t('Chưa có hội thoại.', 'No conversations yet.')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="admin-report-panel admin-report-full">
        <header>
          <h2>{t('Chi tiết yêu cầu chăm sóc', 'Care request details')}</h2>
          <p>
            {t(
              'Hiển thị liên kết, người phụ trách, thời hạn, trao đổi và kết quả xử lý.',
              'Includes linked records, ownership, deadlines, comments and resolution details.',
            )}
          </p>
        </header>
        <div className="admin-report-table-wrap admin-table-scroll">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Mã / yêu cầu', 'ID / request')}</th>
                <th>{t('Khách hàng', 'Customer')}</th>
                <th>{t('Nhóm / ưu tiên', 'Category / priority')}</th>
                <th>{t('Trạng thái', 'Status')}</th>
                <th>{t('Phụ trách', 'Assignee')}</th>
                <th>{t('Liên kết đơn / hội thoại', 'Linked order / conversation')}</th>
                <th>{t('Tạo / cập nhật', 'Created / updated')}</th>
                <th>{t('Hạn / trao đổi', 'Due / comments')}</th>
                <th>{t('Mô tả / kết quả', 'Description / resolution')}</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((ticket) => (
                <tr key={ticket.id}>
                  <th scope="row">
                    {ticket.number}
                    <small>{ticket.subject}</small>
                  </th>
                  <td>{customers.get(ticket.customerId) ?? ticket.customerId}</td>
                  <td>
                    {operationLabel(ticket.category, locale)} ·{' '}
                    {operationLabel(ticket.priority, locale)}
                  </td>
                  <td>{operationLabel(ticket.status, locale)}</td>
                  <td>
                    {agents.get(ticket.assigneeId ?? '') ?? t('Chưa phân công', 'Unassigned')}
                  </td>
                  <td>
                    {ticket.orderId ?? '—'}
                    <small>{ticket.conversationId ?? '—'}</small>
                  </td>
                  <td>
                    {dateTime(ticket.createdAt, locale)}
                    <small>{dateTime(ticket.updatedAt, locale)}</small>
                  </td>
                  <td
                    className={
                      activeTicket(ticket.status) && overdue(ticket.dueAt)
                        ? 'admin-overdue-cell'
                        : ''
                    }
                  >
                    {dateTime(ticket.dueAt, locale)}
                    <small>
                      {count(ticket.comments.length)} {t('trao đổi', 'comments')}
                    </small>
                  </td>
                  <td className="admin-report-description">
                    {ticket.description || '—'}
                    {ticket.resolution && <small>{ticket.resolution}</small>}
                  </td>
                </tr>
              ))}
              {!tickets.length && (
                <tr>
                  <td colSpan={9}>{t('Chưa có yêu cầu chăm sóc.', 'No care requests yet.')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="admin-report-panel admin-report-full">
        <header>
          <h2>{t('Nhật ký tin nhắn trong kỳ', 'Message activity in period')}</h2>
          <p>
            {t(
              `Hiển thị ${recentMessages.length} / ${messageActivity.length} hoạt động mới nhất; không hiển thị nội dung hội thoại.`,
              `Showing the latest ${recentMessages.length} of ${messageActivity.length} events; message content is omitted.`,
            )}
          </p>
        </header>
        <div className="admin-report-table-wrap admin-table-scroll">
          <table className="admin-report-table">
            <thead>
              <tr>
                <th>{t('Thời gian', 'Time')}</th>
                <th>{t('Loại', 'Type')}</th>
                <th>{t('Khách hàng', 'Customer')}</th>
                <th>{t('Hội thoại', 'Conversation')}</th>
                <th>{t('Kênh', 'Channel')}</th>
                <th>{t('Trạng thái gửi', 'Delivery')}</th>
              </tr>
            </thead>
            <tbody>
              {recentMessages.map(({ conversation, message }) => (
                <tr key={`${conversation.id}-${message.id}`}>
                  <td>{dateTime(message.sentAt, locale)}</td>
                  <td>
                    {message.type === 'incoming'
                      ? t('Khách gửi', 'Customer message')
                      : message.type === 'outgoing'
                        ? t('Nhân viên trả lời', 'Agent reply')
                        : t('Ghi chú nội bộ', 'Internal note')}
                  </td>
                  <td>{customers.get(conversation.customerId) ?? conversation.customerId}</td>
                  <th scope="row">{conversation.subject}</th>
                  <td>
                    {t(
                      CHANNELS.find((item) => item.id === conversation.channel)?.label ??
                        conversation.channel,
                      conversation.channel,
                    )}
                  </td>
                  <td>
                    {message.type === 'note' ? '—' : operationLabel(message.delivery, locale)}
                  </td>
                </tr>
              ))}
              {!recentMessages.length && (
                <tr>
                  <td colSpan={6}>
                    {t(
                      'Chưa có hoạt động tin nhắn trong kỳ.',
                      'No message activity in this period.',
                    )}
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
          'Số tin nhắn và thời gian phản hồi tính theo lịch sử tin hiện có. Phản hồi đầu tiên là tin outbound đầu tiên sau tin inbound đầu tiên trong kỳ; ghi chú nội bộ không được tính là phản hồi. Trạng thái và hạn ticket là ảnh chụp hiện tại.',
          'Message counts and response times use the available message history. First response is the first outbound message after the first inbound message in the period; internal notes are excluded. Ticket status and due dates are current snapshots.',
        )}
      </p>
    </>
  )
}
