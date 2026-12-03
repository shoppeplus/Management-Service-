import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowLeft,
  BriefcaseBusiness,
  ChartColumn,
  Check,
  CheckCircle2,
  Clock3,
  KeyRound,
  LockKeyhole,
  Mail,
  Pencil,
  RefreshCw,
  ShieldCheck,
  UnlockKeyhole,
  UserRound,
  Users,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useI18n } from '../../../i18n'
import { inventoryService } from '../../inventory/service'
import type {
  InventoryAccountActivity,
  InventoryAccountSession,
  InventoryAccountUser,
} from '../../inventory/service'
import { teamJobsService } from '../../team-jobs/service'
import type { ProductScopeEntry, TeamAssignment } from '../../team-jobs/types'
import PerformanceAnalytics from './PerformanceAnalytics'
import { periodStartFor } from '../domain'
import { employeeOverviewService } from '../service'
import type { EmployeeDetail, EmployeeJobStatus } from '../types'
import '../employee-overview.css'

type ProfileTab = 'overview' | 'work' | 'performance' | 'access' | 'activity'

interface ProfileData {
  user: InventoryAccountUser
  session: InventoryAccountSession
  detail: EmployeeDetail
  activities: InventoryAccountActivity[]
  assignments: TeamAssignment[]
  scopes: ProductScopeEntry[]
  permissionCatalog: { permissions: string[]; defaults: Record<string, string[]> }
}

const roleLabels: Record<string, [string, string]> = {
  owner: ['Chủ doanh nghiệp', 'Business owner'],
  admin: ['Quản trị viên', 'Administrator'],
  manager: ['Quản lý', 'Manager'],
  accountant: ['Kế toán', 'Accountant'],
  staff: ['Nhân viên', 'Staff'],
  receiver: ['Nhân viên nhập kho', 'Receiving operator'],
  issuer: ['Nhân viên xuất kho', 'Issuing operator'],
  counter: ['Nhân viên kiểm kê', 'Stock counter'],
  approver: ['Người phê duyệt', 'Approver'],
  viewer: ['Chỉ xem', 'Read-only'],
}

const jobStatusLabels: Record<EmployeeJobStatus, [string, string]> = {
  pending: ['Chờ xử lý', 'Pending'],
  in_progress: ['Đang thực hiện', 'In progress'],
  completed: ['Hoàn thành', 'Completed'],
  failed: ['Thất bại', 'Failed'],
}

const permissionDomains: Record<string, [string, string]> = {
  accounting: ['Kế toán', 'Accounting'],
  account: ['Tài khoản', 'Accounts'],
  care: ['Chăm sóc khách hàng', 'Customer care'],
  config: ['Cấu hình', 'Configuration'],
  count: ['Kiểm kê', 'Stock counts'],
  document: ['Chứng từ kho', 'Inventory documents'],
  inbox: ['Hộp thư', 'Inbox'],
  jobs: ['Công việc', 'Jobs'],
  orders: ['Đơn hàng', 'Orders'],
  operations: ['Vận hành', 'Operations'],
  purchaseOrder: ['Đơn mua hàng', 'Purchase orders'],
  reservation: ['Giữ hàng', 'Reservations'],
  sku: ['Sản phẩm', 'Products'],
  team: ['Nhóm', 'Teams'],
  warranty: ['Bảo hành', 'Warranty'],
}

const permissionActions: Record<string, [string, string]> = {
  approve: ['Phê duyệt', 'Approve'],
  assign: ['Phân công', 'Assign'],
  assign_team: ['Phân công nhóm', 'Assign team'],
  create: ['Tạo mới', 'Create'],
  execute: ['Thực hiện', 'Execute'],
  manage: ['Quản lý', 'Manage'],
  message: ['Gửi tin nhắn', 'Send messages'],
  post: ['Ghi sổ', 'Post'],
  read: ['Xem', 'View'],
  record: ['Ghi nhận', 'Record'],
  receive: ['Nhận hàng', 'Receive'],
  release: ['Giải phóng', 'Release'],
  transition: ['Chuyển trạng thái', 'Change status'],
  transfer_receive: ['Nhận điều chuyển', 'Receive transfers'],
  update: ['Cập nhật', 'Update'],
}

function roleLabel(role: string, t: (vi: string, en: string) => string) {
  const [vi, en] = roleLabels[role] ?? [role, role]
  return t(vi, en)
}

function permissionLabel(permission: string, t: (vi: string, en: string) => string) {
  const [domain, action] = permission.split('.')
  const domainLabels = permissionDomains[domain] ?? [domain, domain]
  const actionLabels = permissionActions[action] ?? [action, action]
  return `${t(domainLabels[0], domainLabels[1])} · ${t(actionLabels[0], actionLabels[1])}`
}

function formatDate(value: string | null, locale: string, withTime = false) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part.charAt(0))
    .join('')
    .toLocaleUpperCase()
}

function activityLabel(action: string, t: (vi: string, en: string) => string) {
  if (action === 'login.success') return t('Đăng nhập thành công', 'Signed in')
  if (action === 'login.failure') return t('Đăng nhập thất bại', 'Sign-in failed')
  if (action === 'account.user.create')
    return t('Tạo tài khoản nhân viên', 'Created employee account')
  if (action === 'account.user.update')
    return t('Cập nhật hồ sơ tài khoản', 'Updated account profile')
  if (action.includes('permission'))
    return t('Thay đổi quyền truy cập', 'Changed access permissions')
  if (action.includes('password')) return t('Đặt lại mật khẩu', 'Reset password')
  if (action.includes('team.assignment'))
    return t('Cập nhật phân công nhóm', 'Updated team assignment')
  if (action.includes('team.scopes'))
    return t('Cập nhật phạm vi danh mục', 'Updated category scope')
  if (action.startsWith('job.') || action.startsWith('jobs.'))
    return t('Thao tác công việc', 'Work activity')
  return action.replace(/[._]/g, ' ')
}

function actionError(cause: unknown, fallback: string) {
  return cause instanceof Error ? cause.message : fallback
}

export default function EmployeeProfilePage() {
  const { t, locale } = useI18n()
  const { employeeId = '' } = useParams()
  const periodStart = useMemo(() => periodStartFor('week'), [])
  const [data, setData] = useState<ProfileData | null>(null)
  const [tab, setTab] = useState<ProfileTab>('overview')
  const [loading, setLoading] = useState(true)
  const [reloadToken, setReloadToken] = useState(0)
  const [busyAction, setBusyAction] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState(false)
  const [selectedRole, setSelectedRole] = useState('')
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])

  const loadProfile = useCallback(async (): Promise<ProfileData> => {
    const [users, session, activities, detail, assignments, scopes, permissionCatalog] =
      await Promise.all([
        inventoryService.listUsers(),
        inventoryService.checkSession(),
        inventoryService.listUserActivity(employeeId),
        employeeOverviewService.getEmployeeDetail(employeeId, 'general', 'week', periodStart),
        teamJobsService.listAssignments(),
        teamJobsService.listScopes(employeeId),
        inventoryService.permissionCatalog(),
      ])
    if (detail.viewMode !== 'general')
      throw new Error(
        t(
          'API chưa trả dữ liệu công việc tổng quan. Hãy khởi động lại máy chủ.',
          'The API has not returned general work data. Restart the server.',
        ),
      )
    const user = users.find((item) => item.id === employeeId)
    if (!user)
      throw new Error(t('Không tìm thấy nhân viên trong doanh nghiệp.', 'Employee not found.'))
    return { user, session, activities, detail, assignments, scopes, permissionCatalog }
  }, [employeeId, periodStart, t])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void loadProfile()
      .then((profile) => {
        if (!active) return
        setData(profile)
        setSelectedRole(profile.user.role)
        setSelectedPermissions(profile.user.permissions ?? [])
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            actionError(
              cause,
              t('Không thể tải hồ sơ nhân viên.', 'Unable to load employee profile.'),
            ),
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [loadProfile, reloadToken, t])

  const canManageAccount = Boolean(data?.session.permissions.includes('account.users.manage'))
  const protectedTarget = Boolean(
    data &&
    (data.session.actor.userId === data.user.id ||
      data.user.role === 'owner' ||
      (data.session.actor.role === 'admin' && data.user.role === 'admin')),
  )
  const canManageTarget = canManageAccount && !protectedTarget
  const leadAssignment = data?.assignments.find((assignment) => assignment.userId === employeeId)
  const directReports =
    data?.assignments.filter((assignment) => assignment.leaderId === employeeId) ?? []
  const summary = data?.detail.summary
  const roleOptions = Object.keys(data?.permissionCatalog.defaults ?? {}).filter(
    (role) => role !== 'owner' && (data?.session.actor.role !== 'admin' || role !== 'admin'),
  )

  const runAction = async (
    name: string,
    action: () => Promise<unknown>,
    success: string,
  ): Promise<boolean> => {
    setBusyAction(name)
    setError('')
    setNotice('')
    try {
      await action()
      setNotice(success)
      setReloadToken((token) => token + 1)
      return true
    } catch (cause) {
      setError(actionError(cause, t('Thao tác không thành công.', 'The action failed.')))
      return false
    } finally {
      setBusyAction('')
    }
  }

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!data) return
    const values = new FormData(event.currentTarget)
    const name = values.get('name')
    const email = values.get('email')
    if (typeof name !== 'string' || typeof email !== 'string') return
    if (
      await runAction(
        'profile',
        () => inventoryService.updateUser(employeeId, { name, email }),
        t('Đã cập nhật thông tin hồ sơ.', 'Profile information updated.'),
      )
    )
      setEditing(false)
  }

  const saveRole = async () => {
    if (!data || selectedRole === data.user.role) return
    await runAction(
      'role',
      () => inventoryService.updateUser(employeeId, { role: selectedRole }),
      t(
        'Đã cập nhật vai trò và thu hồi phiên đăng nhập hiện tại.',
        'Role updated and existing sessions revoked.',
      ),
    )
  }

  const savePermissions = async () => {
    if (!data) return
    const roleDefaults = data.permissionCatalog.defaults[data.user.role] ?? []
    const desired = new Set(selectedPermissions)
    const defaults = new Set(roleDefaults)
    const overrides = data.permissionCatalog.permissions
      .filter((permission) => desired.has(permission) !== defaults.has(permission))
      .map((permission) => ({
        permission,
        granted: desired.has(permission),
      }))
    await runAction(
      'permissions',
      () => inventoryService.updateUserPermissions(employeeId, overrides),
      t(
        'Đã lưu quyền truy cập và thu hồi phiên đăng nhập hiện tại.',
        'Access permissions saved and existing sessions revoked.',
      ),
    )
  }

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const password = new FormData(form).get('password')
    if (typeof password !== 'string') return
    if (
      await runAction(
        'password',
        () => inventoryService.resetUserPassword(employeeId, password),
        t(
          'Đã đặt lại mật khẩu và thu hồi phiên đăng nhập.',
          'Password reset and active sessions revoked.',
        ),
      )
    )
      form.reset()
  }

  const tabs: { id: ProfileTab; label: string; icon: typeof UserRound }[] = [
    { id: 'overview', label: t('Tổng quan', 'Overview'), icon: UserRound },
    { id: 'work', label: t('Công việc', 'Work'), icon: BriefcaseBusiness },
    { id: 'performance', label: t('Hiệu suất', 'Performance'), icon: ChartColumn },
    { id: 'access', label: t('Vai trò & quyền', 'Role & access'), icon: ShieldCheck },
    { id: 'activity', label: t('Lịch sử hoạt động', 'Activity'), icon: Clock3 },
  ]

  if (loading && !data)
    return (
      <main className="employee-overview-page">
        <div className="employee-profile-loading" role="status">
          <RefreshCw size={18} className="spin" />
          {t('Đang tải hồ sơ nhân viên…', 'Loading employee profile…')}
        </div>
      </main>
    )

  if (!data)
    return (
      <main className="employee-overview-page">
        <div className="employee-profile-state" role="alert">
          <p>{error || t('Không thể tải hồ sơ nhân viên.', 'Unable to load employee profile.')}</p>
          <button
            type="button"
            className="employee-profile-button is-primary"
            onClick={() => setReloadToken((value) => value + 1)}
          >
            {t('Thử lại', 'Retry')}
          </button>
          <Link className="employee-profile-back" to="/admin/employees">
            <ArrowLeft size={15} />
            {t('Về danh sách nhân viên', 'Back to employees')}
          </Link>
        </div>
      </main>
    )

  const permissionGroups = data.permissionCatalog.permissions.reduce<Record<string, string[]>>(
    (groups, permission) => {
      const domain = permission.split('.')[0]
      groups[domain] = [...(groups[domain] ?? []), permission]
      return groups
    },
    {},
  )

  return (
    <main className="employee-overview-page">
      <div className="employee-profile">
        <Link className="employee-profile-back" to="/admin/employees">
          <ArrowLeft size={15} />
          {t('Danh sách nhân viên', 'Employee list')}
        </Link>

        {error && (
          <div className="employee-profile-alert is-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label={t('Đóng thông báo', 'Dismiss alert')}
            >
              ×
            </button>
          </div>
        )}
        {notice && (
          <div className="employee-profile-alert is-success" role="status">
            <Check size={16} />
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              aria-label={t('Đóng thông báo', 'Dismiss notice')}
            >
              ×
            </button>
          </div>
        )}

        <header className="employee-profile-hero">
          <div className="employee-profile-identity">
            <span className="employee-profile-avatar" aria-hidden="true">
              {initials(data.user.name)}
            </span>
            <div className="employee-profile-heading">
              <span className="employee-profile-eyebrow">
                {t('HỒ SƠ NHÂN VIÊN', 'EMPLOYEE PROFILE')}
              </span>
              <h1>{data.user.name}</h1>
              <div className="employee-profile-badges">
                <span
                  className={`employee-profile-badge ${data.user.active ? 'is-active' : 'is-inactive'}`}
                >
                  {data.user.active ? t('Đang hoạt động', 'Active') : t('Đã khóa', 'Locked')}
                </span>
                <span className="employee-profile-badge is-role">
                  {roleLabel(data.user.role, t)}
                </span>
                {data.user.isOnline && (
                  <span className="employee-profile-badge is-online">
                    {t('Đang trực tuyến', 'Online')}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="employee-profile-hero-actions">
            {canManageTarget && (
              <>
                <button
                  type="button"
                  className="employee-profile-button is-secondary"
                  onClick={() => {
                    setEditing((value) => !value)
                    setTab('overview')
                  }}
                >
                  <Pencil size={15} />
                  {editing
                    ? t('Đóng chỉnh sửa', 'Close editor')
                    : t('Chỉnh sửa hồ sơ', 'Edit profile')}
                </button>
                <button
                  type="button"
                  className={`employee-profile-button ${data.user.active ? 'is-danger' : 'is-primary'}`}
                  disabled={Boolean(busyAction)}
                  onClick={() =>
                    void runAction(
                      'active',
                      () => inventoryService.updateUser(employeeId, { active: !data.user.active }),
                      data.user.active
                        ? t('Đã khóa tài khoản.', 'Account locked.')
                        : t('Đã mở khóa tài khoản.', 'Account unlocked.'),
                    )
                  }
                >
                  {data.user.active ? <LockKeyhole size={15} /> : <UnlockKeyhole size={15} />}
                  {data.user.active
                    ? t('Khóa tài khoản', 'Lock account')
                    : t('Mở khóa tài khoản', 'Unlock account')}
                </button>
              </>
            )}
          </div>
        </header>

        <nav
          className="employee-profile-tabs"
          role="tablist"
          aria-label={t('Mục hồ sơ', 'Profile sections')}
        >
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={tab === id ? 'is-active' : ''}
              onClick={() => setTab(id)}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>

        {tab === 'overview' && (
          <div className="employee-profile-content">
            {summary && (
              <section
                className="employee-profile-metrics"
                aria-label={t('Thống kê công việc', 'Work metrics')}
              >
                {[
                  {
                    label: t('Tổng công việc', 'Total jobs'),
                    value: summary.total,
                    icon: BriefcaseBusiness,
                    tone: 'jobs',
                  },
                  {
                    label: t('Đang thực hiện', 'In progress'),
                    value: summary.inProgress,
                    icon: Clock3,
                    tone: 'active',
                  },
                  {
                    label: t('Hoàn thành', 'Completed'),
                    value: summary.completed,
                    icon: CheckCircle2,
                    tone: 'complete',
                  },
                  {
                    label: t('Chưa hoàn thành', 'Not completed'),
                    value: summary.notCompleted,
                    icon: RefreshCw,
                    tone: 'pending',
                  },
                ].map(({ label, value, icon: Icon, tone }) => (
                  <article className={`employee-profile-metric tone-${tone}`} key={label}>
                    <span>
                      <Icon size={17} />
                    </span>
                    <div>
                      <p>{label}</p>
                      <strong>{value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')}</strong>
                    </div>
                  </article>
                ))}
              </section>
            )}

            {editing && canManageTarget && (
              <section className="employee-profile-card employee-profile-edit-card">
                <div className="employee-profile-section-heading">
                  <div>
                    <span className="employee-profile-section-icon">
                      <Pencil size={16} />
                    </span>
                    <h2>{t('Thông tin hồ sơ', 'Profile information')}</h2>
                  </div>
                  <p>
                    {t(
                      'Chỉnh sửa thông tin tài khoản nhân viên.',
                      'Edit the employee account information.',
                    )}
                  </p>
                </div>
                <form
                  className="employee-profile-form"
                  onSubmit={(event) => void saveProfile(event)}
                >
                  <label>
                    <span>{t('Họ và tên', 'Full name')}</span>
                    <input
                      name="name"
                      defaultValue={data.user.name}
                      minLength={2}
                      maxLength={200}
                      required
                    />
                  </label>
                  <label>
                    <span>{t('Email đăng nhập', 'Login email')}</span>
                    <input
                      name="email"
                      type="email"
                      defaultValue={data.user.email ?? ''}
                      maxLength={254}
                      required
                    />
                  </label>
                  <div className="employee-profile-form-actions">
                    <button
                      className="employee-profile-button is-primary"
                      disabled={Boolean(busyAction)}
                    >
                      {busyAction === 'profile' ? (
                        <RefreshCw size={15} className="spin" />
                      ) : (
                        <Check size={15} />
                      )}
                      {t('Lưu thay đổi', 'Save changes')}
                    </button>
                  </div>
                  <p className="employee-profile-hint">
                    {t(
                      'Hệ thống hiện chỉ lưu tên và email cho hồ sơ cá nhân; chưa có trường dữ liệu điện thoại, địa chỉ hoặc chức danh riêng.',
                      'The current account profile stores name and email only; phone, address, and a separate job-title field are not available.',
                    )}
                  </p>
                </form>
              </section>
            )}

            <div className="employee-profile-columns">
              <section className="employee-profile-card">
                <div className="employee-profile-section-heading">
                  <div>
                    <span className="employee-profile-section-icon">
                      <UserRound size={16} />
                    </span>
                    <h2>{t('Thông tin cá nhân', 'Personal information')}</h2>
                  </div>
                  <p>
                    {t(
                      'Thông tin tài khoản hiện có trong hệ thống.',
                      'Account information currently stored in the system.',
                    )}
                  </p>
                </div>
                <dl className="employee-profile-details">
                  <div>
                    <dt>{t('Họ và tên', 'Full name')}</dt>
                    <dd>{data.user.name}</dd>
                  </div>
                  <div>
                    <dt>{t('Email đăng nhập', 'Login email')}</dt>
                    <dd>
                      <Mail size={14} />
                      {data.user.email || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt>{t('Lần hoạt động gần nhất', 'Last activity')}</dt>
                    <dd>{formatDate(data.user.lastActivityAt, locale, true)}</dd>
                  </div>
                  <div>
                    <dt>{t('Tình trạng trực tuyến', 'Online status')}</dt>
                    <dd>
                      {data.user.isOnline
                        ? t('Đang trực tuyến', 'Online')
                        : t('Ngoại tuyến', 'Offline')}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="employee-profile-card">
                <div className="employee-profile-section-heading">
                  <div>
                    <span className="employee-profile-section-icon">
                      <Users size={16} />
                    </span>
                    <h2>{t('Nhóm & phạm vi phụ trách', 'Team & responsibilities')}</h2>
                  </div>
                  <Link to="/team-jobs">{t('Quản lý nhóm', 'Manage teams')}</Link>
                </div>
                <dl className="employee-profile-details">
                  <div>
                    <dt>{t('Trưởng nhóm', 'Team leader')}</dt>
                    <dd>
                      {leadAssignment ? (
                        <Link
                          to={`/admin/employees/${encodeURIComponent(leadAssignment.leaderId)}`}
                        >
                          {leadAssignment.leaderName}
                        </Link>
                      ) : data.user.role === 'manager' ? (
                        t('Trưởng nhóm', 'Team leader')
                      ) : (
                        t('Chưa phân nhóm', 'Unassigned')
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>{t('Thành viên trực tiếp', 'Direct reports')}</dt>
                    <dd>{directReports.length}</dd>
                  </div>
                </dl>
                {directReports.length > 0 && (
                  <div className="employee-profile-member-list">
                    {directReports.map((member) => (
                      <Link
                        key={member.userId}
                        to={`/admin/employees/${encodeURIComponent(member.userId)}`}
                      >
                        <span className="employee-profile-member-avatar">
                          {initials(member.userName)}
                        </span>
                        <span>
                          {member.userName}
                          <small>{roleLabel(member.userRole, t)}</small>
                        </span>
                        <span
                          className={`employee-profile-member-state ${member.userActive ? 'is-active' : ''}`}
                        />
                      </Link>
                    ))}
                  </div>
                )}
                <div className="employee-profile-scope-list">
                  <span>{t('Danh mục phụ trách', 'Assigned categories')}</span>
                  {data.scopes.length ? (
                    <div>
                      {data.scopes.map((scope) => (
                        <span className="employee-profile-category" key={scope.id}>
                          {scope.category}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p>
                      {t(
                        'Chưa thiết lập phạm vi danh mục riêng.',
                        'No specific category scope has been set.',
                      )}
                    </p>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {tab === 'performance' && <PerformanceAnalytics employeeId={employeeId} />}

        {tab === 'work' && (
          <section className="employee-profile-card employee-profile-work">
            <div className="employee-profile-section-heading">
              <div>
                <span className="employee-profile-section-icon">
                  <BriefcaseBusiness size={16} />
                </span>
                <h2>{t('Công việc được giao', 'Assigned work')}</h2>
              </div>
              <span className="employee-profile-count">
                {data.detail.tasks.length} {t('công việc', 'jobs')}
              </span>
            </div>
            <p className="employee-profile-hint">
              {t(
                'Bao gồm công việc được giao trên toàn hệ thống, không giới hạn ở kế hoạch tuần hoặc tháng.',
                'Includes work assigned across the system, not only weekly or monthly plans.',
              )}
            </p>
            {data.detail.tasks.length ? (
              <div className="employee-profile-work-list">
                {data.detail.tasks.map((task) => (
                  <article key={task.jobId} className="employee-profile-work-item">
                    <span className={`employee-profile-work-marker is-${task.status}`}>
                      <BriefcaseBusiness size={15} />
                    </span>
                    <div className="employee-profile-work-main">
                      <h3>{task.jobTitle}</h3>
                      <p>
                        {task.description || t('Không có mô tả công việc.', 'No job description.')}
                      </p>
                      <div className="employee-profile-work-meta">
                        <span>{task.category || t('Chưa phân loại', 'Uncategorized')}</span>
                        {task.planTitle && <span>{task.planTitle}</span>}
                        {task.dueAt && (
                          <span>
                            {t('Hạn', 'Due')}: {formatDate(task.dueAt, locale)}
                          </span>
                        )}
                      </div>
                      {task.reportNote && <blockquote>{task.reportNote}</blockquote>}
                    </div>
                    <span className={`admin-employee-overview-status is-${task.status}`}>
                      {t(jobStatusLabels[task.status][0], jobStatusLabels[task.status][1])}
                    </span>
                    <time dateTime={task.updatedAt}>
                      {formatDate(task.updatedAt, locale, true)}
                    </time>
                  </article>
                ))}
              </div>
            ) : (
              <div className="employee-profile-empty">
                <BriefcaseBusiness size={23} />
                <strong>{t('Chưa có công việc được giao', 'No assigned work')}</strong>
                <span>
                  {t(
                    'Khi có công việc mới, danh sách sẽ hiển thị tại đây.',
                    'New assignments will appear here.',
                  )}
                </span>
              </div>
            )}
          </section>
        )}

        {tab === 'access' && (
          <div className="employee-profile-access">
            <section className="employee-profile-card">
              <div className="employee-profile-section-heading">
                <div>
                  <span className="employee-profile-section-icon">
                    <ShieldCheck size={16} />
                  </span>
                  <h2>{t('Vai trò & trạng thái', 'Role & account status')}</h2>
                </div>
              </div>
              <div className="employee-profile-role-current">
                <div>
                  <span>{t('Vai trò hiện tại', 'Current role')}</span>
                  <strong>{roleLabel(data.user.role, t)}</strong>
                </div>
                <span
                  className={`employee-profile-badge ${data.user.active ? 'is-active' : 'is-inactive'}`}
                >
                  {data.user.active ? t('Đang hoạt động', 'Active') : t('Đã khóa', 'Locked')}
                </span>
              </div>
              {canManageTarget && (
                <div className="employee-profile-role-editor">
                  <label>
                    <span>{t('Thay đổi vai trò', 'Change role')}</span>
                    <select
                      value={selectedRole}
                      onChange={(event) => {
                        const nextRole = event.currentTarget.value
                        setSelectedRole(nextRole)
                        setSelectedPermissions(data.permissionCatalog.defaults[nextRole] ?? [])
                      }}
                    >
                      {roleOptions.map((role) => (
                        <option key={role} value={role}>
                          {roleLabel(role, t)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="employee-profile-button is-primary"
                    disabled={Boolean(busyAction) || selectedRole === data.user.role}
                    onClick={() => void saveRole()}
                  >
                    {busyAction === 'role' ? (
                      <RefreshCw size={15} className="spin" />
                    ) : (
                      <Check size={15} />
                    )}
                    {t('Lưu vai trò', 'Save role')}
                  </button>
                  <p className="employee-profile-hint">
                    {t(
                      'Đổi vai trò sẽ khôi phục quyền mặc định của vai trò và thu hồi các phiên đăng nhập hiện tại.',
                      'Changing the role restores its default permissions and revokes current sessions.',
                    )}
                  </p>
                </div>
              )}
            </section>

            <section className="employee-profile-card">
              <div className="employee-profile-section-heading">
                <div>
                  <span className="employee-profile-section-icon">
                    <KeyRound size={16} />
                  </span>
                  <h2>{t('Quyền truy cập', 'Access permissions')}</h2>
                </div>
                <span className="employee-profile-count">
                  {(data.user.permissions ?? []).length} {t('quyền', 'permissions')}
                </span>
              </div>
              <p className="employee-profile-hint">
                {t(
                  'Danh sách phản ánh quyền hiệu lực hiện tại. Quyền tùy chỉnh được kiểm tra và áp dụng tại máy chủ.',
                  'This list shows effective permissions. Custom permissions are enforced by the server.',
                )}
              </p>
              {canManageTarget && (
                <div className="employee-profile-permission-toolbar">
                  <button
                    type="button"
                    className="employee-profile-text-button"
                    onClick={() =>
                      setSelectedPermissions(data.permissionCatalog.defaults[data.user.role] ?? [])
                    }
                  >
                    {t('Khôi phục mặc định vai trò', 'Restore role defaults')}
                  </button>
                  <button
                    type="button"
                    className="employee-profile-button is-primary"
                    disabled={Boolean(busyAction) || selectedRole !== data.user.role}
                    onClick={() => void savePermissions()}
                  >
                    {busyAction === 'permissions' ? (
                      <RefreshCw size={15} className="spin" />
                    ) : (
                      <Check size={15} />
                    )}
                    {t('Lưu quyền', 'Save permissions')}
                  </button>
                </div>
              )}
              <div className="employee-profile-permission-groups">
                {Object.entries(permissionGroups).map(([domain, permissions]) => {
                  const [vi, en] = permissionDomains[domain] ?? [domain, domain]
                  return (
                    <fieldset
                      key={domain}
                      disabled={
                        !canManageTarget || Boolean(busyAction) || selectedRole !== data.user.role
                      }
                    >
                      <legend>{t(vi, en)}</legend>
                      <div className="employee-profile-permission-list">
                        {permissions.map((permission) => (
                          <label key={permission}>
                            <input
                              type="checkbox"
                              checked={selectedPermissions.includes(permission)}
                              onChange={(event) =>
                                setSelectedPermissions((current) =>
                                  event.currentTarget.checked
                                    ? [...current, permission]
                                    : current.filter((value) => value !== permission),
                                )
                              }
                            />
                            <span>{permissionLabel(permission, t)}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )
                })}
              </div>
              {canManageTarget && (
                <details className="employee-profile-password">
                  <summary>
                    <KeyRound size={15} />
                    {t('Đặt lại mật khẩu', 'Reset password')}
                  </summary>
                  <form
                    className="employee-profile-form"
                    onSubmit={(event) => void savePassword(event)}
                  >
                    <label>
                      <span>
                        {t(
                          'Mật khẩu mới (tối thiểu 10 ký tự)',
                          'New password (at least 10 characters)',
                        )}
                      </span>
                      <input
                        name="password"
                        type="password"
                        minLength={10}
                        maxLength={128}
                        autoComplete="new-password"
                        required
                      />
                    </label>
                    <button
                      className="employee-profile-button is-secondary"
                      disabled={Boolean(busyAction)}
                    >
                      {busyAction === 'password' ? (
                        <RefreshCw size={15} className="spin" />
                      ) : (
                        <KeyRound size={15} />
                      )}
                      {t('Đặt lại mật khẩu', 'Reset password')}
                    </button>
                  </form>
                </details>
              )}
              {!canManageTarget && (
                <p className="employee-profile-readonly">
                  {t(
                    'Quyền chỉ xem. Tài khoản hiện tại không được phép chỉnh sửa thông tin quản trị của nhân viên này.',
                    'Read-only. The current account cannot change this employee’s administrative settings.',
                  )}
                </p>
              )}
            </section>
          </div>
        )}

        {tab === 'activity' && (
          <section className="employee-profile-card employee-profile-activity">
            <div className="employee-profile-section-heading">
              <div>
                <span className="employee-profile-section-icon">
                  <Clock3 size={16} />
                </span>
                <h2>{t('Lịch sử hoạt động', 'Activity history')}</h2>
              </div>
              <span className="employee-profile-count">
                {data.activities.length} {t('sự kiện gần nhất', 'recent events')}
              </span>
            </div>
            <p className="employee-profile-hint">
              {t(
                'Lịch sử gồm đăng nhập, thao tác có nhật ký hệ thống và thay đổi quản trị trực tiếp vào tài khoản này.',
                'History includes sign-ins, audited system actions, and administrative changes made to this account.',
              )}
            </p>
            {data.activities.length ? (
              <ol className="employee-profile-timeline">
                {data.activities.map((activity) => (
                  <li
                    key={activity.id}
                    className={activity.kind === 'login' && !activity.succeeded ? 'is-failed' : ''}
                  >
                    <span className="employee-profile-timeline-dot" />
                    <div className="employee-profile-timeline-body">
                      <div className="employee-profile-timeline-heading">
                        <strong>{activityLabel(activity.action, t)}</strong>
                        {activity.kind === 'login' && (
                          <span
                            className={`employee-profile-event-result ${activity.succeeded ? 'is-success' : 'is-failure'}`}
                          >
                            {activity.succeeded
                              ? t('Thành công', 'Success')
                              : t('Thất bại', 'Failed')}
                          </span>
                        )}
                      </div>
                      <p>
                        {activity.description ||
                          (activity.performedByTarget
                            ? t('Thực hiện bởi nhân viên này.', 'Performed by this employee.')
                            : t(
                                `Thực hiện bởi ${activity.actorName || 'người quản trị'}.`,
                                `Performed by ${activity.actorName || 'an administrator'}.`,
                              ))}
                        {activity.entityId && (
                          <span className="employee-profile-event-id">
                            {t('Mã liên quan', 'Related ID')}: {activity.entityId}
                          </span>
                        )}
                      </p>
                      <time dateTime={activity.createdAt}>
                        {formatDate(activity.createdAt, locale, true)}
                      </time>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="employee-profile-empty">
                <Clock3 size={23} />
                <strong>{t('Chưa có lịch sử hoạt động', 'No activity history')}</strong>
                <span>
                  {t(
                    'Các sự kiện được ghi nhận sẽ hiển thị tại đây.',
                    'Recorded activity will appear here.',
                  )}
                </span>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  )
}
