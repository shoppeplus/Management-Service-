import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileText,
  Lock,
  Save,
  Search,
  Tag,
  X,
} from 'lucide-react'
import { ALL_JOB_STATUSES, allowedNextJobStatuses } from '../../domain'
import type { JobStatus, WorkJob } from '../../types'
import type { TeamJobsPageViewState } from './useTeamJobsPageModel'
import { STATUS_LABELS } from './STATUS_LABELS'
import { tjlPriorityTone, tjlStatusBadgeTone, tjlStatusBorderTone } from './classes'

const PRIORITY_LABELS: Record<string, { vi: string; en: string; tone: string }> = {
  urgent: { vi: 'Khẩn cấp', en: 'Urgent', tone: 'urgent' },
  high: { vi: 'Ưu tiên cao', en: 'High', tone: 'high' },
  low: { vi: 'Ưu tiên thấp', en: 'Low', tone: 'low' },
}

function renderStatusIcon(status: JobStatus) {
  if (status === 'completed') return <CheckCircle2 size={13} aria-hidden="true" />
  if (status === 'in_progress') return <Activity size={13} aria-hidden="true" />
  if (status === 'failed') return <AlertCircle size={13} aria-hidden="true" />
  return <Clock3 size={13} aria-hidden="true" />
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'NV'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

function formatUpdatedAt(iso: string): string {
  const time = Date.parse(iso)
  if (!Number.isFinite(time)) return ''
  return new Date(time).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function jobPriority(job: WorkJob): { vi: string; en: string; tone: string } | null {
  const raw = typeof job.metadata?.priority === 'string' ? job.metadata.priority : ''
  return PRIORITY_LABELS[raw] ?? null
}

export function renderTeamJobsPanelSection(model: TeamJobsPageViewState) {
  const {
    t,
    isLive,
    tier,
    jobs,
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
  const hasFilters = statusFilter !== 'all' || searchQuery.trim().length > 0

  return (
    <section
      className="team-jobs-panel team-jobs-list mx-auto w-[min(100%,1440px)] rounded-[14px] border border-[#e2e8f0] bg-white px-[22px] py-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] max-[560px]:p-4"
      aria-label={t('Danh sách công việc', 'Work Jobs')}
    >
      <header className="flex items-center justify-between gap-4 border-b border-[#f1f5f9] pb-4 max-[820px]:flex-col max-[820px]:items-stretch">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className="inline-grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[10px] border border-[#e0e7ff] bg-[#eef2ff] text-[#4f46e5]"
            aria-hidden="true"
          >
            <ClipboardList size={17} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-[10px]">
              <h2 className="m-0 text-[16px] leading-[1.3] font-bold tracking-[-0.02em] text-[#0f172a]">
                {t('Danh sách công việc', 'Work Jobs')}
              </h2>
              <span className="inline-flex items-center rounded-full bg-[#f1f5f9] px-[9px] py-[2px] text-[12px] font-semibold text-[#475569] tabular-nums">
                {hasFilters
                  ? `${visibleJobs.length} / ${jobs.length}`
                  : `${visibleJobs.length} ${t('công việc', 'jobs')}`}
              </span>
            </div>
            <p className="mt-[3px] text-[13px] leading-[1.45] text-[#64748b]">
              {t(
                'Theo dõi tiến độ thực hiện, báo cáo kết quả và cập nhật trạng thái công việc trong nhóm.',
                'Track execution progress, completion reports, and task status across your team.',
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-[10px] max-[820px]:w-full max-[820px]:flex-wrap">
          <label className="relative flex w-[260px] items-center max-[820px]:w-auto max-[820px]:flex-[1_1_220px]">
            <Search
              size={15}
              className="pointer-events-none absolute left-[11px] text-[#64748b]"
              aria-hidden="true"
            />
            <span className="visually-hidden">{t('Tìm kiếm công việc', 'Search work jobs')}</span>
            <input
              type="search"
              className="min-h-[38px] w-full rounded-[9px] border border-[#cbd5e1] bg-[#f8fafc] py-[7px] pr-8 pl-[34px] text-[13px] text-[#0f172a] transition-[background-color,border-color,box-shadow] duration-150 focus:border-brand-primary focus:bg-white focus:shadow-[0_0_0_3px_rgba(87,75,201,0.14)] max-[560px]:min-h-[44px]"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t('Tìm theo tiêu đề, danh mục...', 'Search jobs...')}
            />
            {searchQuery && (
              <button
                type="button"
                className="absolute right-2 inline-grid h-[22px] w-[22px] place-items-center rounded-[6px] text-[#64748b] hover:bg-[#e2e8f0] hover:text-[#0f172a]"
                aria-label={t('Xóa từ khóa', 'Clear search')}
                onClick={() => setSearchQuery('')}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </label>

          <select
            aria-label={t('Lọc theo trạng thái', 'Filter by status')}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as JobStatus | 'all')}
            className="min-h-[38px] min-w-[164px] rounded-[9px] border border-[#cbd5e1] bg-white px-3 py-[7px] text-[13px] font-medium text-[#1e293b] max-[820px]:flex-[0_1_180px] max-[560px]:min-h-[44px]"
          >
            <option value="all">{t('Tất cả trạng thái', 'All statuses')}</option>
            {ALL_JOB_STATUSES.map((status) => (
              <option key={status} value={status}>
                {t(STATUS_LABELS[status].vi, STATUS_LABELS[status].en)}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="mt-4 flex flex-col gap-3">
        {visibleJobs.map((job) => {
          const nextStatuses = allowedNextJobStatuses(job.status, tier === 'F0')
          const canEditStatus = allowJobExecute && isLive && nextStatuses.length > 1
          const assigneeLabel = job.assigneeName ?? job.assigneeId
          const priority = jobPriority(job)
          const updatedLabel = formatUpdatedAt(job.updatedAt)
          const draftValue = reportDrafts[job.id] ?? job.reportNote
          const noteChanged = draftValue.trim() !== (job.reportNote ?? '').trim()

          return (
            <article
              key={job.id}
              className={`team-jobs-card relative overflow-hidden rounded-[12px] border border-[#e2e8f0] border-l-[3px] bg-white transition-[border-color,box-shadow] duration-150 hover:border-[#cbd5e1] hover:shadow-[0_4px_12px_rgba(15,23,42,0.05)] ${
                tjlStatusBorderTone[job.status] ?? 'border-l-[#94a3b8]'
              }`}
              data-status={job.status}
            >
              <div className="px-[18px] pt-4 pb-[14px]">
                <div className="flex items-start justify-between gap-[14px] max-[560px]:flex-col">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="m-0 text-[15px] leading-[1.35] font-[650] text-[#0f172a]">
                        {job.title}
                      </h3>
                      {priority && (
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-[2px] text-[11.5px] font-semibold ${
                            tjlPriorityTone[priority.tone] ?? ''
                          }`}
                        >
                          {t(priority.vi, priority.en)}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-[14px] gap-y-2 text-[12.5px] text-[#475569]">
                      <span className="inline-flex items-center gap-[7px]">
                        <span
                          className="inline-grid h-[22px] w-[22px] place-items-center rounded-full bg-[#eef2ff] text-[10.5px] font-bold text-[#4338ca]"
                          aria-hidden="true"
                        >
                          {initialsOf(assigneeLabel)}
                        </span>
                        <span>
                          <span className="text-[#64748b]">{t('Người nhận:', 'Assignee:')}</span>{' '}
                          <strong className="font-semibold text-[#1e293b]">{assigneeLabel}</strong>
                        </span>
                      </span>
                      {job.category && (
                        <span className="inline-flex items-center gap-[5px] rounded-full border border-[#e0e7ff] bg-[#f5f3ff] px-[9px] py-[2px] text-[12px] font-[550] text-[#4338ca]">
                          <Tag size={12} aria-hidden="true" />
                          {job.category}
                        </span>
                      )}
                      {updatedLabel && (
                        <span className="inline-flex items-center gap-[5px] text-[12px] text-[#64748b] tabular-nums">
                          <Clock3 size={12} aria-hidden="true" />
                          <time dateTime={job.updatedAt}>{updatedLabel}</time>
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-[5px] rounded-full border px-[10px] py-1 text-[12px] font-semibold whitespace-nowrap ${
                      tjlStatusBadgeTone[job.status] ?? 'border-transparent'
                    }`}
                  >
                    {renderStatusIcon(job.status)}
                    {t(STATUS_LABELS[job.status].vi, STATUS_LABELS[job.status].en)}
                  </span>
                </div>

                {job.description && (
                  <p className="mt-[10px] mb-0 text-[13.5px] leading-[1.55] text-[#334155]">
                    {job.description}
                  </p>
                )}
              </div>

              {canEditStatus ? (
                <div className="flex items-center justify-between gap-3 border-t border-[#f1f5f9] bg-[#f8fafc] px-[18px] py-3 max-[820px]:flex-col max-[820px]:items-stretch">
                  <label className="flex min-w-[220px] flex-1 items-center gap-2 text-[#64748b]">
                    <FileText size={14} aria-hidden="true" />
                    <span className="visually-hidden">
                      {t('Ghi chú báo cáo kết quả', 'Progress / completion report')}
                    </span>
                    <input
                      className="min-h-9 w-full rounded-[8px] border border-[#cbd5e1] bg-white px-[11px] py-[6px] text-[13px] text-[#0f172a]"
                      value={draftValue}
                      onChange={(event) =>
                        setReportDrafts((prev) => ({ ...prev, [job.id]: event.target.value }))
                      }
                      placeholder={t(
                        'Ghi chú báo cáo kết quả...',
                        'Progress / completion report...',
                      )}
                    />
                  </label>
                  <div className="flex shrink-0 items-center gap-[10px] max-[820px]:flex-wrap max-[820px]:justify-end">
                    {noteChanged && (
                      <button
                        type="button"
                        className="inline-flex min-h-9 items-center gap-[6px] rounded-[8px] bg-brand-primary px-3 py-[6px] text-[12.5px] font-semibold text-white hover:bg-[#483db8] max-[560px]:min-h-[44px]"
                        onClick={() => void handleStatusChange(job, job.status)}
                      >
                        <Save size={13} aria-hidden="true" />
                        {t('Lưu ghi chú', 'Save note')}
                      </button>
                    )}
                    <label className="inline-flex items-center gap-[7px] text-[12.5px] font-medium text-[#475569]">
                      <span>{t('Trạng thái', 'Status')}</span>
                      <select
                        aria-label={t('Cập nhật trạng thái', 'Update status')}
                        className="min-h-9 rounded-[8px] border border-[#cbd5e1] bg-white px-[11px] py-[6px] text-[13px] font-[550] text-[#0f172a] max-[560px]:min-h-[44px]"
                        value={job.status}
                        onChange={(event) =>
                          void handleStatusChange(job, event.target.value as JobStatus)
                        }
                      >
                        {nextStatuses.map((status) => (
                          <option key={status} value={status}>
                            {t(STATUS_LABELS[status].vi, STATUS_LABELS[status].en)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f1f5f9] bg-[#f8fafc] px-[18px] py-[10px] text-[12.5px] text-[#475569]">
                  <span className="inline-flex min-w-0 items-center gap-[7px]">
                    <FileText size={13} aria-hidden="true" />
                    {job.reportNote ? (
                      <span>
                        <strong className="font-semibold text-[#1e293b]">
                          {t('Báo cáo kết quả:', 'Report note:')}
                        </strong>{' '}
                        {job.reportNote}
                      </span>
                    ) : (
                      <span>
                        {t(
                          'Chưa có ghi chú báo cáo kết quả.',
                          'No completion report note recorded.',
                        )}
                      </span>
                    )}
                  </span>
                  {job.status === 'completed' && allowJobExecute && isLive && (
                    <span className="inline-flex items-center gap-[5px] rounded-full bg-[#ecfdf5] px-[9px] py-[2px] text-[11.5px] font-semibold whitespace-nowrap text-[#047857]">
                      <Lock size={12} aria-hidden="true" />
                      {t('Đã chốt hoàn thành', 'Completed & locked')}
                    </span>
                  )}
                </div>
              )}
            </article>
          )
        })}

        {visibleJobs.length === 0 && (
          <div
            className="flex flex-col items-center justify-center gap-[10px] rounded-[12px] border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-5 py-9 text-center"
            role="status"
          >
            <span
              className="inline-grid h-11 w-11 place-items-center rounded-[12px] bg-[#eef2ff] text-[#4f46e5]"
              aria-hidden="true"
            >
              <ClipboardList size={22} />
            </span>
            <p className="m-0 text-[13.5px] text-[#475569]">
              {hasFilters
                ? t(
                    'Không tìm thấy công việc phù hợp với bộ lọc hiện tại.',
                    'No jobs match your current search or status filter.',
                  )
                : t(
                    'Chưa có công việc nào trong phạm vi hiển thị.',
                    'No jobs in your current scope.',
                  )}
            </p>
            {hasFilters && (
              <button
                type="button"
                className="min-h-9 rounded-[8px] border border-[#cbd5e1] bg-white px-[14px] py-[6px] text-[13px] font-semibold text-[#334155] hover:border-[#94a3b8] hover:text-[#0f172a]"
                onClick={() => {
                  setSearchQuery('')
                  setStatusFilter('all')
                }}
              >
                {t('Xóa bộ lọc', 'Clear filters')}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
