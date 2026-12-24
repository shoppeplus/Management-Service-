import { Activity, Ban, Check, KeyRound, MoreHorizontal, Pencil, Shield } from 'lucide-react'
import { ADM } from '../../../../components/adminReportClasses'
import { INV, invTagClass } from '../../../../components/inventoryShellClasses'
import { ACCOUNTING_ENABLED } from '../../../../lib/featureFlags'
import type { EmployeeManagementViewState } from './useEmployeeManagementModel'

export function renderInvActions(model: EmployeeManagementViewState) {
  const {
    currentRole,
    t,
    users,
    busy,
    setPasswordUser,
    filteredUsers,
    isUserOnline,
    roleName,
    roleDescription,
    toggleUser,
    showRoleEditor,
    showUserActivity,
    showPermissions,
  } = model
  return (
    <tbody>
      {filteredUsers.map((user) => (
        <tr key={user.id}>
          <td>
            <strong>{user.name}</strong>
            <small>{user.email || '—'}</small>
          </td>
          <td>
            <strong>{roleName(user.role)}</strong>
            <small>{roleDescription(user.role)}</small>
          </td>
          <td>
            <strong>
              {
                (user.permissions ?? []).filter(
                  (permission) => ACCOUNTING_ENABLED || !permission.startsWith('accounting.'),
                ).length
              }
            </strong>
            <small>{t('quyền trong danh mục', 'catalog permissions')}</small>
          </td>
          <td>
            <span
              className={`${ADM.activityStatus} ${isUserOnline(user) ? ADM.activityOnline : ''}`}
            >
              <span
                className={`${ADM.activityDot} ${isUserOnline(user) ? ADM.activityDotOnline : ''}`}
                aria-hidden="true"
              />
              {isUserOnline(user)
                ? t('Đang hoạt động', 'Active now')
                : user.lastActivityAt
                  ? t('Ngoại tuyến', 'Offline')
                  : t('Chưa hoạt động', 'No activity')}
            </span>
            <small>
              {user.lastActivityAt
                ? `${t('Gần nhất', 'Last seen')}: ${new Date(user.lastActivityAt).toLocaleString()}`
                : t('Chưa ghi nhận hoạt động', 'No activity recorded')}
            </small>
          </td>
          <td>
            <span className={invTagClass(user.active ? 'posted' : 'cancelled')}>
              {user.active ? t('Được phép đăng nhập', 'Sign-in enabled') : t('Đã khóa', 'Disabled')}
            </span>
          </td>
          <td>
            <div className={ADM.accountActions}>
              <button
                className="button button-secondary"
                aria-label={t(
                  `Lịch sử hoạt động · ${user.name}`,
                  `Activity history · ${user.name}`,
                )}
                disabled={busy}
                onClick={() => void showUserActivity(user)}
              >
                <Activity size={14} />
                {t('Lịch sử', 'Activity')}
              </button>
              {user.role !== 'owner' && (currentRole === 'owner' || user.role !== 'admin') && (
                <details className={ADM.accountMenu}>
                  <summary
                    role="button"
                    aria-label={t(
                      `Thao tác tài khoản · ${user.name}`,
                      `Account actions · ${user.name}`,
                    )}
                    title={t('Thao tác khác', 'More actions')}
                  >
                    <MoreHorizontal size={17} />
                  </summary>
                  <div className={ADM.accountMenuPopover}>
                    <button
                      type="button"
                      aria-label={t(`Đổi vai trò · ${user.name}`, `Change role · ${user.name}`)}
                      disabled={busy}
                      onClick={(event) => {
                        showRoleEditor(user)
                        event.currentTarget.closest('details')?.removeAttribute('open')
                      }}
                    >
                      <Pencil size={14} />
                      {t('Vai trò', 'Role')}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={(event) => {
                        void toggleUser(user)
                        event.currentTarget.closest('details')?.removeAttribute('open')
                      }}
                    >
                      {user.active ? <Ban size={14} /> : <Check size={14} />}
                      {user.active ? t('Tạm khóa', 'Disable') : t('Kích hoạt', 'Enable')}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={(event) => {
                        setPasswordUser(user)
                        event.currentTarget.closest('details')?.removeAttribute('open')
                      }}
                    >
                      <KeyRound size={14} />
                      {t('Đặt lại mật khẩu', 'Reset password')}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={(event) => {
                        void showPermissions(user)
                        event.currentTarget.closest('details')?.removeAttribute('open')
                      }}
                    >
                      <Shield size={14} />
                      {t('Phân quyền', 'Permissions')}
                    </button>
                  </div>
                </details>
              )}
            </div>
          </td>
        </tr>
      ))}
      {!filteredUsers.length && (
        <tr>
          <td colSpan={6} className={INV.empty}>
            {users.length
              ? t('Không có tài khoản phù hợp bộ lọc.', 'No accounts match these filters.')
              : t('Chưa có tài khoản nhân viên.', 'No employee accounts yet.')}
          </td>
        </tr>
      )}
    </tbody>
  )
}
