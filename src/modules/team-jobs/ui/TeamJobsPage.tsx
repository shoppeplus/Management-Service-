import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import TeamScopeManager from '../../../components/TeamScopeManager'
import { useI18n } from '../../../i18n'
import { useAppAccess } from '../../../lib/access'
import { PRODUCT_CATEGORY_TREE } from '../../../lib/productCategories'
import { APP_MODE } from '../../../services/inboxService'
import {
  ALL_JOB_STATUSES,
  allowedNextJobStatuses,
  canAssignJobs,
  canManageTeam,
  filterJobs,
  hierarchyTierForRole,
  summarizeJobs,
} from '../domain'
import { teamJobsService } from '../service'
import type { JobStatus, TeamAssignment, TenantUserOption, UserDataScope, WorkJob } from '../types'

const STATUS_LABELS: Record<JobStatus, { vi: string; en: string }> = {
  pending: { vi: 'Chờ xử lý', en: 'Pending' },
  in_progress: { vi: 'Đang thực hiện', en: 'In Progress' },
  completed: { vi: 'Hoàn thành', en: 'Completed' },
  failed: { vi: 'Thất bại', en: 'Failed' },
}

export default function TeamJobsPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const access = useAppAccess()
  const isLive = APP_MODE === 'live'
  const tier = hierarchyTierForRole(access.role)
  const allowTeamManage = canManageTeam(access.permissions)
  const allowTeamRead = access.permissions.includes('team.read')
  const allowJobAssign = canAssignJobs(access.permissions)
  const allowJobExecute = access.permissions.includes('jobs.execute')

  const [scope, setScope] = useState<UserDataScope | null>(null)
  const [tenantUsers, setTenantUsers] = useState<TenantUserOption[]>([])
  const [assignments, setAssignments] = useState<TeamAssignment[]>([])
  const [jobs, setJobs] = useState<WorkJob[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [statusFilter, setStatusFilter] = useState<JobStatus | 'all'>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const [jobTitle, setJobTitle] = useState('')
  const [jobCategory, setJobCategory] = useState('')
  const [jobAssigneeId, setJobAssigneeId] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [reportDrafts, setReportDrafts] = useState<Record<string, string>>({})

  const loadData = useCallback(async () => {
    if (!isLive) return
    setLoading(true)
    setError('')
    try {
      const [loadedScope, loadedJobs, loadedAssignments, loadedUsers] = await Promise.all([
        teamJobsService.getMyScope(),
        access.permissions.includes('jobs.read') ? teamJobsService.listJobs() : Promise.resolve([]),
        allowTeamRead ? teamJobsService.listAssignments() : Promise.resolve([]),
        allowTeamManage ? teamJobsService.listTenantUsers() : Promise.resolve([]),
      ])
      setScope(loadedScope)
      setJobs(loadedJobs)
      setAssignments(loadedAssignments)
      setTenantUsers(loadedUsers)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể tải dữ liệu nhóm và công việc.', 'Unable to load team and job data.'),
      )
    } finally {
      setLoading(false)
    }
  }, [access.permissions, allowTeamManage, allowTeamRead, isLive, t])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const assignableJobUsers = useMemo(() => {
    if (allowTeamManage) {
      return tenantUsers
        .filter((user) => user.active)
        .map((user) => ({
          id: user.id,
          label: `${user.name} (${user.email ?? user.role}) · ${hierarchyTierForRole(user.role)}`,
        }))
    }
    return assignments
      .filter((item) => item.userActive)
      .map((item) => ({
        id: item.userId,
        label: `${item.userName} (${item.userRole}) · F2`,
      }))
  }, [allowTeamManage, assignments, tenantUsers])

  const summary = useMemo(() => summarizeJobs(jobs), [jobs])
  const visibleJobs = useMemo(
    () => filterJobs(jobs, { status: statusFilter, query: searchQuery }),
    [jobs, searchQuery, statusFilter],
  )

  const handleCreateJob = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await teamJobsService.createJob({
        title: jobTitle.trim(),
        category: jobCategory.trim(),
        assigneeId: jobAssigneeId.trim(),
        description: jobDescription.trim(),
      })
      setJobTitle('')
      setJobCategory('')
      setJobAssigneeId('')
      setJobDescription('')
      setNotice(t('Đã tạo và giao công việc mới.', 'Job assigned successfully.'))
      await loadData()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('Không thể giao công việc.', 'Failed.'))
    }
  }

  const handleStatusChange = async (job: WorkJob, nextStatus: JobStatus) => {
    setError('')
    setNotice('')
    try {
      await teamJobsService.updateJobStatus(job.id, {
        status: nextStatus,
        reportNote: reportDrafts[job.id] ?? job.reportNote,
      })
      setNotice(t('Đã cập nhật trạng thái công việc.', 'Job status updated.'))
      await loadData()
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t('Không thể cập nhật trạng thái.', 'Failed.'),
      )
    }
  }

  const handleSignOut = async () => {
    setError('')
    try {
      await teamJobsService.logout()
      navigate('/login', { replace: true, state: { from: '/team-jobs' } })
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t('Không thể đăng xuất.', 'Sign out failed.'),
      )
    }
  }

  return (
    <main
      className="p-6 max-w-6xl mx-auto space-y-6"
      aria-label={t('Nhóm & Công việc', 'Team & Jobs')}
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-600">
            <ShieldCheck size={14} />
            <span>
              {tier} · {access.role}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t('Phân nhóm & Quản lý công việc', 'Team Hierarchy & Work Jobs')}
          </h1>
          <p className="text-sm text-slate-600">
            {t(
              'Điều phối phạm vi dữ liệu F0/F1/F2, danh mục sản phẩm và tiến độ thực thi công việc.',
              'Manage F0/F1/F2 team scopes, product categories, and job execution.',
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isLive ? (
            <>
              {allowTeamManage && (
                <Link
                  to="/admin/team"
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  <Users size={15} />
                  {t('Tạo / Quản lý tài khoản F1, F2', 'Create / Manage F1 & F2 Accounts')}
                </Link>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={() => void loadData()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                {t('Làm mới', 'Refresh')}
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100"
              >
                <LogOut size={15} />
                {t('Đăng xuất / Đổi tài khoản', 'Sign out / Switch account')}
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <LogIn size={15} />
              {t('Trang đăng nhập (/login)', 'Go to Login (/login)')}
            </Link>
          )}
        </div>
      </header>

      {!isLive && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          {t(
            'Chức năng phân nhóm và công việc theo RBAC yêu cầu kết nối Live API Mode.',
            'RBAC team hierarchy and work jobs require Live API Mode.',
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {scope && !scope.isTenantWide && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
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
        className="grid grid-cols-2 md:grid-cols-5 gap-3"
        aria-label={t('Tổng quan công việc', 'Job metrics')}
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">{t('Tổng công việc', 'Total')}</div>
          <div className="text-2xl font-bold text-slate-900">{summary.total}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">{t('Chờ xử lý', 'Pending')}</div>
          <div className="text-2xl font-bold text-amber-600">{summary.pending}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">{t('Đang thực hiện', 'In Progress')}</div>
          <div className="text-2xl font-bold text-blue-600">{summary.inProgress}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">{t('Hoàn thành', 'Completed')}</div>
          <div className="text-2xl font-bold text-emerald-600">{summary.completed}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">{t('Tỷ lệ xong', 'Completion')}</div>
          <div className="text-2xl font-bold text-indigo-600">{summary.completionRate}%</div>
        </div>
      </section>

      {allowTeamManage && isLive && <TeamScopeManager users={tenantUsers} onChanged={loadData} />}

      {!allowTeamManage && allowTeamRead && assignments.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h2 className="font-semibold text-slate-900">
            {t('Danh sách phân công nhóm', 'Team Assignments')}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-slate-500">
                  <th className="py-2">{t('Nhân viên (F2)', 'Member (F2)')}</th>
                  <th className="py-2">{t('Vai trò', 'Role')}</th>
                  <th className="py-2">{t('Trưởng nhóm (F1)', 'Leader (F1)')}</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((item) => (
                  <tr key={item.id} className="border-b last:border-0">
                    <td className="py-2 font-medium text-slate-900">{item.userName}</td>
                    <td className="py-2 text-slate-600">{item.userRole}</td>
                    <td className="py-2 text-slate-700">{item.leaderName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {allowJobAssign && isLive && (
        <form
          onSubmit={(event) => void handleCreateJob(event)}
          className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
        >
          <h2 className="flex items-center gap-2 font-semibold text-slate-900">
            <Briefcase size={16} />
            {t('Tạo & đẩy công việc (Job Assignment)', 'Create & Assign Job')}
          </h2>
          <div className="grid md:grid-cols-3 gap-3">
            <input
              required
              value={jobTitle}
              onChange={(event) => setJobTitle(event.target.value)}
              placeholder={t('Tiêu đề công việc', 'Job title')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              required
              value={jobAssigneeId}
              onChange={(event) => setJobAssigneeId(event.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">{t('-- Chọn người nhận việc --', '-- Select Assignee --')}</option>
              {assignableJobUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.label}
                </option>
              ))}
            </select>
            <select
              value={jobCategory}
              onChange={(event) => setJobCategory(event.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">
                {t('-- Chọn ngành hàng (tùy chọn) --', '-- Select Category (optional) --')}
              </option>
              {(tier === 'F0'
                ? PRODUCT_CATEGORY_TREE.map((cat) => cat.name)
                : (scope?.categories ?? [])
              ).map((categoryName) => (
                <option key={categoryName} value={categoryName}>
                  {categoryName}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={2}
            value={jobDescription}
            onChange={(event) => setJobDescription(event.target.value)}
            placeholder={t('Mô tả chi tiết nhiệm vụ', 'Task details')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            {t('Giao công việc', 'Assign Job')}
          </button>
        </form>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-900">{t('Danh sách công việc', 'Work Jobs')}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t('Tìm theo tiêu đề, danh mục...', 'Search jobs...')}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as JobStatus | 'all')}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="all">{t('Tất cả trạng thái', 'All statuses')}</option>
              {ALL_JOB_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {t(STATUS_LABELS[status].vi, STATUS_LABELS[status].en)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3">
          {visibleJobs.map((job) => {
            const nextStatuses = allowedNextJobStatuses(job.status, tier === 'F0')
            return (
              <article key={job.id} className="rounded-lg border border-slate-200 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-slate-900">{job.title}</h3>
                    <p className="text-xs text-slate-500">
                      {t('Người nhận:', 'Assignee:')} {job.assigneeName ?? job.assigneeId}
                      {job.category ? ` · ${job.category}` : ''}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    {t(STATUS_LABELS[job.status].vi, STATUS_LABELS[job.status].en)}
                  </span>
                </div>
                {job.description && <p className="text-sm text-slate-700">{job.description}</p>}
                {allowJobExecute && isLive && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <input
                      value={reportDrafts[job.id] ?? job.reportNote}
                      onChange={(event) =>
                        setReportDrafts((prev) => ({ ...prev, [job.id]: event.target.value }))
                      }
                      placeholder={t(
                        'Ghi chú báo cáo kết quả...',
                        'Progress / completion report...',
                      )}
                      className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                    <select
                      aria-label={t('Cập nhật trạng thái', 'Update status')}
                      value={job.status}
                      onChange={(event) =>
                        void handleStatusChange(job, event.target.value as JobStatus)
                      }
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    >
                      {nextStatuses.map((status) => (
                        <option key={status} value={status}>
                          {t(STATUS_LABELS[status].vi, STATUS_LABELS[status].en)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </article>
            )
          })}
          {visibleJobs.length === 0 && (
            <p className="text-sm text-slate-500">
              {t('Chưa có công việc nào trong phạm vi hiển thị.', 'No jobs in your current scope.')}
            </p>
          )}
        </div>
      </section>
    </main>
  )
}
