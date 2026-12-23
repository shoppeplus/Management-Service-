import type { WorkReportViewState } from './useWorkReportModel'
import { ADM } from '../../adminReportClasses'

export function renderAdminReportGrid(model: WorkReportViewState) {
  const { inbox, t, count, activityByActor, teamStats } = model
  return (
    <div className={ADM.reportGrid}>
      <section className={ADM.reportPanel}>
        <header>
          <h2>{t('Tải hội thoại theo nhóm', 'Conversation workload by team')}</h2>
          <p>
            {t(
              'Chỉ tính hội thoại đang mở hoặc chờ xử lý; ticket chưa có trường nhóm.',
              'Open and pending conversations only; care requests do not have a team field.',
            )}
          </p>
        </header>
        <div className={ADM.tableWrap}>
          <table className={ADM.reportTable}>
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
                    {t('Chưa có nhóm hoặc hội thoại đang mở.', 'No teams or active conversations.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <section className={ADM.reportPanel}>
        <header>
          <h2>{t('Hoạt động theo nhân viên', 'Activity by staff')}</h2>
          <p>
            {t(
              'Số bản ghi nhật ký nghiệp vụ trong kỳ; không phải số giờ làm hay số phiên đăng nhập.',
              'Operational audit records in period; not hours worked or login sessions.',
            )}
          </p>
        </header>
        <div className={ADM.tableWrap}>
          <table className={ADM.reportTable}>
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
  )
}
