import { ArrowLeft, ArrowRight, CalendarDays, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { EmployeeOverviewPanelViewState } from './useEmployeeOverviewPanelModel'
import { renderEmployeeOverviewPlanForm } from './renderEmployeeOverviewPlanForm'
import { statusLabels } from './employeeLabels'
import { displayDate } from './employeeLabels'
import { roleLabel } from './employeeLabels'
import { EmployeeRow } from './EmployeeRow'
import { FragmentGroup } from './FragmentGroup'

export function renderEmployeeOverviewHeader(model: EmployeeOverviewPanelViewState) {
  const {
    compact,
    backHref,
    t,
    locale,
    canManagePlans,
    viewMode,
    periodType,
    overview,
    selectedEmployeeId,
    setSelectedEmployeeId,
    detail,
    setDetail,
    loading,
    error,
    notice,
    periodLabel,
    allEmployees,
    selectedEmployee,
    reload,
    selectEmployee,
    changeViewMode,
    changePeriodType,
    changePeriod,
    title,
  } = model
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

      {!compact && canManagePlans && viewMode === 'plan' && renderEmployeeOverviewPlanForm(model)}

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
