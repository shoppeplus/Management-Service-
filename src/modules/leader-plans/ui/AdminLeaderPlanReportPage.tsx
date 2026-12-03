import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, ClipboardCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../../i18n'
import { employeeOverviewService } from '../../employee-overview/service'
import type {
  EmployeePlanReport,
  EmployeePlanReportData,
  PlanPeriodType,
} from '../../employee-overview/types'
import { periodEndFor, periodStartFor, shiftPeriod } from '../domain'
import '../leader-plans.css'

function displayDate(value: string, locale: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString(
    locale === 'vi' ? 'vi-VN' : 'en-GB',
    { day: '2-digit', month: 'short', year: 'numeric' },
  )
}

const priorityNames: Record<string, [string, string]> = {
  low: ['Thấp', 'Low'],
  normal: ['Thường', 'Normal'],
  high: ['Cao', 'High'],
  urgent: ['Khẩn cấp', 'Urgent'],
}

export default function AdminLeaderPlanReportPage() {
  const { t, locale } = useI18n()
  const [periodType, setPeriodType] = useState<PlanPeriodType>('week')
  const [periodStart, setPeriodStart] = useState(() => periodStartFor('week'))
  const [report, setReport] = useState<EmployeePlanReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadToken, setReloadToken] = useState(0)
  const periodEnd = periodEndFor(periodType, periodStart)
  const periodLabel =
    periodType === 'week'
      ? `${displayDate(periodStart, locale)} – ${displayDate(periodEnd, locale)}`
      : displayDate(periodStart, locale)

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void employeeOverviewService
      .getPlanReport(periodType, periodStart)
      .then((result) => {
        if (active) setReport(result)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : t('Không tải được báo cáo kế hoạch.', 'Unable to load plan report.'),
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [periodStart, periodType, reloadToken, t])

  const changePeriodType = (nextType: PlanPeriodType) => {
    setPeriodType(nextType)
    setPeriodStart(periodStartFor(nextType))
  }

  return (
    <main className="leader-plans-page admin-leader-plan-reports">
      <header className="leader-plans-header">
        <div>
          <span className="leader-plans-eyebrow">{t('BÁO CÁO QUẢN TRỊ', 'ADMIN REPORTING')}</span>
          <h1>{t('Báo cáo kế hoạch Leader', 'Leader plan reports')}</h1>
          <p>
            {t(
              'Theo dõi tiến độ và kết quả từ công việc thực tế. Trang này chỉ có quyền xem.',
              'Review progress and outcomes from actual jobs. This page is read-only.',
            )}
          </p>
        </div>
        <Link className="leader-plans-secondary-link" to="/admin">
          <ArrowLeft size={16} />
          {t('Quản trị', 'Admin')}
        </Link>
      </header>

      <section className="leader-plans-toolbar" aria-label={t('Bộ lọc báo cáo', 'Report filters')}>
        <div className="leader-plans-period-toggle" role="group">
          {(['week', 'month'] as const).map((type) => (
            <button
              type="button"
              key={type}
              aria-pressed={periodType === type}
              className={periodType === type ? 'is-active' : ''}
              onClick={() => changePeriodType(type)}
            >
              {type === 'week' ? t('Theo tuần', 'Weekly') : t('Theo tháng', 'Monthly')}
            </button>
          ))}
        </div>
        <div className="leader-plans-period-nav">
          <button
            type="button"
            aria-label={t('Kỳ trước', 'Previous period')}
            onClick={() => setPeriodStart((current) => shiftPeriod(periodType, current, -1))}
          >
            <ArrowLeft size={16} />
          </button>
          <span>
            <CalendarDays size={16} />
            {periodLabel}
          </span>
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
        <div className="leader-plans-alert" role="alert">
          <span>{error}</span>
          <button type="button" onClick={reload}>
            {t('Thử lại', 'Retry')}
          </button>
        </div>
      )}

      <section className="leader-plans-kpis" aria-label={t('Kết quả kỳ báo cáo', 'Period results')}>
        {[
          [t('Công việc trong kế hoạch', 'Planned jobs'), report?.summary.total ?? 0],
          [t('Đã hoàn thành', 'Completed'), report?.summary.completed ?? 0],
          [t('Chưa hoàn thành', 'Not completed'), report?.summary.notCompleted ?? 0],
          [t('Quá hạn', 'Overdue'), report?.summary.overdue ?? 0],
        ].map(([label, value]) => (
          <article key={String(label)} className="leader-plans-kpi">
            <span>{label}</span>
            <strong>{loading ? '—' : value}</strong>
          </article>
        ))}
      </section>

      <section className="leader-plans-list">
        <div className="leader-plans-list-heading">
          <div>
            <h2>{t('Kế hoạch và kết quả thực tế', 'Plans and actual results')}</h2>
            <p>
              {t(
                'Số liệu được tổng hợp từ công việc liên kết trong hệ thống.',
                'Metrics are aggregated from linked system jobs.',
              )}
            </p>
          </div>
          <span>
            {report?.plans.length ?? 0} {t('kế hoạch', 'plans')}
          </span>
        </div>
        {loading ? (
          <p className="leader-plans-empty">{t('Đang tải báo cáo…', 'Loading report…')}</p>
        ) : report?.plans.length ? (
          <div className="leader-plans-cards">
            {report.plans.map((plan) => (
              <ReportPlanCard key={plan.id} plan={plan} locale={locale} t={t} />
            ))}
          </div>
        ) : (
          <div className="leader-plans-empty">
            <ClipboardCheck size={22} />
            <strong>{t('Không có kế hoạch trong kỳ này', 'No plans for this period')}</strong>
            <span>
              {t(
                'Chưa có dữ liệu kế hoạch để báo cáo.',
                'There is no plan data to report for this period.',
              )}
            </span>
          </div>
        )}
      </section>
    </main>
  )
}

function ReportPlanCard({
  plan,
  locale,
  t,
}: {
  plan: EmployeePlanReport
  locale: string
  t: (vi: string, en: string) => string
}) {
  return (
    <article className="leader-plan-card">
      <header>
        <div>
          <span className="leader-plan-period-tag">
            {plan.periodType === 'week' ? t('TUẦN', 'WEEK') : t('THÁNG', 'MONTH')}
          </span>
          <h3>{plan.title}</h3>
          <p>
            {displayDate(plan.periodStart, locale)} – {displayDate(plan.periodEnd, locale)}
          </p>
        </div>
        <span className="leader-plan-leader-name">{plan.leaderName}</span>
      </header>
      {plan.note && <p className="leader-plan-note">{plan.note}</p>}
      <div className="leader-plan-progress">
        <div>
          <span>{t('Tỷ lệ hoàn thành', 'Completion rate')}</span>
          <strong>{plan.summary.completionRate}%</strong>
        </div>
        <div className="leader-plan-progress-track">
          <span style={{ width: `${plan.summary.completionRate}%` }} />
        </div>
        <small>
          {t(
            `${plan.summary.completed} / ${plan.summary.total} công việc hoàn thành · ${plan.summary.overdue} quá hạn`,
            `${plan.summary.completed} / ${plan.summary.total} jobs completed · ${plan.summary.overdue} overdue`,
          )}
        </small>
      </div>
      {plan.tasks.length ? (
        <div className="leader-plan-task-list">
          {plan.tasks.map((task) => (
            <div className="leader-plan-task" key={`${plan.id}-${task.jobId}`}>
              <div>
                <strong>{task.jobTitle}</strong>
                <span>{task.assigneeName}</span>
                {task.reportNote && <p>{task.reportNote}</p>}
              </div>
              <div className="leader-plan-task-meta">
                {task.priority && (
                  <span className={`leader-plan-priority priority-${task.priority}`}>
                    {t(priorityNames[task.priority][0], priorityNames[task.priority][1])}
                  </span>
                )}
                <span className={`leader-plan-status status-${task.status}`}>
                  {task.status === 'completed'
                    ? t('Hoàn thành', 'Completed')
                    : task.status === 'in_progress'
                      ? t('Đang thực hiện', 'In progress')
                      : task.status === 'failed'
                        ? t('Thất bại', 'Failed')
                        : t('Chờ xử lý', 'Pending')}
                </span>
                <span>{task.dueAt ? displayDate(task.dueAt, locale) : '—'}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="leader-plan-empty-tasks">
          {t('Chưa có công việc thực tế được liên kết.', 'No actual jobs are linked yet.')}
        </p>
      )}
    </article>
  )
}
