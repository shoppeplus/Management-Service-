import { AlertTriangle, Clock3, Headphones, MessageSquare, ShieldCheck, Users } from 'lucide-react'
import { CHANNELS } from '../../lib/inbox'
import { useI18n } from '../../i18n'
import { operationLabel } from '../../lib/operationLabels'
import { Metric } from './ReportMetric'
import { formatDuration } from './reportUtils'
import type { AdminReportProps } from './reportUtils'
import { buildCustomerCareStats, TICKET_STATUSES } from './customerCareStats'
import { CustomerCareTables } from './CustomerCareTables'
import { ADM } from '../adminReportClasses'
import { DASH } from '../dashboardShellClasses'

export function CustomerCareReport({ inbox, data, overview, now }: AdminReportProps) {
  const { t, locale } = useI18n()
  const count = (value: number) => value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')
  const stats = buildCustomerCareStats(inbox, data, overview, now)
  const {
    tickets,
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
    categories,
  } = stats

  return (
    <>
      <section
        className={DASH.metrics}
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

      <section className={`${ADM.reportPanel} ${ADM.reportFull}`}>
        <header>
          <h2>{t('Hiệu quả theo kênh', 'Channel performance')}</h2>
          <p>
            {t(
              'Tin nhắn theo kỳ; hội thoại mở, chưa đọc và quá hạn theo trạng thái hiện tại.',
              'Messages in period; open, unread and overdue conversations reflect current status.',
            )}
          </p>
        </header>
        <div className={`${ADM.tableWrap} ${ADM.tableScroll}`}>
          <table className={ADM.reportTable}>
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
                .map(([channel, item]) => (
                  <tr key={channel}>
                    <th scope="row">
                      {t(CHANNELS.find((entry) => entry.id === channel)?.label ?? channel, channel)}
                    </th>
                    <td>{count(item.conversations)}</td>
                    <td>{count(item.open)}</td>
                    <td>{count(item.unread)}</td>
                    <td>{count(item.overdue)}</td>
                    <td>{count(item.incoming)}</td>
                    <td>{count(item.outgoing)}</td>
                    <td>{count(item.notes)}</td>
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

      <div className={ADM.reportGrid}>
        <section className={ADM.reportPanel}>
          <header>
            <h2>{t('Yêu cầu theo trạng thái', 'Requests by status')}</h2>
            <p>
              {t(
                'Tồn đọng hiện tại; đã giải quyết trong kỳ được thống kê riêng.',
                'Current backlog; period resolutions are reported separately.',
              )}
            </p>
          </header>
          <div className={ADM.tableWrap}>
            <table className={ADM.reportTable}>
              <thead>
                <tr>
                  <th>{t('Trạng thái', 'Status')}</th>
                  <th>{t('Số yêu cầu', 'Requests')}</th>
                  <th>{t('Tỷ trọng', 'Share')}</th>
                </tr>
              </thead>
              <tbody>
                {TICKET_STATUSES.map((status) => {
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
        <section className={ADM.reportPanel}>
          <header>
            <h2>{t('Yêu cầu theo nhóm vấn đề', 'Requests by category')}</h2>
            <p>
              {t(
                'Tổng yêu cầu, còn mở, khẩn cấp và quá hạn theo nhóm',
                'Total, open, urgent and overdue by category',
              )}
            </p>
          </header>
          <div className={ADM.tableWrap}>
            <table className={ADM.reportTable}>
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

      <CustomerCareTables stats={stats} count={count} />

      <p className={ADM.readonlyNote}>
        <ShieldCheck size={14} />
        {t(
          'Số tin nhắn và thời gian phản hồi tính theo lịch sử tin hiện có. Phản hồi đầu tiên là tin outbound đầu tiên sau tin inbound đầu tiên trong kỳ; ghi chú nội bộ không được tính là phản hồi. Trạng thái và hạn ticket là ảnh chụp hiện tại.',
          'Message counts and response times use the available message history. First response is the first outbound message after the first inbound message in the period; internal notes are excluded. Ticket status and due dates are current snapshots.',
        )}
      </p>
    </>
  )
}
