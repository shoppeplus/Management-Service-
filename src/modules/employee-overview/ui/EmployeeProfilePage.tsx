import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, Check, RefreshCw } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useI18n } from '../../../i18n'
import { inventoryService } from '../../inventory/service'
import { teamJobsService } from '../../team-jobs/service'
import PerformanceAnalytics from './PerformanceAnalytics'
import { periodStartFor } from '../domain'
import { employeeOverviewService } from '../service'
import type { ProfileData, ProfileTab } from './profile-types'
import { EmployeeProfileHeader } from './EmployeeProfileHeader'
import { ProfileAccessTab } from './ProfileAccessTab'
import { ProfileActivityTab } from './ProfileActivityTab'
import { ProfileOverviewTab } from './ProfileOverviewTab'
import { ProfileWorkTab } from './ProfileWorkTab'
import '../employee-overview.css'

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
      .map((permission) => ({ permission, granted: desired.has(permission) }))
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
        <EmployeeProfileHeader
          data={data}
          tab={tab}
          setTab={setTab}
          canManageTarget={canManageTarget}
          editing={editing}
          busyAction={busyAction}
          t={t}
          onToggleEditing={() => {
            setEditing((value) => !value)
            setTab('overview')
          }}
          onToggleActive={() =>
            void runAction(
              'active',
              () => inventoryService.updateUser(employeeId, { active: !data.user.active }),
              data.user.active
                ? t('Đã khóa tài khoản.', 'Account locked.')
                : t('Đã mở khóa tài khoản.', 'Account unlocked.'),
            )
          }
        />
        {tab === 'overview' && (
          <ProfileOverviewTab
            data={data}
            locale={locale}
            t={t}
            editing={editing}
            canManageTarget={canManageTarget}
            busyAction={busyAction}
            onSave={(event) => void saveProfile(event)}
          />
        )}
        {tab === 'performance' && <PerformanceAnalytics employeeId={employeeId} />}
        {tab === 'work' && <ProfileWorkTab data={data} locale={locale} t={t} />}
        {tab === 'access' && (
          <ProfileAccessTab
            data={data}
            t={t}
            canManageTarget={canManageTarget}
            busyAction={busyAction}
            selectedRole={selectedRole}
            selectedPermissions={selectedPermissions}
            roleOptions={roleOptions}
            setSelectedRole={setSelectedRole}
            setSelectedPermissions={setSelectedPermissions}
            onSaveRole={() => void saveRole()}
            onSavePermissions={() => void savePermissions()}
            onSavePassword={(event) => void savePassword(event)}
          />
        )}
        {tab === 'activity' && <ProfileActivityTab data={data} locale={locale} t={t} />}
      </div>
    </main>
  )
}
