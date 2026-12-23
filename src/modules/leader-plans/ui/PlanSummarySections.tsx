import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  CircleDot,
  ClipboardList,
  Users,
} from 'lucide-react'
import { initialsFor, isOverdue } from './plan-display'
import { PlanCard } from './PlanCard'
import type {
  PlanHistoryTarget,
  PlanHistoryView,
  PlanReportView,
  PlanTaskView,
  Translate,
} from './plan-ui-types'
import { LP, PLAN_KPI_TONES, type PlanKpiTone } from './classes'

type PlanSummary = PlanReportView['summary']

export function PlanPerformance({
  loading,
  periodLabel,
  summary,
  t,
}: {
  loading: boolean
  periodLabel: string
  summary?: PlanSummary
  t: Translate
}) {
  const metrics: Array<{
    label: string
    value: number
    detail: string
    icon: typeof ClipboardList
    tone: PlanKpiTone
  }> = [
    {
      label: t('Tổng công việc', 'Total tasks'),
      value: summary?.total ?? 0,
      detail: t('Được liên kết kế hoạch', 'Linked to plans'),
      icon: ClipboardList,
      tone: 'neutral',
    },
    {
      label: t('Hoàn thành', 'Completed'),
      value: summary?.completed ?? 0,
      detail: `${summary?.completionRate ?? 0}% ${t('tỷ lệ hoàn thành', 'completion rate')}`,
      icon: CheckCircle2,
      tone: 'success',
    },
    {
      label: t('Đang thực hiện', 'In progress'),
      value: summary?.inProgress ?? 0,
      detail: t('Đang được xử lý', 'Currently underway'),
      icon: CircleDot,
      tone: 'active',
    },
    {
      label: t('Quá hạn', 'Overdue'),
      value: summary?.overdue ?? 0,
      detail: t('Cần được theo dõi', 'Needs attention'),
      icon: AlertTriangle,
      tone: 'warning',
    },
  ]
  return (
    <section className="min-w-0" aria-label={t('Tổng quan hiệu suất', 'Performance overview')}>
      <div className={LP.sectionHeading}>
        <div>
          <span className={LP.eyebrow}>{t('TỔNG QUAN', 'OVERVIEW')}</span>
          <h2>{t('Hiệu suất kỳ này', 'Period performance')}</h2>
        </div>
        <span className={LP.periodCaption}>{periodLabel}</span>
      </div>
      <div className={LP.kpis}>
        {metrics.map(({ label, value, detail, icon: Icon, tone }) => (
          <article key={label} className={LP.kpi}>
            <div className={LP.kpiTop}>
              <span>{label}</span>
              <span className={`${LP.kpiIcon} ${PLAN_KPI_TONES[tone]}`}>
                <Icon size={17} />
              </span>
            </div>
            <strong>{loading ? '—' : value}</strong>
            <small>{loading ? ' ' : detail}</small>
          </article>
        ))}
      </div>
    </section>
  )
}

export function ActivePlans({
  loading,
  plans,
  locale,
  canManage,
  onEdit,
  onDelete,
  onHistory,
  t,
}: {
  loading: boolean
  plans: PlanReportView[]
  locale: string
  canManage: boolean
  onEdit: (plan: PlanReportView) => void
  onDelete: (plan: PlanReportView) => void
  onHistory: (plan: PlanHistoryTarget) => void
  t: Translate
}) {
  return (
    <section className={LP.surface} aria-label={t('Kế hoạch đang hoạt động', 'Active plans')}>
      <div className={LP.sectionHeading}>
        <div>
          <span className={LP.eyebrow}>{t('MỤC TIÊU', 'OBJECTIVES')}</span>
          <h2>{t('Kế hoạch đang hoạt động', 'Active plans')}</h2>
          <p>
            {t(
              'Mục tiêu và tiến độ trong kỳ đã chọn.',
              'Goals and progress for the selected period.',
            )}
          </p>
        </div>
        <span className={LP.countBadge}>
          {plans.length} {t('kế hoạch', 'plans')}
        </span>
      </div>
      {loading ? (
        <p className={LP.empty}>{t('Đang tải kế hoạch…', 'Loading plans…')}</p>
      ) : plans.length ? (
        <div className={LP.cards}>
          {plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              locale={locale}
              canManage={canManage}
              onEdit={() => onEdit(plan)}
              onDelete={() => onDelete(plan)}
              onHistory={() => onHistory(plan)}
              t={t}
            />
          ))}
        </div>
      ) : (
        <div className={LP.empty}>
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
  )
}

export function PlanWorkload({
  loading,
  tasks,
  t,
}: {
  loading: boolean
  tasks: (PlanTaskView & { planTitle: string })[]
  t: Translate
}) {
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
  const workload = [...members.values()].sort(
    (left, right) => right.total - left.total || left.name.localeCompare(right.name),
  )
  const maxWorkload = Math.max(0, ...workload.map((member) => member.total))
  return (
    <section className={LP.surface} aria-label={t('Khối lượng công việc nhóm', 'Team workload')}>
      <div className={LP.sectionHeading}>
        <div>
          <span className={LP.eyebrow}>{t('PHÂN BỔ', 'DISTRIBUTION')}</span>
          <h2>{t('Khối lượng nhóm', 'Team workload')}</h2>
          <p>{t('Công việc được liên kết với kế hoạch.', 'Jobs linked to plans.')}</p>
        </div>
        <span className={LP.workloadIcon}>
          <Users size={18} />
        </span>
      </div>
      {loading ? (
        <p className={LP.empty}>{t('Đang tải khối lượng…', 'Loading workload…')}</p>
      ) : workload.length ? (
        <ul className={LP.workloadList}>
          {workload.map((member) => {
            const completion = Math.round((member.completed / member.total) * 100)
            return (
              <li key={member.id}>
                <div className={LP.memberRow}>
                  <span className={LP.avatar} aria-hidden="true">
                    {initialsFor(member.name)}
                  </span>
                  <span className={LP.memberName}>{member.name}</span>
                  <strong>{member.total}</strong>
                </div>
                <div className={LP.workloadTrack} aria-hidden="true">
                  <span style={{ width: `${(member.total / maxWorkload) * 100}%` }} />
                </div>
                <div className={LP.workloadMeta}>
                  <span>
                    {member.completed} {t('hoàn thành', 'done')} · {completion}%
                  </span>
                  {member.overdue > 0 && (
                    <span className="text-[#a85e47]">
                      {member.overdue} {t('quá hạn', 'overdue')}
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className={LP.workloadEmpty}>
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
  )
}

export function PlanHistory({
  history,
  locale,
  onClose,
  t,
}: {
  history: PlanHistoryView
  locale: string
  onClose: () => void
  t: Translate
}) {
  return (
    <section className={LP.history} aria-label={t('Lịch sử kế hoạch', 'Plan history')}>
      <div className={LP.sectionHeading}>
        <div>
          <h2>{t('Lịch sử thay đổi', 'Change history')}</h2>
          <p>{history.plan.title}</p>
        </div>
        <button type="button" className={LP.textBtn} onClick={onClose}>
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
        <p className={LP.empty}>{t('Chưa có lịch sử thay đổi.', 'No change history yet.')}</p>
      )}
    </section>
  )
}
