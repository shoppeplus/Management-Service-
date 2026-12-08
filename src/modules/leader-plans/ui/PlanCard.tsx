import { CalendarDays, ClipboardList, Pencil, Trash2, Users } from 'lucide-react'
import { displayDate, initialsFor } from './plan-display'
import type { PlanReportView, Translate } from './plan-ui-types'

export function PlanCard({
  plan,
  locale,
  canManage,
  onEdit,
  onDelete,
  onHistory,
  t,
}: {
  plan: PlanReportView
  locale: string
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
  onHistory: () => void
  t: Translate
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
