import { ALL_JOB_STATUSES, allowedNextJobStatuses } from '../../domain'
import type { JobStatus } from '../../types'
import type { TeamJobsPageViewState } from './useTeamJobsPageModel'
import { STATUS_LABELS } from './STATUS_LABELS'

export function renderTeamJobsPanelSection(model: TeamJobsPageViewState) {
  const {
    t,
    isLive,
    tier,
    allowJobExecute,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    reportDrafts,
    setReportDrafts,
    visibleJobs,
    handleStatusChange,
  } = model
  return (
    <section className="team-jobs-panel team-jobs-list rounded-xl border border-slate-200 bg-white p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="team-jobs-panel-title font-semibold text-slate-900">
          {t('Danh sách công việc', 'Work Jobs')}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={t('Tìm theo tiêu đề, danh mục...', 'Search jobs...')}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as JobStatus | 'all')}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="all">{t('Tất cả trạng thái', 'All statuses')}</option>
            {ALL_JOB_STATUSES.map((status) => (
              <option key={status} value={status}>
                {t(STATUS_LABELS[status].vi, STATUS_LABELS[status].en)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-3">
        {visibleJobs.map((job) => {
          const nextStatuses = allowedNextJobStatuses(job.status, tier === 'F0')
          return (
            <article
              key={job.id}
              className="team-jobs-card rounded-lg border border-slate-200 p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-900">{job.title}</h3>
                  <p className="text-xs text-slate-500">
                    {t('Người nhận:', 'Assignee:')} {job.assigneeName ?? job.assigneeId}
                    {job.category ? ` · ${job.category}` : ''}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                  {t(STATUS_LABELS[job.status].vi, STATUS_LABELS[job.status].en)}
                </span>
              </div>
              {job.description && <p className="text-sm text-slate-700">{job.description}</p>}
              {allowJobExecute && isLive && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <input
                    value={reportDrafts[job.id] ?? job.reportNote}
                    onChange={(event) =>
                      setReportDrafts((prev) => ({ ...prev, [job.id]: event.target.value }))
                    }
                    placeholder={t('Ghi chú báo cáo kết quả...', 'Progress / completion report...')}
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  <select
                    aria-label={t('Cập nhật trạng thái', 'Update status')}
                    value={job.status}
                    onChange={(event) =>
                      void handleStatusChange(job, event.target.value as JobStatus)
                    }
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  >
                    {nextStatuses.map((status) => (
                      <option key={status} value={status}>
                        {t(STATUS_LABELS[status].vi, STATUS_LABELS[status].en)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </article>
          )
        })}
        {visibleJobs.length === 0 && (
          <p className="text-sm text-slate-500">
            {t('Chưa có công việc nào trong phạm vi hiển thị.', 'No jobs in your current scope.')}
          </p>
        )}
      </div>
    </section>
  )
}
