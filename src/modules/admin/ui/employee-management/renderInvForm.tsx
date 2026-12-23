import { RefreshCw, UserRoundPlus } from 'lucide-react'
import { Modal } from '../../../../components/shared'
import { ADM } from '../../../../components/adminReportClasses'
import type { EmployeeManagementViewState } from './useEmployeeManagementModel'
import { INV } from '../../../../components/inventoryShellClasses'

export function renderInvForm(model: EmployeeManagementViewState) {
  const {
    t,
    busy,
    setFormOpen,
    newUserRole,
    setNewUserRole,
    assignableRoles,
    roleName,
    roleDescription,
    createUser,
  } = model
  return (
    <Modal
      title={t('Tạo tài khoản nhân viên', 'Create employee account')}
      onClose={() => {
        if (!busy) setFormOpen(false)
      }}
    >
      <form className={INV.form} onSubmit={(event) => void createUser(event)}>
        <fieldset disabled={busy}>
          <label>
            <span>{t('Họ tên nhân viên', 'Employee name')} *</span>
            <input name="name" autoComplete="name" minLength={2} maxLength={200} required />
          </label>
          <label>
            <span>{t('Email đăng nhập', 'Sign-in email')} *</span>
            <input name="email" type="email" autoComplete="email" maxLength={254} required />
          </label>
          <label>
            <span>{t('Mật khẩu ban đầu', 'Temporary password')} *</span>
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              required
            />
          </label>
          <label>
            <span>{t('Vai trò', 'Role')} *</span>
            <select
              name="role"
              value={newUserRole}
              onChange={(event) => setNewUserRole(event.target.value)}
              required
            >
              {assignableRoles.map((role) => (
                <option key={role} value={role}>
                  {roleName(role)}
                </option>
              ))}
            </select>
          </label>
          <small className={ADM.roleDescription}>{roleDescription(newUserRole)}</small>
        </fieldset>
        <p className={INV.formNote}>
          {t(
            'Mật khẩu cần ít nhất 10 ký tự. Nhân viên kho có thể thêm sản phẩm, nhập/chuyển hàng nhưng không được xuất hoặc điều chỉnh tồn.',
            'Passwords need at least 10 characters. Stock operators can add products and receive/transfer goods, but cannot issue or adjust stock.',
          )}
        </p>
        <div className={INV.formActions}>
          <button
            type="button"
            className="button button-secondary"
            disabled={busy}
            onClick={() => setFormOpen(false)}
          >
            {t('Hủy', 'Cancel')}
          </button>
          <button className="button button-primary" disabled={busy}>
            {busy ? <RefreshCw size={14} className="spin" /> : <UserRoundPlus size={14} />}
            {t('Tạo tài khoản', 'Create account')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
