import { ShieldCheck } from 'lucide-react'
import { dateTime } from '../../../lib/operationDomain'
import { operationLabel } from '../../../lib/operationLabels'
import type { WorkReportViewState } from './useWorkReportModel'
import { renderDashboardMetrics } from './renderDashboardMetrics'
import { renderAdminReportGrid } from './renderAdminReportGrid'
import { ADM } from '../../adminReportClasses'

export function renderAdminReportPanel(model: WorkReportViewState) {
  const {
    inbox,
    t,
    locale,
    count,
    workload,
    activeWorkCount,
    eventsInPeriod,
    activity,
    statusGroups,
  } = model
  return (
    <>
      {renderDashboardMetrics(model)}
      <section className={`${ADM.reportPanel} ${ADM.reportFull}`}>
        <header>
          <h2>{t('Tải công việc theo nhân viên', 'Staff workload')}</h2>
          <p>
            {t(
              'Ảnh chụp hiện tại: hội thoại và yêu cầu chăm sóc đang mở, theo người phụ trách hiện tại.',
              'Current snapshot of open conversations and care requests by current assignee.',
            )}
          </p>
        </header>
        <div className={ADM.tableWrap}>
          <table className={ADM.reportTable}>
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
      {renderAdminReportGrid(model)}
      <section className={`${ADM.reportPanel} ${ADM.reportFull}`}>
        <header>
          <h2>{t('Khối lượng theo phân hệ và trạng thái', 'Work by module and status')}</h2>
          <p>
            {t(
              'Trạng thái hiện tại của toàn bộ dữ liệu, không chỉ các phát sinh trong kỳ.',
              'Current status of all records, not only those created in the period.',
            )}
          </p>
        </header>
        <div className={`${ADM.tableWrap} ${ADM.tableScroll}`}>
          <table className={ADM.reportTable}>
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
      <section className={`${ADM.reportPanel} ${ADM.reportFull}`}>
        <header>
          <h2>{t('Nhật ký nghiệp vụ', 'Operational activity')}</h2>
          <p>
            {t(
              `Hiển thị ${count(activity.length)} / ${count(eventsInPeriod.length)} bản ghi mới nhất trong kỳ`,
              `Showing ${count(activity.length)} latest of ${count(eventsInPeriod.length)} records in period`,
            )}
          </p>
        </header>
        <div className={`${ADM.tableWrap} ${ADM.tableScroll}`}>
          <table className={ADM.reportTable}>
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
      <p className={ADM.readonlyNote}>
        <ShieldCheck size={14} />
        {t(
          'Tải nhân viên chỉ gồm hội thoại và yêu cầu chăm sóc đang mở theo người được giao hiện tại. Nhật ký là audit nghiệp vụ được lưu trong hệ thống; không đại diện giờ công, KPI doanh số, đăng nhập hoặc toàn bộ hoạt động nhân sự.',
          'Staff workload only counts currently assigned open conversations and care requests. The audit log is the operational history stored in this system; it is not work hours, sales KPIs, sign-ins or a complete HR activity record.',
        )}
      </p>
    </>
  )
}
