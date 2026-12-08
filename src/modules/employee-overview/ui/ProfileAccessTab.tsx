import type { FormEvent } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { Check, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react'
import type { ProfileData, Translate } from './profile-types'
import { permissionDomains, permissionLabel, roleLabel } from './profile-display'

export function ProfileAccessTab({
  data,
  t,
  canManageTarget,
  busyAction,
  selectedRole,
  selectedPermissions,
  roleOptions,
  setSelectedRole,
  setSelectedPermissions,
  onSaveRole,
  onSavePermissions,
  onSavePassword,
}: {
  data: ProfileData
  t: Translate
  canManageTarget: boolean
  busyAction: string
  selectedRole: string
  selectedPermissions: string[]
  roleOptions: string[]
  setSelectedRole: (role: string) => void
  setSelectedPermissions: Dispatch<SetStateAction<string[]>>
  onSaveRole: () => void
  onSavePermissions: () => void
  onSavePassword: (event: FormEvent<HTMLFormElement>) => void
}) {
  const permissionGroups = data.permissionCatalog.permissions.reduce<Record<string, string[]>>(
    (groups, permission) => {
      const domain = permission.split('.')[0]
      groups[domain] = [...(groups[domain] ?? []), permission]
      return groups
    },
    {},
  )

  return (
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
              onClick={onSaveRole}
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
              onClick={onSavePermissions}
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
            <form className="employee-profile-form" onSubmit={onSavePassword}>
              <label>
                <span>
                  {t('Mật khẩu mới (tối thiểu 10 ký tự)', 'New password (at least 10 characters)')}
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
  )
}
