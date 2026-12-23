import type { JobStatus } from '../../types'
import type { TeamJobsPageViewState } from './useTeamJobsPageModel'
import { TJ } from './classes'

export function TeamJobsSummaryBar({
  t,
  summary,
  statusFilter,
  isJobsActive,
  onSelectStatus,
}: {
  t: TeamJobsPageViewState['t']
  summary: TeamJobsPageViewState['summary']
  statusFilter: JobStatus | 'all'
  isJobsActive: boolean
  onSelectStatus: (status: JobStatus | 'all') => void
}) {
  return (
    <section className={TJ.summaryBar} aria-label={t('Tổng quan công việc', 'Job metrics')}>
      <button
        type="button"
        onClick={() => onSelectStatus('all')}
        className={isJobsActive && statusFilter === 'all' ? TJ.statCellActive : TJ.statCell}
      >
        <span className={TJ.statLabel}>
          <span className={`${TJ.statDot} bg-[#6366f1]`} aria-hidden="true" />
          {t('Tổng công việc', 'Total Jobs')}
        </span>
        <strong className={TJ.statValue}>{summary.total}</strong>
      </button>

      <button
        type="button"
        onClick={() => onSelectStatus('pending')}
        className={isJobsActive && statusFilter === 'pending' ? TJ.statCellActive : TJ.statCell}
      >
        <span className={TJ.statLabel}>
          <span className={`${TJ.statDot} bg-[#d97706]`} aria-hidden="true" />
          {t('Chờ xử lý', 'Pending')}
        </span>
        <strong className={TJ.statValue}>{summary.pending}</strong>
      </button>

      <button
        type="button"
        onClick={() => onSelectStatus('in_progress')}
        className={isJobsActive && statusFilter === 'in_progress' ? TJ.statCellActive : TJ.statCell}
      >
        <span className={TJ.statLabel}>
          <span className={`${TJ.statDot} bg-[#0284c7]`} aria-hidden="true" />
          {t('Đang thực hiện', 'In Progress')}
        </span>
        <strong className={TJ.statValue}>{summary.inProgress}</strong>
      </button>

      <button
        type="button"
        onClick={() => onSelectStatus('completed')}
        className={isJobsActive && statusFilter === 'completed' ? TJ.statCellActive : TJ.statCell}
      >
        <span className={TJ.statLabel}>
          <span className={`${TJ.statDot} bg-[#059669]`} aria-hidden="true" />
          {t('Hoàn thành', 'Completed')}
        </span>
        <strong className={TJ.statValue}>{summary.completed}</strong>
      </button>

      <div className={TJ.statRate}>
        <div className={TJ.statRateTop}>
          <span className={TJ.statLabel}>{t('Tỷ lệ hoàn thành', 'Completion')}</span>
          <span className={TJ.statRatio}>
            {summary.completed}/{summary.total}
          </span>
        </div>
        <div className={TJ.statRateBody}>
          <strong className={TJ.statValue}>{summary.completionRate}%</strong>
          <span
            className={TJ.progressTrack}
            role="progressbar"
            aria-label={t('Tỷ lệ hoàn thành', 'Completion rate')}
            aria-valuenow={summary.completionRate}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${summary.completionRate}%` }} />
          </span>
        </div>
      </div>
    </section>
  )
}
