import { CHANNELS } from '../../lib/inbox'
import { useI18n } from '../../i18n'
import { dateTime } from '../../lib/operationDomain'
import { operationLabel } from '../../lib/operationLabels'
import { isActiveConversation, isActiveTicket } from './customerCareStats'
import type { CustomerCareStats } from './customerCareStats'
import { ADM } from '../adminReportClasses'

export function CustomerCareTables({
  stats,
  count,
}: {
  stats: CustomerCareStats
  count: (value: number) => string
}) {
  const { t, locale } = useI18n()
  const {
    customers,
    agents,
    teams,
    conversations,
    tickets,
    messageActivity,
    recentMessages,
    periodMessagesByConversation,
    isOverdue,
  } = stats

  return (
    <>
      <section className={`${ADM.reportPanel} ${ADM.reportFull}`}>
        <header>
          <h2>{t('Theo dõi hội thoại', 'Conversation monitoring')}</h2>
          <p>
            {t(
              'Tin nhắn đếm trong kỳ báo cáo; trạng thái phân công và hạn xử lý là hiện tại.',
              'Messages count within the selected period; assignment and due status are current.',
            )}
          </p>
        </header>
        <div className={`${ADM.tableWrap} ${ADM.tableScroll}`}>
          <table className={ADM.reportTable}>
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
                        isActiveConversation(conversation.status) && isOverdue(conversation.dueAt)
                          ? ADM.overdueCell
                          : ''
                      }
                    >
                      {dateTime(conversation.dueAt, locale)}
                      {isActiveConversation(conversation.status) &&
                        isOverdue(conversation.dueAt) && <small>{t('Quá hạn', 'Overdue')}</small>}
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

      <section className={`${ADM.reportPanel} ${ADM.reportFull}`}>
        <header>
          <h2>{t('Chi tiết yêu cầu chăm sóc', 'Care request details')}</h2>
          <p>
            {t(
              'Hiển thị liên kết, người phụ trách, thời hạn, trao đổi và kết quả xử lý.',
              'Includes linked records, ownership, deadlines, comments and resolution details.',
            )}
          </p>
        </header>
        <div className={`${ADM.tableWrap} ${ADM.tableScroll}`}>
          <table className={ADM.reportTable}>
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
                      isActiveTicket(ticket.status) && isOverdue(ticket.dueAt)
                        ? ADM.overdueCell
                        : ''
                    }
                  >
                    {dateTime(ticket.dueAt, locale)}
                    <small>
                      {count(ticket.comments.length)} {t('trao đổi', 'comments')}
                    </small>
                  </td>
                  <td className={ADM.description}>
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

      <section className={`${ADM.reportPanel} ${ADM.reportFull}`}>
        <header>
          <h2>{t('Nhật ký tin nhắn trong kỳ', 'Message activity in period')}</h2>
          <p>
            {t(
              `Hiển thị ${recentMessages.length} / ${messageActivity.length} hoạt động mới nhất; không hiển thị nội dung hội thoại.`,
              `Showing the latest ${recentMessages.length} of ${messageActivity.length} events; message content is omitted.`,
            )}
          </p>
        </header>
        <div className={`${ADM.tableWrap} ${ADM.tableScroll}`}>
          <table className={ADM.reportTable}>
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
                    {message.type === 'note'
                      ? '—'
                      : operationLabel(
                          message.deliveryStatus === 'pending'
                            ? 'send_pending'
                            : message.deliveryStatus === 'failed'
                              ? 'send_failed'
                              : message.delivery,
                          locale,
                        )}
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
    </>
  )
}
