import { RefreshCw, Shield } from 'lucide-react'
import { permissionGroups, permissionLabel } from '../employeePermissions'
import type { EmployeeManagementViewState } from './useEmployeeManagementModel'
import { INV } from '../../../../components/inventoryShellClasses'

export function renderInvFormSection(model: EmployeeManagementViewState) {
  const {
    t,
    busy,
    setPermissionUser,
    permissionActions,
    defaultPermissions,
    selectedPermissions,
    setSelectedPermissions,
    groupedPermissions,
    selectedPermissionCount,
    updatePermissions,
  } = model
  return (
    <form className={INV.permissionForm} onSubmit={(event) => void updatePermissions(event)}>
      <p className={`${INV.formNote} mb-3 flex-none`}>
        {t(
          'Quyền được kiểm tra tại máy chủ. Chọn “Khôi phục vai trò” để bỏ các quyền tùy chỉnh.',
          'Permissions are enforced by the server. Choose “Restore role defaults” to clear custom overrides.',
        )}
      </p>
      <div className={INV.permissionToolbar}>
        <span>
          {t('Đang chọn', 'Selected')}{' '}
          <strong>
            {selectedPermissionCount}/{permissionActions.length}
          </strong>{' '}
          {t('quyền', 'permissions')}
        </span>
        <button
          type="button"
          className="button button-secondary"
          disabled={busy}
          onClick={() => setSelectedPermissions(defaultPermissions)}
        >
          {t('Khôi phục vai trò', 'Restore role defaults')}
        </button>
      </div>
      <fieldset className={INV.permissionList} disabled={busy}>
        <legend>
          <span>{t('Danh sách quyền có thể cấp', 'Available permissions')}</span>
          <small>
            {t(
              'Cuộn danh sách để xem các nhóm quyền bên dưới.',
              'Scroll the list to see the remaining permission groups.',
            )}
          </small>
        </legend>
        {permissionGroups.map(({ key, vi, en }) => {
          const permissions = groupedPermissions[key] ?? []
          if (!permissions.length) return null
          return (
            <section className={INV.permissionGroup} key={key}>
              <h3>{t(vi, en)}</h3>
              <div className={INV.permissionOptions}>
                {permissions.map((permission) => (
                  <label className={INV.permissionOption} key={permission}>
                    <input
                      type="checkbox"
                      checked={selectedPermissions.includes(permission)}
                      onChange={(event) =>
                        setSelectedPermissions((current) =>
                          event.target.checked
                            ? [...current, permission]
                            : current.filter((value) => value !== permission),
                        )
                      }
                    />
                    <span>{permissionLabel(permission, t)}</span>
                  </label>
                ))}
              </div>
            </section>
          )
        })}
      </fieldset>
      <div className={`${INV.formActions} ${INV.permissionActions}`}>
        <button
          type="button"
          className="button button-secondary"
          disabled={busy}
          onClick={() => setPermissionUser(null)}
        >
          {t('Hủy', 'Cancel')}
        </button>
        <button className="button button-primary" disabled={busy}>
          {busy ? <RefreshCw size={14} className="spin" /> : <Shield size={14} />}
          {t('Lưu quyền', 'Save permissions')}
        </button>
      </div>
    </form>
  )
}
