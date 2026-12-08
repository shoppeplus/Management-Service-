import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, ClipboardList, Plus } from 'lucide-react'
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
  PlanPeriodType,
} from '../../employee-overview/types'
import { periodEndFor, periodStartFor, shiftPeriod } from '../domain'
import { ActivePlans, PlanHistory, PlanPerformance, PlanWorkload } from './PlanSummarySections'
import { PlanEditor } from './PlanEditor'
import { PlanTaskProgress } from './PlanTaskProgress'
import { dueDateForPeriod, displayDate, errorText, type AvailableJobView } from './plan-display'
import '../leader-plans.css'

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
    const currentJobs: AvailableJob[] = (editingPlan?.tasks ?? []).map((task) => ({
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
        if (active)
          setError(
            errorText(cause, t('Không tải được dữ liệu kế hoạch.', 'Unable to load plan data.')),
          )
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
        if (periodType === 'week')
          await employeeOverviewService.updatePlanJobs(editingPlan.id, jobs)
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

  const setJobSelected = (job: AvailableJobView, selected: boolean) => {
    setJobDueDates((current) => {
      const next = { ...current }
      if (selected) next[job.id] = current[job.id] ?? dueDateForPeriod(periodType, periodStart)
      else delete next[job.id]
      return next
    })
  }
  const closeEditor = () => {
    setShowEditor(false)
    setEditingPlan(null)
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

      <PlanPerformance
        loading={loading}
        periodLabel={periodLabel}
        summary={report?.summary}
        t={t}
      />
      {showEditor && canManage && (
        <PlanEditor
          editingPlan={editingPlan}
          periodType={periodType}
          title={title}
          note={note}
          parentPlanId={parentPlanId}
          parentPlans={parentPlans}
          taskChoices={taskChoices}
          jobDueDates={jobDueDates}
          periodStart={periodStart}
          periodEnd={periodEnd}
          saving={saving}
          setTitle={setTitle}
          setNote={setNote}
          setParentPlanId={setParentPlanId}
          setJobSelected={setJobSelected}
          setJobDueDates={setJobDueDates}
          onCancel={closeEditor}
          onSubmit={(event) => void savePlan(event)}
          t={t}
        />
      )}
      <div className="leader-plans-dashboard-grid">
        <ActivePlans
          loading={loading}
          plans={report?.plans ?? []}
          locale={locale}
          canManage={canManage}
          onEdit={(plan) => beginEdit(plan as EmployeePlanReport)}
          onDelete={(plan) => void deletePlan(plan as EmployeePlanReport)}
          onHistory={(plan) => void showHistory(plan as EmployeePlan)}
          t={t}
        />
        <PlanWorkload loading={loading} tasks={tasks} t={t} />
      </div>
      <PlanTaskProgress
        loading={loading}
        tasks={tasks}
        locale={locale}
        taskView={taskView}
        setTaskView={setTaskView}
        t={t}
      />
      {history && (
        <PlanHistory history={history} locale={locale} onClose={() => setHistory(null)} t={t} />
      )}
    </main>
  )
}
