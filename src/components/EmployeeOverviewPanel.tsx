import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, ClipboardList, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { useAppAccess } from '../lib/access'
import { periodEndFor, periodStartFor, shiftPeriod } from '../modules/employee-overview/domain'
import { employeeOverviewService } from '../modules/employee-overview/service'
import '../modules/employee-overview/employee-overview.css'
import type {
  AvailableJob,
  EmployeeDetail,
  EmployeeOverview,
  EmployeeOverviewViewMode,
  EmployeeSummary,
  PlanPeriodType,
} from '../modules/employee-overview/types'

const statusLabels: Record<string, [string, string]> = {
  pending: ['Chờ xử lý', 'Pending'],
  in_progress: ['Đang thực hiện', 'In progress'],
  completed: ['Hoàn thành', 'Completed'],
  failed: ['Thất bại', 'Failed'],
}

function displayDate(value: string, locale: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function roleLabel(role: string, t: (vi: string, en: string) => string) {
  if (role === 'manager') return t('Leader', 'Leader')
  if (role === 'owner' || role === 'admin') return t('Admin', 'Admin')
  return t('Nhân viên', 'Employee')
}

function EmployeeRow({
  employee,
  onSelect,
  selected,
}: {
  employee: EmployeeSummary
  onSelect: () => void
  selected: boolean
}) {
  const { t } = useI18n()
  return (
    <tr className={`employee-overview-row${selected ? ' is-selected' : ''}`}>
      <td className="employee-overview-employee">
        <button type="button" className="employee-overview-employee-link" onClick={onSelect}>
          {employee.userName}
        </button>
        <span className="employee-overview-role">{roleLabel(employee.role, t)}</span>
        {!employee.active && (
          <span className="employee-overview-inactive">{t('Đã khóa', 'Inactive')}</span>
        )}
      </td>
      <td className="employee-overview-number">{employee.total}</td>
      <td className="employee-overview-number">{employee.inProgress}</td>
      <td className="employee-overview-number">{employee.completed}</td>
      <td className="employee-overview-number">{employee.notCompleted}</td>
      <td className="employee-overview-number">
        <span
          className={
            employee.overdue === null ? 'is-not-applicable' : employee.overdue ? 'is-overdue' : ''
          }
        >
          {employee.overdue ?? '—'}
        </span>
      </td>
      <td className="employee-overview-number">
        <span className="employee-overview-progress">{employee.completionRate}%</span>
      </td>
    </tr>
  )
}

export default function EmployeeOverviewPanel({
  compact = false,
  backHref,
}: {
  compact?: boolean
  backHref?: string
}) {
  const { t, locale } = useI18n()
  const access = useAppAccess()
  const canManagePlans =
    access.role === 'manager' && access.permissions.includes('jobs.assign_team')
  const [viewMode, setViewMode] = useState<EmployeeOverviewViewMode>('general')
  const [periodType, setPeriodType] = useState<PlanPeriodType>('week')
  const [periodStart, setPeriodStart] = useState(() => periodStartFor('week'))
  const [overview, setOverview] = useState<EmployeeOverview | null>(null)
  const [availableJobs, setAvailableJobs] = useState<AvailableJob[]>([])
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('')
  const [detail, setDetail] = useState<EmployeeDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reloadToken, setReloadToken] = useState(0)
  const [planTitle, setPlanTitle] = useState('')
  const [planNote, setPlanNote] = useState('')
  const [parentPlanId, setParentPlanId] = useState('')
  const [selectedJobIds, setSelectedJobIds] = useState<string[]>([])

  const periodEnd = useMemo(() => periodEndFor(periodType, periodStart), [periodStart, periodType])
  const periodLabel =
    periodType === 'week'
      ? `${displayDate(periodStart, locale)} – ${displayDate(periodEnd, locale)}`
      : displayDate(periodStart, locale)
  const allEmployees = useMemo(
    () => overview?.groups.flatMap((group) => group.employees) ?? [],
    [overview],
  )
  const selectedEmployee = allEmployees.find((employee) => employee.userId === selectedEmployeeId)
  const monthParentPlans = overview?.parentPlans ?? []

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const jobsRequest =
      !compact && canManagePlans && viewMode === 'plan' && periodType === 'week'
        ? employeeOverviewService.listAvailableJobs()
        : Promise.resolve([])
    void Promise.all([
      employeeOverviewService.getOverview(viewMode, periodType, periodStart),
      jobsRequest,
    ])
      .then(([nextOverview, jobs]) => {
        if (!active) return
        setOverview(nextOverview)
        setAvailableJobs(jobs)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : t('Không thể tải tổng quan nhân viên.', 'Unable to load employee overview.'),
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [canManagePlans, compact, periodStart, periodType, reloadToken, t, viewMode])

  const selectEmployee = async (employeeId: string) => {
    setSelectedEmployeeId(employeeId)
    setDetail(null)
    setError('')
    try {
      setDetail(
        await employeeOverviewService.getEmployeeDetail(
          employeeId,
          viewMode,
          periodType,
          periodStart,
        ),
      )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được chi tiết nhân viên.', 'Unable to load employee details.'),
      )
    }
  }

  const changeViewMode = (nextMode: EmployeeOverviewViewMode) => {
    setViewMode(nextMode)
    setSelectedEmployeeId('')
    setDetail(null)
    setNotice('')
  }

  const changePeriodType = (nextType: PlanPeriodType) => {
    setPeriodType(nextType)
    setPeriodStart(periodStartFor(nextType))
    setViewMode('plan')
    setSelectedEmployeeId('')
    setDetail(null)
    setNotice('')
  }

  const changePeriod = (offset: number) => {
    setPeriodStart((current) => shiftPeriod(periodType, current, offset))
    setSelectedEmployeeId('')
    setDetail(null)
    setNotice('')
  }

  const createPlan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await employeeOverviewService.createPlan({
        periodType,
        periodStart,
        title: planTitle.trim(),
        note: planNote.trim(),
        parentPlanId: periodType === 'week' ? parentPlanId || null : null,
        jobIds: periodType === 'week' ? selectedJobIds : [],
      })
      setPlanTitle('')
      setPlanNote('')
      setParentPlanId('')
      setSelectedJobIds([])
      setNotice(t('Đã lưu kế hoạch.', 'Plan saved.'))
      reload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('Không lưu được kế hoạch.', 'Failed.'))
    } finally {
      setSaving(false)
    }
  }

  const title = t('Tổng quan nhóm', 'Team overview')

  return (
    <section className={`employee-overview-panel${compact ? ' is-compact' : ''}`}>
      <header className="employee-overview-header">
        <div>
          <h2 className="employee-overview-title">
            <span className="employee-overview-title-icon">
              <Users size={18} />
            </span>
            <span>{title}</span>
          </h2>
          <div className="employee-overview-subtitle-row">
            <p className="employee-overview-subtitle">
              {t(
                'Chuyển giữa toàn bộ công việc và công việc theo kế hoạch; không tính audit hoặc hội thoại làm KPI.',
                'Switch between all jobs and planned jobs; audit logs and conversations are not KPIs.',
              )}
            </p>
            {backHref && (
              <Link className="employee-overview-back-link" to={backHref}>
                <ArrowLeft size={14} />
                {t('Quay lại tổng quan', 'Back to overview')}
              </Link>
            )}
          </div>
        </div>
        {compact && (
          <Link className="employee-overview-open-link" to="/leader-plans">
            {t('Mở Kế hoạch Leader', 'Open Leader Plans')}
          </Link>
        )}
      </header>

      <div className="employee-overview-toolbar">
        <div className="employee-overview-toolbar-controls">
          <div className="employee-overview-view-toggle" role="group">
            <button
              type="button"
              aria-pressed={viewMode === 'general'}
              onClick={() => changeViewMode('general')}
              className={viewMode === 'general' ? 'is-active' : ''}
            >
              {t('Tổng quan', 'Overview')}
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'plan'}
              onClick={() => changeViewMode('plan')}
              className={viewMode === 'plan' ? 'is-active' : ''}
            >
              {t('Theo kế hoạch', 'By plan')}
            </button>
          </div>
          {viewMode === 'plan' && (
            <div className="employee-overview-period-toggle" role="group">
              {(['week', 'month'] as const).map((type) => (
                <button
                  type="button"
                  key={type}
                  aria-pressed={periodType === type}
                  onClick={() => changePeriodType(type)}
                  className={periodType === type ? 'is-active' : ''}
                >
                  {type === 'week' ? t('Tuần', 'Week') : t('Tháng', 'Month')}
                </button>
              ))}
            </div>
          )}
        </div>
        {viewMode === 'plan' ? (
          <div className="employee-overview-period-nav">
            <button
              type="button"
              aria-label={t('Kỳ trước', 'Previous period')}
              onClick={() => changePeriod(-1)}
            >
              <ArrowLeft size={15} />
            </button>
            <span className="employee-overview-period-label">
              <CalendarDays className="mr-1 inline" size={14} />
              {periodLabel}
            </span>
            <button
              type="button"
              aria-label={t('Kỳ tiếp theo', 'Next period')}
              onClick={() => changePeriod(1)}
            >
              <ArrowRight size={15} />
            </button>
          </div>
        ) : (
          <span className="employee-overview-all-time">
            <CalendarDays size={14} />
            {t('Tất cả công việc', 'All jobs')}
          </span>
        )}
      </div>

      {error && (
        <div role="alert" className="employee-overview-message employee-overview-error">
          <span>{error}</span>
          <button type="button" onClick={reload}>
            {t('Thử lại', 'Try again')}
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className="employee-overview-message employee-overview-success">
          {notice}
        </p>
      )}

      <div className="employee-overview-metrics">
        {[
          [t('Đầu việc', 'Jobs'), overview?.taskSummary.total ?? 0],
          [t('Chờ xử lý', 'Pending'), overview?.taskSummary.pending ?? 0],
          [t('Đang làm', 'In progress'), overview?.taskSummary.inProgress ?? 0],
          [t('Hoàn thành', 'Completed'), overview?.taskSummary.completed ?? 0],
          [t('Chưa hoàn thành', 'Not completed'), overview?.taskSummary.notCompleted ?? 0],
          [
            viewMode === 'plan'
              ? t('Quá hạn', 'Overdue')
              : t('Quá hạn theo kế hoạch', 'Plan overdue'),
            viewMode === 'plan' ? (overview?.taskSummary.overdue ?? 0) : '—',
          ],
        ].map(([label, value], index) => (
          <article key={String(label)} className={`employee-overview-stat stat-${index}`}>
            <p>{label}</p>
            <strong>{loading ? '—' : (value ?? '—')}</strong>
          </article>
        ))}
      </div>
      {viewMode === 'general' && (
        <p className="employee-overview-overdue-note">
          {t(
            'Hạn hoàn thành chỉ được xác định khi công việc được gắn vào kế hoạch.',
            'Due dates are available only for jobs linked to a plan.',
          )}
        </p>
      )}

      {!compact && canManagePlans && viewMode === 'plan' && (
        <form onSubmit={(event) => void createPlan(event)} className="employee-overview-plan-form">
          <h3 className="employee-overview-section-title">
            <ClipboardList size={16} />
            {periodType === 'week'
              ? t('Lập kế hoạch tuần', 'Create weekly plan')
              : t('Lập kế hoạch tháng', 'Create monthly plan')}
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            <input
              required
              minLength={2}
              maxLength={160}
              value={planTitle}
              onChange={(event) => setPlanTitle(event.target.value)}
              placeholder={t('Mục tiêu / tên kế hoạch', 'Plan title / objective')}
              className="employee-overview-field"
            />
            {periodType === 'week' && (
              <select
                value={parentPlanId}
                onChange={(event) => setParentPlanId(event.target.value)}
                className="employee-overview-field"
              >
                <option value="">
                  {t('Kế hoạch tháng liên quan (tùy chọn)', 'Related monthly plan (optional)')}
                </option>
                {monthParentPlans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.title}
                  </option>
                ))}
              </select>
            )}
          </div>
          <textarea
            rows={2}
            maxLength={2000}
            value={planNote}
            onChange={(event) => setPlanNote(event.target.value)}
            placeholder={t(
              'Mô tả mục tiêu hoặc ghi chú kế hoạch',
              'Objective details or plan notes',
            )}
            className="employee-overview-field"
          />
          {periodType === 'week' && (
            <label className="employee-overview-job-picker">
              <span>
                {t(
                  'Gắn các công việc đã giao vào kế hoạch tuần',
                  'Link existing jobs to this weekly plan',
                )}
              </span>
              <select
                multiple
                value={selectedJobIds}
                onChange={(event) =>
                  setSelectedJobIds(
                    Array.from(event.currentTarget.selectedOptions, (option) => option.value),
                  )
                }
                className="employee-overview-field employee-overview-job-select"
              >
                {availableJobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title} · {job.assigneeName}
                    {job.category ? ` · ${job.category}` : ''}
                  </option>
                ))}
              </select>
              {!availableJobs.length && (
                <span className="employee-overview-hint">
                  {t(
                    'Không có công việc chưa gắn kế hoạch trong nhóm.',
                    'No unplanned jobs are available in this team.',
                  )}
                </span>
              )}
            </label>
          )}
          <button type="submit" disabled={saving} className="employee-overview-submit">
            {saving ? t('Đang lưu…', 'Saving…') : t('Lưu kế hoạch', 'Save plan')}
          </button>
        </form>
      )}

      <div className="employee-overview-table-wrap">
        <table className="employee-overview-table">
          <thead>
            <tr>
              <th>{t('Nhân viên', 'Employee')}</th>
              <th className="is-numeric">{t('Đầu việc', 'Jobs')}</th>
              <th className="is-numeric">{t('Đang làm', 'In progress')}</th>
              <th className="is-numeric">{t('Hoàn thành', 'Completed')}</th>
              <th className="is-numeric">{t('Chưa xong', 'Remaining')}</th>
              <th className="is-numeric">{t('Quá hạn', 'Overdue')}</th>
              <th className="is-numeric">{t('Tiến độ', 'Progress')}</th>
            </tr>
          </thead>
          <tbody>
            {overview?.groups.map((group) => (
              <FragmentGroup
                key={group.leaderId ?? 'unassigned'}
                groupName={group.leaderName || t('Chưa có trưởng nhóm', 'No assigned team leader')}
              >
                {group.employees.map((employee) => (
                  <EmployeeRow
                    key={employee.userId}
                    employee={employee}
                    selected={selectedEmployeeId === employee.userId}
                    onSelect={() => void selectEmployee(employee.userId)}
                  />
                ))}
              </FragmentGroup>
            ))}
            {!loading && !allEmployees.length && (
              <tr>
                <td colSpan={7} className="employee-overview-empty">
                  {t('Chưa có nhân viên trong phạm vi.', 'No employees in this scope.')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {loading && (
        <p className="employee-overview-loading">
          {t('Đang tải thống kê…', 'Loading employee statistics…')}
        </p>
      )}

      {viewMode === 'plan' &&
        (overview?.plans.length ? (
          <section className="employee-overview-plans">
            <h3 className="employee-overview-section-title">
              {t('Kế hoạch trong kỳ', 'Plans in this period')}
            </h3>
            <ul className="employee-overview-plan-list">
              {overview.plans.map((plan) => (
                <li key={plan.id} className="employee-overview-plan-card">
                  <div className="flex items-start justify-between gap-2">
                    <strong>{plan.title}</strong>
                    <span className="employee-overview-role">
                      {roleLabel('manager', t)} · {plan.leaderName}
                    </span>
                  </div>
                  <p className="employee-overview-plan-date">
                    {displayDate(plan.periodStart, locale)} – {displayDate(plan.periodEnd, locale)}
                  </p>
                  {plan.note && <p className="employee-overview-plan-note">{plan.note}</p>}
                </li>
              ))}
            </ul>
          </section>
        ) : (
          !loading && (
            <p className="employee-overview-loading">
              {t('Chưa có kế hoạch trong kỳ này.', 'No plans for this period yet.')}
            </p>
          )
        ))}

      {detail && selectedEmployee && (
        <section
          className="employee-overview-detail"
          aria-label={t('Chi tiết nhân viên', 'Employee details')}
        >
          <header className="employee-overview-detail-header">
            <div>
              <h3>{detail.employee.userName}</h3>
              <p>
                {roleLabel(detail.employee.role, t)} · {detail.summary.completionRate}%{' '}
                {t('hoàn thành', 'complete')}
              </p>
            </div>
            <button
              type="button"
              className="employee-overview-close"
              onClick={() => {
                setSelectedEmployeeId('')
                setDetail(null)
              }}
            >
              {t('Đóng chi tiết', 'Close details')}
            </button>
          </header>
          {detail.tasks.length ? (
            <div className="employee-overview-table-wrap">
              <table className="employee-overview-table employee-overview-detail-table">
                <thead>
                  <tr>
                    <th>{t('Công việc', 'Job')}</th>
                    <th>{t('Kế hoạch', 'Plan')}</th>
                    <th>{t('Trạng thái', 'Status')}</th>
                    <th>{t('Hạn', 'Due')}</th>
                    <th>{t('Ghi chú báo cáo', 'Report note')}</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.tasks.map((task) => (
                    <tr key={task.planJobId ?? task.jobId}>
                      <td className="font-medium">{task.jobTitle}</td>
                      <td>{task.planTitle ?? t('Chưa gắn kế hoạch', 'Not in a plan')}</td>
                      <td>{t(statusLabels[task.status][0], statusLabels[task.status][1])}</td>
                      <td>{task.dueAt ? displayDate(task.dueAt.slice(0, 10), locale) : '—'}</td>
                      <td>{task.reportNote || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="employee-overview-loading">
              {t(
                viewMode === 'plan'
                  ? 'Nhân viên chưa có công việc gắn kế hoạch trong kỳ.'
                  : 'Nhân viên chưa có công việc nào.',
                viewMode === 'plan'
                  ? 'No planned jobs for this employee in this period.'
                  : 'No jobs for this employee.',
              )}
            </p>
          )}
        </section>
      )}
    </section>
  )
}

function FragmentGroup({ groupName, children }: { groupName: string; children: ReactNode }) {
  return (
    <>
      <tr className="employee-overview-group">
        <th colSpan={7}>{groupName}</th>
      </tr>
      {children}
    </>
  )
}
