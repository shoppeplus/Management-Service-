import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleDot,
  ClipboardList,
  Clock3,
  LayoutGrid,
  Pencil,
  Plus,
  Table2,
  Trash2,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../../i18n'
import { useAppAccess } from '../../../lib/access'
import { employeeOverviewService } from '../../employee-overview/service'
import type {
  AvailableJob,
  EmployeeOverview,
  EmployeePlan,
  EmployeePlanDetail,
  EmployeePlanReport,
  EmployeePlanReportData,
  EmployeeTask,
  PlanPeriodType,
} from '../../employee-overview/types'
import { periodEndFor, periodStartFor, shiftPeriod } from '../domain'
import '../leader-plans.css'

const statusNames: Record<string, [string, string]> = {
  pending: ['Chờ xử lý', 'Pending'],
  in_progress: ['Đang thực hiện', 'In progress'],
  completed: ['Hoàn thành', 'Completed'],
  failed: ['Thất bại', 'Failed'],
}
const priorityNames: Record<string, [string, string]> = {
  low: ['Thấp', 'Low'],
  normal: ['Thường', 'Normal'],
  high: ['Cao', 'High'],
  urgent: ['Khẩn cấp', 'Urgent'],
}

function displayDate(value: string, locale: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString(
    locale === 'vi' ? 'vi-VN' : 'en-GB',
    { day: '2-digit', month: 'short', year: 'numeric' },
  )
}

function errorText(cause: unknown, fallback: string) {
  return cause instanceof Error ? cause.message : fallback
}

function dueDateForPeriod(type: PlanPeriodType, start: string) {
  return periodEndFor(type, start)
}

function initialsFor(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
}

function isOverdue(task: { status: string; dueAt: string | null }) {
  if (task.status === 'completed' || !task.dueAt) return false
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return task.dueAt.slice(0, 10) < today
}

export default function LeaderPlansPage() {
  const { t, locale } = useI18n()
  const access = useAppAccess()
  const canManage = access.role === 'manager' && access.permissions.includes('jobs.assign_team')
  const [periodType, setPeriodType] = useState<PlanPeriodType>('week')
  const [periodStart, setPeriodStart] = useState(() => periodStartFor('week'))
  const [report, setReport] = useState<EmployeePlanReportData | null>(null)
  const [overview, setOverview] = useState<EmployeeOverview | null>(null)
  const [availableJobs, setAvailableJobs] = useState<AvailableJob[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reloadToken, setReloadToken] = useState(0)
  const [editingPlan, setEditingPlan] = useState<EmployeePlanReport | null>(null)
  const [showEditor, setShowEditor] = useState(false)
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [parentPlanId, setParentPlanId] = useState('')
  const [jobDueDates, setJobDueDates] = useState<Record<string, string>>({})
  const [history, setHistory] = useState<EmployeePlanDetail | null>(null)
  const [taskView, setTaskView] = useState<'kanban' | 'table'>('kanban')

  const periodEnd = useMemo(() => periodEndFor(periodType, periodStart), [periodStart, periodType])
  const periodLabel =
    periodType === 'week'
      ? `${displayDate(periodStart, locale)} – ${displayDate(periodEnd, locale)}`
      : displayDate(periodStart, locale)
  const parentPlans = overview?.parentPlans ?? []
  const hasCurrentPeriodPlan = report?.plans.some(
    (plan) => plan.periodType === periodType && plan.periodStart === periodStart,
  )
  const taskChoices = useMemo(() => {
    const linked = editingPlan?.tasks ?? []
    const currentJobs: AvailableJob[] = linked.map((task) => ({
      id: task.jobId,
      title: task.jobTitle,
      category: task.category,
      assigneeId: task.assigneeId,
      assigneeName: task.assigneeName,
      status: task.status,
      priority: task.priority,
    }))
    const byId = new Map([...currentJobs, ...availableJobs].map((job) => [job.id, job]))
    return [...byId.values()].sort((a, b) => a.title.localeCompare(b.title))
  }, [availableJobs, editingPlan])
  const tasks = useMemo(
    () =>
      report?.plans.flatMap((plan) =>
        plan.tasks.map((task) => ({ ...task, planTitle: task.planTitle ?? plan.title })),
      ) ?? [],
    [report],
  )
  const workload = useMemo(() => {
    const members = new Map<
      string,
      { id: string; name: string; total: number; completed: number; overdue: number }
    >()
    for (const task of tasks) {
      const member = members.get(task.assigneeId) ?? {
        id: task.assigneeId,
        name: task.assigneeName,
        total: 0,
        completed: 0,
        overdue: 0,
      }
      member.total += 1
      if (task.status === 'completed') member.completed += 1
      if (isOverdue(task)) member.overdue += 1
      members.set(task.assigneeId, member)
    }
    return [...members.values()].sort(
      (left, right) => right.total - left.total || left.name.localeCompare(right.name),
    )
  }, [tasks])
  const maxWorkload = Math.max(0, ...workload.map((member) => member.total))
  const taskLanes = [
    { status: 'pending', label: t('Chờ xử lý', 'To do') },
    { status: 'in_progress', label: t('Đang thực hiện', 'In progress') },
    { status: 'completed', label: t('Hoàn thành', 'Completed') },
    { status: 'failed', label: t('Cần xử lý', 'Needs attention') },
  ] as const

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const request = Promise.all([
      employeeOverviewService.getPlanReport(periodType, periodStart),
      employeeOverviewService.getOverview('plan', periodType, periodStart),
      canManage ? employeeOverviewService.listAvailableJobs() : Promise.resolve([]),
    ])
    void request
      .then(([nextReport, nextOverview, jobs]) => {
        if (!active) return
        setReport(nextReport)
        setOverview(nextOverview)
        setAvailableJobs(jobs)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            errorText(cause, t('Không tải được dữ liệu kế hoạch.', 'Unable to load plan data.')),
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [canManage, periodStart, periodType, reloadToken, t])

  const beginCreate = () => {
    setEditingPlan(null)
    setShowEditor(true)
    setTitle('')
    setNote('')
    setParentPlanId('')
    setJobDueDates({})
    setHistory(null)
    setError('')
    setNotice('')
  }

  const beginEdit = (plan: EmployeePlanReport) => {
    setPeriodType(plan.periodType)
    setPeriodStart(plan.periodStart)
    setEditingPlan(plan)
    setShowEditor(true)
    setTitle(plan.title)
    setNote(plan.note)
    setParentPlanId(plan.parentPlanId ?? '')
    setJobDueDates(
      Object.fromEntries(
        plan.periodType === 'week'
          ? plan.tasks.map((task) => [task.jobId, task.dueAt?.slice(0, 10) ?? plan.periodEnd])
          : [],
      ),
    )
    setHistory(null)
    setError('')
    setNotice('')
  }

  const changePeriodType = (nextType: PlanPeriodType) => {
    setPeriodType(nextType)
    setPeriodStart(periodStartFor(nextType))
    setEditingPlan(null)
    setShowEditor(false)
    setHistory(null)
    setNotice('')
  }

  const savePlan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canManage || saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const jobs = Object.entries(jobDueDates).map(([jobId, dueDate]) => ({ jobId, dueDate }))
      if (editingPlan) {
        await employeeOverviewService.updatePlan(editingPlan.id, {
          title: title.trim(),
          note: note.trim(),
          parentPlanId: periodType === 'week' ? parentPlanId || null : null,
        })
        if (periodType === 'week') {
          await employeeOverviewService.updatePlanJobs(editingPlan.id, jobs)
        }
      } else {
        await employeeOverviewService.createPlan({
          periodType,
          periodStart,
          title: title.trim(),
          note: note.trim(),
          parentPlanId: periodType === 'week' ? parentPlanId || null : null,
          ...(periodType === 'week' && jobs.length > 0 ? { jobs } : {}),
        })
      }
      setEditingPlan(null)
      setShowEditor(false)
      setTitle('')
      setNote('')
      setParentPlanId('')
      setJobDueDates({})
      setNotice(t('Đã lưu kế hoạch.', 'Plan saved.'))
      reload()
    } catch (cause) {
      setError(errorText(cause, t('Không thể lưu kế hoạch.', 'Unable to save the plan.')))
    } finally {
      setSaving(false)
    }
  }

  const deletePlan = async (plan: EmployeePlanReport) => {
    if (!canManage || saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await employeeOverviewService.deletePlan(plan.id)
      setNotice(t('Đã xóa kế hoạch rỗng.', 'Empty plan deleted.'))
      if (editingPlan?.id === plan.id) {
        setEditingPlan(null)
        setShowEditor(false)
      }
      reload()
    } catch (cause) {
      setError(errorText(cause, t('Không thể xóa kế hoạch.', 'Unable to delete the plan.')))
    } finally {
      setSaving(false)
    }
  }

  const showHistory = async (plan: EmployeePlan) => {
    setError('')
    try {
      setHistory(await employeeOverviewService.getPlanDetail(plan.id))
    } catch (cause) {
      setError(
        errorText(cause, t('Không tải được lịch sử kế hoạch.', 'Unable to load plan history.')),
      )
    }
  }

  const setJobSelected = (job: AvailableJob, selected: boolean) => {
    setJobDueDates((current) => {
      const next = { ...current }
      if (selected) next[job.id] = current[job.id] ?? dueDateForPeriod(periodType, periodStart)
      else delete next[job.id]
      return next
    })
  }

  return (
    <main className="leader-plans-page">
      <header className="leader-plans-header">
        <div>
          <span className="leader-plans-eyebrow">{t('ĐIỀU HÀNH NHÓM', 'TEAM OPERATIONS')}</span>
          <h1>{t('Bảng Kế hoạch', 'Plan board')}</h1>
          <p>
            {t(
              'Tổ chức mục tiêu, theo dõi tiến độ và cân bằng khối lượng công việc của nhóm.',
              'Plan goals, track delivery, and balance your team’s workload.',
            )}
          </p>
        </div>
        <div className="leader-plans-header-actions">
          <Link className="leader-plans-secondary-link" to="/team-jobs">
            <ClipboardList size={16} />
            {t('Quản lý công việc', 'Manage jobs')}
          </Link>
          {canManage && !hasCurrentPeriodPlan && !showEditor && (
            <button type="button" className="leader-plans-primary" onClick={beginCreate}>
              <Plus size={16} />
              {t('Tạo kế hoạch', 'Create plan')}
            </button>
          )}
        </div>
      </header>

      <section className="leader-plans-toolbar" aria-label={t('Bộ lọc kế hoạch', 'Plan filters')}>
        <div className="leader-plans-toolbar-start">
          <span className="leader-plans-toolbar-label">{t('Xem theo', 'View by')}</span>
          <div
            className="leader-plans-period-toggle"
            role="group"
            aria-label={t('Loại kỳ kế hoạch', 'Plan period type')}
          >
            {(['week', 'month'] as const).map((type) => (
              <button
                type="button"
                key={type}
                aria-pressed={periodType === type}
                className={periodType === type ? 'is-active' : ''}
                onClick={() => changePeriodType(type)}
              >
                {type === 'week' ? t('Tuần', 'Week') : t('Tháng', 'Month')}
              </button>
            ))}
          </div>
        </div>
        <div className="leader-plans-period-nav">
          <button
            type="button"
            aria-label={t('Kỳ trước', 'Previous period')}
            onClick={() => setPeriodStart((current) => shiftPeriod(periodType, current, -1))}
          >
            <ArrowLeft size={16} />
          </button>
          <label className="leader-plans-date-picker">
            <CalendarDays size={16} />
            <input
              type="date"
              aria-label={t('Chọn ngày trong kỳ', 'Choose a date in the period')}
              value={periodStart}
              onChange={(event) => {
                if (!event.target.value) return
                const selectedDate = new Date(`${event.target.value}T12:00:00`)
                if (!Number.isNaN(selectedDate.valueOf()))
                  setPeriodStart(periodStartFor(periodType, selectedDate))
              }}
            />
            <span>{periodLabel}</span>
          </label>
          <button
            type="button"
            aria-label={t('Kỳ tiếp theo', 'Next period')}
            onClick={() => setPeriodStart((current) => shiftPeriod(periodType, current, 1))}
          >
            <ArrowRight size={16} />
          </button>
        </div>
      </section>

      {error && (
        <p className="leader-plans-alert" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="leader-plans-notice" role="status">
          {notice}
        </p>
      )}

      <section
        className="leader-plans-performance"
        aria-label={t('Tổng quan hiệu suất', 'Performance overview')}
      >
        <div className="leader-plans-section-heading">
          <div>
            <span className="leader-plans-section-eyebrow">{t('TỔNG QUAN', 'OVERVIEW')}</span>
            <h2>{t('Hiệu suất kỳ này', 'Period performance')}</h2>
          </div>
          <span className="leader-plans-period-caption">{periodLabel}</span>
        </div>
        <div className="leader-plans-kpis">
          {[
            {
              label: t('Tổng công việc', 'Total tasks'),
              value: report?.summary.total ?? 0,
              detail: t('Được liên kết kế hoạch', 'Linked to plans'),
              icon: ClipboardList,
              tone: 'neutral',
            },
            {
              label: t('Hoàn thành', 'Completed'),
              value: report?.summary.completed ?? 0,
              detail: `${report?.summary.completionRate ?? 0}% ${t('tỷ lệ hoàn thành', 'completion rate')}`,
              icon: CheckCircle2,
              tone: 'success',
            },
            {
              label: t('Đang thực hiện', 'In progress'),
              value: report?.summary.inProgress ?? 0,
              detail: t('Đang được xử lý', 'Currently underway'),
              icon: CircleDot,
              tone: 'active',
            },
            {
              label: t('Quá hạn', 'Overdue'),
              value: report?.summary.overdue ?? 0,
              detail: t('Cần được theo dõi', 'Needs attention'),
              icon: AlertTriangle,
              tone: 'warning',
            },
          ].map(({ label, value, detail, icon: Icon, tone }) => (
            <article key={label} className={`leader-plans-kpi tone-${tone}`}>
              <div className="leader-plans-kpi-top">
                <span>{label}</span>
                <span className="leader-plans-kpi-icon">
                  <Icon size={17} />
                </span>
              </div>
              <strong>{loading ? '—' : value}</strong>
              <small>{loading ? ' ' : detail}</small>
            </article>
          ))}
        </div>
      </section>

      {showEditor && canManage ? (
        <form className="leader-plans-editor" onSubmit={(event) => void savePlan(event)}>
          <div className="leader-plans-editor-heading">
            <div>
              <span>{editingPlan ? t('CHỈNH SỬA', 'EDITING') : t('KẾ HOẠCH MỚI', 'NEW PLAN')}</span>
              <h2>
                {periodType === 'week'
                  ? t('Kế hoạch tuần', 'Weekly plan')
                  : t('Kế hoạch tháng', 'Monthly plan')}
              </h2>
            </div>
            <button
              type="button"
              className="leader-plans-text-button"
              onClick={() => {
                setShowEditor(false)
                setEditingPlan(null)
              }}
            >
              {t('Đóng', 'Close')}
            </button>
          </div>
          <div className="leader-plans-editor-grid">
            <label>
              <span>{t('Mục tiêu / tên kế hoạch', 'Plan objective / title')}</span>
              <input
                required
                minLength={2}
                maxLength={160}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            {periodType === 'week' && (
              <label>
                <span>{t('Kế hoạch tháng liên quan', 'Related monthly plan')}</span>
                <select
                  value={parentPlanId}
                  onChange={(event) => setParentPlanId(event.target.value)}
                >
                  <option value="">{t('Không liên kết', 'No parent plan')}</option>
                  {parentPlans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="leader-plans-notes">
              <span>{t('Nội dung / ghi chú', 'Plan details / notes')}</span>
              <textarea
                rows={3}
                maxLength={2000}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
          </div>
          {periodType === 'week' && (
            <fieldset className="leader-plans-job-picker">
              <legend>{t('Công việc được giao trong tuần', 'Jobs assigned for this week')}</legend>
              {taskChoices.length ? (
                <div className="leader-plans-job-list">
                  {taskChoices.map((job) => {
                    const checked = Object.hasOwn(jobDueDates, job.id)
                    return (
                      <div className="leader-plans-job-option" key={job.id}>
                        <label className="leader-plans-job-choice">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(event) => setJobSelected(job, event.target.checked)}
                          />
                          <span>
                            <strong>{job.title}</strong>
                            <small>
                              {job.assigneeName}
                              {job.category ? ` · ${job.category}` : ''}
                              {job.priority
                                ? ` · ${t(priorityNames[job.priority][0], priorityNames[job.priority][1])}`
                                : ''}
                            </small>
                          </span>
                        </label>
                        {checked && (
                          <label className="leader-plans-due-date">
                            <span>{t('Hạn', 'Due')}</span>
                            <input
                              type="date"
                              min={periodStart}
                              max={periodEnd}
                              value={jobDueDates[job.id]}
                              onChange={(event) =>
                                setJobDueDates((current) => ({
                                  ...current,
                                  [job.id]: event.target.value,
                                }))
                              }
                              required
                            />
                          </label>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="leader-plans-empty-hint">
                  {t(
                    'Chưa có công việc chưa gắn kế hoạch. Hãy tạo và giao việc trong mục Công việc.',
                    'There are no unplanned jobs. Create and assign jobs in Team & Jobs.',
                  )}
                </p>
              )}
            </fieldset>
          )}
          <div className="leader-plans-editor-actions">
            <button
              type="button"
              className="leader-plans-secondary-button"
              onClick={() => {
                setShowEditor(false)
                setEditingPlan(null)
              }}
            >
              {t('Hủy', 'Cancel')}
            </button>
            <button type="submit" className="leader-plans-primary" disabled={saving}>
              {saving ? t('Đang lưu…', 'Saving…') : t('Lưu kế hoạch', 'Save plan')}
            </button>
          </div>
        </form>
      ) : null}

      <div className="leader-plans-dashboard-grid">
        <section
          className="leader-plans-list"
          aria-label={t('Kế hoạch đang hoạt động', 'Active plans')}
        >
          <div className="leader-plans-list-heading">
            <div>
              <span className="leader-plans-section-eyebrow">{t('MỤC TIÊU', 'OBJECTIVES')}</span>
              <h2>{t('Kế hoạch đang hoạt động', 'Active plans')}</h2>
              <p>
                {t(
                  'Mục tiêu và tiến độ trong kỳ đã chọn.',
                  'Goals and progress for the selected period.',
                )}
              </p>
            </div>
            <span className="leader-plans-count">
              {report?.plans.length ?? 0} {t('kế hoạch', 'plans')}
            </span>
          </div>
          {loading ? (
            <p className="leader-plans-empty">{t('Đang tải kế hoạch…', 'Loading plans…')}</p>
          ) : report?.plans.length ? (
            <div className="leader-plans-cards">
              {report.plans.map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  locale={locale}
                  canManage={canManage}
                  onEdit={() => beginEdit(plan)}
                  onDelete={() => void deletePlan(plan)}
                  onHistory={() => void showHistory(plan)}
                  t={t}
                />
              ))}
            </div>
          ) : (
            <div className="leader-plans-empty">
              <CalendarDays size={22} />
              <strong>{t('Chưa có kế hoạch trong kỳ này', 'No plans for this period')}</strong>
              <span>
                {t(
                  'Tạo kế hoạch để bắt đầu theo dõi công việc của nhóm.',
                  'Create a plan to start tracking team work.',
                )}
              </span>
            </div>
          )}
        </section>

        <section
          className="leader-plans-workload"
          aria-label={t('Khối lượng công việc nhóm', 'Team workload')}
        >
          <div className="leader-plans-list-heading">
            <div>
              <span className="leader-plans-section-eyebrow">{t('PHÂN BỔ', 'DISTRIBUTION')}</span>
              <h2>{t('Khối lượng nhóm', 'Team workload')}</h2>
              <p>{t('Công việc được liên kết với kế hoạch.', 'Jobs linked to plans.')}</p>
            </div>
            <span className="leader-plans-workload-icon">
              <Users size={18} />
            </span>
          </div>
          {loading ? (
            <p className="leader-plans-empty">{t('Đang tải khối lượng…', 'Loading workload…')}</p>
          ) : workload.length ? (
            <ul className="leader-plans-workload-list">
              {workload.map((member) => {
                const completion = Math.round((member.completed / member.total) * 100)
                return (
                  <li key={member.id}>
                    <div className="leader-plans-member">
                      <span className="leader-plans-avatar" aria-hidden="true">
                        {initialsFor(member.name)}
                      </span>
                      <span className="leader-plans-member-name">{member.name}</span>
                      <strong>{member.total}</strong>
                    </div>
                    <div className="leader-plans-workload-track" aria-hidden="true">
                      <span style={{ width: `${(member.total / maxWorkload) * 100}%` }} />
                    </div>
                    <div className="leader-plans-workload-meta">
                      <span>
                        {member.completed} {t('hoàn thành', 'done')} · {completion}%
                      </span>
                      {member.overdue > 0 && (
                        <span className="is-late">
                          {member.overdue} {t('quá hạn', 'overdue')}
                        </span>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="leader-plans-empty leader-plans-workload-empty">
              <Users size={20} />
              <strong>{t('Chưa có phân công', 'No assignments yet')}</strong>
              <span>
                {t(
                  'Khối lượng sẽ hiển thị khi kế hoạch được liên kết với công việc thực tế.',
                  'Workload appears when plans are linked to actual jobs.',
                )}
              </span>
            </div>
          )}
        </section>
      </div>

      <section
        className="leader-plans-task-progress"
        aria-label={t('Tiến độ công việc', 'Task progress')}
      >
        <div className="leader-plans-list-heading">
          <div>
            <span className="leader-plans-section-eyebrow">{t('THỰC THI', 'DELIVERY')}</span>
            <h2>{t('Tiến độ công việc', 'Task progress')}</h2>
            <p>
              {t(
                'Trạng thái thực tế của các việc được gắn với kế hoạch.',
                'Actual status of jobs linked to plans.',
              )}
            </p>
          </div>
          <div
            className="leader-plans-view-toggle"
            role="group"
            aria-label={t('Cách hiển thị', 'View mode')}
          >
            <button
              type="button"
              className={taskView === 'kanban' ? 'is-active' : ''}
              aria-pressed={taskView === 'kanban'}
              onClick={() => setTaskView('kanban')}
            >
              <LayoutGrid size={15} />
              {t('Bảng', 'Board')}
            </button>
            <button
              type="button"
              className={taskView === 'table' ? 'is-active' : ''}
              aria-pressed={taskView === 'table'}
              onClick={() => setTaskView('table')}
            >
              <Table2 size={15} />
              {t('Danh sách', 'Table')}
            </button>
          </div>
        </div>
        {loading ? (
          <p className="leader-plans-empty">{t('Đang tải công việc…', 'Loading tasks…')}</p>
        ) : tasks.length ? (
          taskView === 'kanban' ? (
            <div className="leader-plans-kanban">
              {taskLanes.map((lane) => {
                const laneTasks = tasks.filter((task) => task.status === lane.status)
                return (
                  <section className={`leader-plans-lane lane-${lane.status}`} key={lane.status}>
                    <header>
                      <span className="leader-plans-lane-indicator" />
                      <h3>{lane.label}</h3>
                      <span>{laneTasks.length}</span>
                    </header>
                    <div className="leader-plans-lane-content">
                      {laneTasks.length ? (
                        laneTasks.map((task) => (
                          <TaskCard key={task.jobId} task={task} locale={locale} t={t} />
                        ))
                      ) : (
                        <p>{t('Không có công việc', 'No tasks')}</p>
                      )}
                    </div>
                  </section>
                )
              })}
            </div>
          ) : (
            <div className="leader-plans-table-wrap">
              <table className="leader-plans-table">
                <thead>
                  <tr>
                    <th>{t('Công việc', 'Task')}</th>
                    <th>{t('Người phụ trách', 'Assignee')}</th>
                    <th>{t('Kế hoạch', 'Plan')}</th>
                    <th>{t('Hạn hoàn thành', 'Due date')}</th>
                    <th>{t('Ưu tiên', 'Priority')}</th>
                    <th>{t('Trạng thái', 'Status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((task) => (
                    <TaskRow key={task.jobId} task={task} locale={locale} t={t} />
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="leader-plans-empty">
            <ClipboardList size={22} />
            <strong>{t('Chưa có công việc được liên kết', 'No linked tasks yet')}</strong>
            <span>
              {t(
                'Khi Leader gắn công việc thực tế vào kế hoạch, tiến độ sẽ xuất hiện tại đây.',
                'Actual jobs linked by the Leader will appear here.',
              )}
            </span>
          </div>
        )}
      </section>

      {history && (
        <section
          className="leader-plans-history"
          aria-label={t('Lịch sử kế hoạch', 'Plan history')}
        >
          <div className="leader-plans-list-heading">
            <div>
              <h2>{t('Lịch sử thay đổi', 'Change history')}</h2>
              <p>{history.plan.title}</p>
            </div>
            <button
              type="button"
              className="leader-plans-text-button"
              onClick={() => setHistory(null)}
            >
              {t('Đóng', 'Close')}
            </button>
          </div>
          {history.history.length ? (
            <ul>
              {history.history.map((event) => (
                <li key={event.id}>
                  <strong>{event.actorName || t('Tài khoản đã xóa', 'Deleted account')}</strong>
                  <span>{event.action}</span>
                  <time>
                    {new Date(event.createdAt).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')}
                  </time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="leader-plans-empty">
              {t('Chưa có lịch sử thay đổi.', 'No change history yet.')}
            </p>
          )}
        </section>
      )}
    </main>
  )
}

function PlanCard({
  plan,
  locale,
  canManage,
  onEdit,
  onDelete,
  onHistory,
  t,
}: {
  plan: EmployeePlanReport
  locale: string
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
  onHistory: () => void
  t: (vi: string, en: string) => string
}) {
  const status =
    plan.summary.overdue > 0
      ? { label: t('Cần chú ý', 'Needs attention'), tone: 'attention' }
      : plan.summary.total > 0 && plan.summary.completed === plan.summary.total
        ? { label: t('Hoàn thành', 'Completed'), tone: 'complete' }
        : plan.summary.inProgress > 0
          ? { label: t('Đang thực hiện', 'In progress'), tone: 'active' }
          : plan.summary.total === 0
            ? { label: t('Chưa có việc', 'No tasks'), tone: 'empty' }
            : { label: t('Sắp triển khai', 'Ready to start'), tone: 'pending' }
  const teamSize = new Set(plan.tasks.map((task) => task.assigneeId)).size
  return (
    <article className="leader-plan-card">
      <header>
        <div className="leader-plan-card-main">
          <div className="leader-plan-card-badges">
            <span className="leader-plan-period-tag">
              {plan.periodType === 'week' ? t('TUẦN', 'WEEK') : t('THÁNG', 'MONTH')}
            </span>
            <span className={`leader-plan-state state-${status.tone}`}>{status.label}</span>
          </div>
          <h3>{plan.title}</h3>
          <p className="leader-plan-card-note">
            {plan.note || t('Chưa có mô tả mục tiêu.', 'No objective details provided.')}
          </p>
        </div>
        {canManage && (
          <div className="leader-plan-actions">
            <button
              type="button"
              aria-label={t('Chỉnh sửa kế hoạch', 'Edit plan')}
              onClick={onEdit}
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              aria-label={t('Xóa kế hoạch rỗng', 'Delete empty plan')}
              onClick={onDelete}
            >
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </header>
      <div className="leader-plan-card-meta">
        <span>
          <CalendarDays size={14} />
          {displayDate(plan.periodStart, locale)} – {displayDate(plan.periodEnd, locale)}
        </span>
        <span>
          <ClipboardList size={14} />
          {plan.summary.total} {t('công việc', 'tasks')}
        </span>
        <span>
          <Users size={14} />
          {teamSize} {t('thành viên', 'members')}
        </span>
      </div>
      <div className="leader-plan-progress">
        <div>
          <span>{t('Tiến độ hoàn thành', 'Completion progress')}</span>
          <strong>
            {plan.summary.completed}/{plan.summary.total}
            <span>{plan.summary.completionRate}%</span>
          </strong>
        </div>
        <div
          className="leader-plan-progress-track"
          role="progressbar"
          aria-label={t('Tiến độ kế hoạch', 'Plan progress')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={plan.summary.completionRate}
        >
          <span style={{ width: `${plan.summary.completionRate}%` }} />
        </div>
        <div className="leader-plan-progress-stats">
          <span>
            <i className="stat-completed" />
            {plan.summary.completed} {t('hoàn thành', 'done')}
          </span>
          <span>
            <i className="stat-active" />
            {plan.summary.inProgress} {t('đang thực hiện', 'in progress')}
          </span>
          {plan.summary.overdue > 0 && (
            <span className="is-late">
              <i className="stat-overdue" />
              {plan.summary.overdue} {t('quá hạn', 'overdue')}
            </span>
          )}
        </div>
      </div>
      <footer>
        <span className="leader-plan-owner">
          <span className="leader-plans-avatar" aria-hidden="true">
            {initialsFor(plan.leaderName)}
          </span>
          <span>
            <small>{t('PHỤ TRÁCH', 'OWNER')}</small>
            <strong>{plan.leaderName}</strong>
          </span>
        </span>
        <button type="button" className="leader-plans-text-button" onClick={onHistory}>
          {t('Lịch sử', 'History')}
        </button>
      </footer>
    </article>
  )
}

function TaskCard({
  task,
  locale,
  t,
}: {
  task: EmployeeTask
  locale: string
  t: (vi: string, en: string) => string
}) {
  const overdue = isOverdue(task)
  return (
    <article className={`leader-plans-task-card ${overdue ? 'is-overdue' : ''}`}>
      <div className="leader-plans-task-card-top">
        {task.priority && (
          <span className={`leader-plan-priority priority-${task.priority}`}>
            {t(priorityNames[task.priority][0], priorityNames[task.priority][1])}
          </span>
        )}
        {overdue && <span className="leader-plans-overdue-tag">{t('Quá hạn', 'Overdue')}</span>}
      </div>
      <h4>{task.jobTitle}</h4>
      <p className="leader-plans-task-plan">{task.planTitle}</p>
      {task.reportNote && <p className="leader-plans-task-note">{task.reportNote}</p>}
      <footer>
        <span className="leader-plans-task-assignee">
          <span className="leader-plans-avatar" aria-hidden="true">
            {initialsFor(task.assigneeName)}
          </span>
          {task.assigneeName}
        </span>
        <span className={overdue ? 'is-late' : ''}>
          <Clock3 size={13} />
          {task.dueAt ? displayDate(task.dueAt, locale) : '—'}
        </span>
      </footer>
    </article>
  )
}

function TaskRow({
  task,
  locale,
  t,
}: {
  task: EmployeeTask
  locale: string
  t: (vi: string, en: string) => string
}) {
  const overdue = isOverdue(task)
  return (
    <tr className={overdue ? 'is-overdue' : ''}>
      <td>
        <strong>{task.jobTitle}</strong>
        {task.reportNote && <small>{task.reportNote}</small>}
      </td>
      <td>
        <span className="leader-plans-table-assignee">
          <span className="leader-plans-avatar" aria-hidden="true">
            {initialsFor(task.assigneeName)}
          </span>
          {task.assigneeName}
        </span>
      </td>
      <td>{task.planTitle}</td>
      <td>
        <span className={`leader-plans-table-due ${overdue ? 'is-late' : ''}`}>
          {overdue && <AlertTriangle size={13} />}
          {task.dueAt ? displayDate(task.dueAt, locale) : '—'}
        </span>
      </td>
      <td>
        {task.priority ? (
          <span className={`leader-plan-priority priority-${task.priority}`}>
            {t(priorityNames[task.priority][0], priorityNames[task.priority][1])}
          </span>
        ) : (
          '—'
        )}
      </td>
      <td>
        <span className={`leader-plan-status status-${task.status}`}>
          {t(statusNames[task.status][0], statusNames[task.status][1])}
        </span>
      </td>
    </tr>
  )
}
