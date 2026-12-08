import {
  AlertTriangle,
  Activity,
  BarChart3,
  Briefcase,
  CheckCircle2,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import TeamScopeManager from '../TeamScopeManager'
import TikTokShopAssignmentManager from '../../../../components/TikTokShopAssignmentManager'
import type { TeamJobsPageViewState } from './useTeamJobsPageModel'
import { renderTeamJobsPanel } from './renderTeamJobsPanel'
import { renderTeamJobsPanelSection } from './renderTeamJobsPanelSection'

export function renderTeamJobsPage(model: TeamJobsPageViewState) {
  const {
    t,
    access,
    isLive,
    tier,
    allowTeamManage,
    allowTeamRead,
    allowJobAssign,
    scope,
    tenantUsers,
    assignments,
    loading,
    error,
    notice,
    loadData,
    assignableShopUsers,
    summary,
    handleSignOut,
  } = model
  return (
    <main className="team-jobs-page space-y-6" aria-label={t('Nhóm & Công việc', 'Team & Jobs')}>
      <header className="team-jobs-header flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="team-jobs-tier inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-600">
            <ShieldCheck size={14} />
            <span>
              {tier} · {access.role}
            </span>
          </div>
          <h1 className="team-jobs-title text-2xl font-bold text-slate-900">
            {t('Phân nhóm & Quản lý công việc', 'Team Hierarchy & Work Jobs')}
          </h1>
          <p className="team-jobs-description text-sm text-slate-600">
            {t(
              'Điều phối phạm vi dữ liệu F0/F1/F2, danh mục sản phẩm và tiến độ thực thi công việc.',
              'Manage F0/F1/F2 team scopes, product categories, and job execution.',
            )}
          </p>
        </div>
        <div className="team-jobs-actions flex flex-wrap items-center gap-2">
          {isLive ? (
            <>
              {allowTeamManage && (
                <Link
                  to="/admin/team"
                  className="team-jobs-primary-action inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  <Users size={15} />
                  {t('Tạo / Quản lý tài khoản F1, F2', 'Create / Manage F1 & F2 Accounts')}
                </Link>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={() => void loadData()}
                className="team-jobs-secondary-action inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                {t('Làm mới', 'Refresh')}
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="team-jobs-danger-action inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100"
              >
                <LogOut size={15} />
                {t('Đăng xuất / Đổi tài khoản', 'Sign out / Switch account')}
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="team-jobs-primary-action inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <LogIn size={15} />
              {t('Trang đăng nhập (/login)', 'Go to Login (/login)')}
            </Link>
          )}
        </div>
      </header>

      {!isLive && (
        <div className="team-jobs-warning rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          {t(
            'Chức năng phân nhóm và công việc theo RBAC yêu cầu kết nối Live API Mode.',
            'RBAC team hierarchy and work jobs require Live API Mode.',
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="team-jobs-alert flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="team-jobs-notice flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {scope && !scope.isTenantWide && (
        <section className="team-jobs-scope-notice rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <strong className="text-slate-800">
            {t('Danh mục sản phẩm được giao:', 'Assigned product categories:')}
          </strong>{' '}
          <span className="text-slate-600">
            {scope.categories.length > 0
              ? scope.categories.join(', ')
              : t('Chưa có danh mục nào', 'None assigned')}
          </span>
        </section>
      )}

      <section
        className="team-jobs-metrics grid grid-cols-2 md:grid-cols-5 gap-3"
        aria-label={t('Tổng quan công việc', 'Job metrics')}
      >
        <article className="team-jobs-metric team-jobs-metric-total">
          <span className="team-jobs-metric-icon">
            <Briefcase size={16} />
          </span>
          <div className="team-jobs-metric-label">{t('Tổng công việc', 'Total')}</div>
          <strong>{summary.total}</strong>
        </article>
        <article className="team-jobs-metric team-jobs-metric-pending">
          <span className="team-jobs-metric-icon">
            <RefreshCw size={16} />
          </span>
          <div className="team-jobs-metric-label">{t('Chờ xử lý', 'Pending')}</div>
          <strong>{summary.pending}</strong>
        </article>
        <article className="team-jobs-metric team-jobs-metric-progress">
          <span className="team-jobs-metric-icon">
            <Activity size={16} />
          </span>
          <div className="team-jobs-metric-label">{t('Đang thực hiện', 'In Progress')}</div>
          <strong>{summary.inProgress}</strong>
        </article>
        <article className="team-jobs-metric team-jobs-metric-completed">
          <span className="team-jobs-metric-icon">
            <CheckCircle2 size={16} />
          </span>
          <div className="team-jobs-metric-label">{t('Hoàn thành', 'Completed')}</div>
          <strong>{summary.completed}</strong>
        </article>
        <article className="team-jobs-metric team-jobs-metric-rate">
          <span className="team-jobs-metric-icon">
            <BarChart3 size={16} />
          </span>
          <div className="team-jobs-metric-label">{t('Tỷ lệ xong', 'Completion')}</div>
          <strong>{summary.completionRate}%</strong>
          <span
            className="team-jobs-progress-track"
            role="progressbar"
            aria-label={t('Tỷ lệ hoàn thành', 'Completion rate')}
            aria-valuenow={summary.completionRate}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${summary.completionRate}%` }} />
          </span>
        </article>
      </section>

      {allowTeamManage && isLive && <TeamScopeManager users={tenantUsers} onChanged={loadData} />}
      {isLive && (allowTeamManage || tier === 'F1') && (
        <TikTokShopAssignmentManager users={assignableShopUsers} />
      )}

      {!allowTeamManage && allowTeamRead && assignments.length > 0 && (
        <section className="team-assignment-panel">
          <header className="team-assignment-heading">
            <span className="team-assignment-heading-icon">
              <Users size={17} />
            </span>
            <h2>{t('Danh sách phân công nhóm', 'Team Assignments')}</h2>
            <span className="team-assignment-count">
              {assignments.length} {t('thành viên', 'members')}
            </span>
          </header>
          <div className="team-assignment-table-wrap">
            <table className="team-assignment-table">
              <thead>
                <tr className="border-b text-slate-500">
                  <th scope="col">{t('Nhân viên (F2)', 'Member (F2)')}</th>
                  <th scope="col">{t('Vai trò', 'Role')}</th>
                  <th scope="col">{t('Trưởng nhóm (F1)', 'Leader (F1)')}</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((item) => (
                  <tr key={item.id}>
                    <td className="team-assignment-member">{item.userName}</td>
                    <td>
                      <span className="team-assignment-role">{item.userRole}</span>
                    </td>
                    <td className="team-assignment-leader">{item.leaderName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {allowJobAssign && isLive && renderTeamJobsPanel(model)}

      {renderTeamJobsPanelSection(model)}
    </main>
  )
}
