import { AlertTriangle, ClipboardList, Clock3, LayoutGrid, Table2 } from 'lucide-react'
import { displayDate, initialsFor, isOverdue, priorityNames, statusNames } from './plan-display'
import type { PlanTaskView, Translate } from './plan-ui-types'

function TaskCard({ task, locale, t }: { task: PlanTaskView; locale: string; t: Translate }) {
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

function TaskRow({ task, locale, t }: { task: PlanTaskView; locale: string; t: Translate }) {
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

export function PlanTaskProgress({
  loading,
  tasks,
  locale,
  taskView,
  setTaskView,
  t,
}: {
  loading: boolean
  tasks: PlanTaskView[]
  locale: string
  taskView: 'kanban' | 'table'
  setTaskView: (view: 'kanban' | 'table') => void
  t: Translate
}) {
  return (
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
            {(
              [
                ['pending', t('Chờ xử lý', 'To do')],
                ['in_progress', t('Đang thực hiện', 'In progress')],
                ['completed', t('Hoàn thành', 'Completed')],
                ['failed', t('Cần xử lý', 'Needs attention')],
              ] as const
            ).map(([status, label]) => {
              const laneTasks = tasks.filter((task) => task.status === status)
              return (
                <section className={`leader-plans-lane lane-${status}`} key={status}>
                  <header>
                    <span className="leader-plans-lane-indicator" />
                    <h3>{label}</h3>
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
  )
}
