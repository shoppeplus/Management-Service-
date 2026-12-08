import { Clock3, KeyRound, Pencil, Plus, RefreshCw } from 'lucide-react'
import { Modal } from '../../../../components/shared'
import { TeamScopeManager } from '../../../team-jobs/service'
import type { EmployeeManagementViewState } from './useEmployeeManagementModel'
import { renderAdminAccountSummary } from './renderAdminAccountSummary'
import { renderInvForm } from './renderInvForm'
import { renderInvFormSection } from './renderInvFormSection'

export function renderInvPanel(model: EmployeeManagementViewState) {
  const {
    t,
    users,
    loading,
    busy,
    error,
    notice,
    formOpen,
    setFormOpen,
    passwordUser,
    setPasswordUser,
    permissionUser,
    setPermissionUser,
    historyOpen,
    setHistoryOpen,
    loginEvents,
    activityUser,
    setActivityUser,
    activityEvents,
    roleUser,
    setRoleUser,
    selectedRole,
    setSelectedRole,
    setNewUserRole,
    assignableRoles,
    roleName,
    roleDescription,
    activityLabel,
    loadUsers,
    saveRole,
    resetPassword,
    showLoginHistory,
  } = model
  return (
    <>
      <section className="inv-panel">
        <header>
          <div className="inv-section-title">
            <h2>{t('Danh sách tài khoản', 'Account directory')}</h2>
            <p className="inv-note">
              {t(
                'Trạng thái online dựa trên hoạt động thực tế 5 phút gần nhất; lịch sử ghi lại đăng nhập và thao tác.',
                'Online status reflects activity within 5 minutes; history records sign-ins and actions.',
              )}
            </p>
          </div>
          <div className="inv-actions">
            <button
              className="button button-secondary"
              disabled={busy || loading}
              onClick={() => void showLoginHistory()}
            >
              <Clock3 size={14} />
              {t('Lịch sử đăng nhập', 'Login history')}
            </button>
            <button
              className="button button-secondary"
              disabled={busy || loading}
              onClick={() => void loadUsers()}
            >
              <RefreshCw size={14} />
              {t('Tải lại', 'Reload')}
            </button>
            <button
              className="button button-primary"
              disabled={busy}
              onClick={() => {
                setNewUserRole('staff')
                setFormOpen(true)
              }}
            >
              <Plus size={14} />
              {t('Tạo tài khoản', 'Create account')}
            </button>
          </div>
        </header>
        {error && (
          <div className="inv-error" role="alert">
            {error}
          </div>
        )}
        {notice && (
          <div className="inv-success" role="status">
            {notice}
          </div>
        )}
        {loading ? (
          <p className="inv-note inv-panel-note" role="status">
            {t('Đang tải danh sách nhân viên…', 'Loading employee accounts…')}
          </p>
        ) : (
          renderAdminAccountSummary(model)
        )}
      </section>
      <TeamScopeManager users={users} />
      {formOpen && renderInvForm(model)}
      {roleUser && (
        <Modal
          title={t(`Đổi vai trò · ${roleUser.name}`, `Change role · ${roleUser.name}`)}
          onClose={() => {
            if (!busy) setRoleUser(null)
          }}
        >
          <form className="inv-form modal-body" onSubmit={(event) => void saveRole(event)}>
            <p className="inv-note">
              {t(
                `Vai trò hiện tại: ${roleName(roleUser.role)}. Đổi vai trò sẽ xóa quyền tùy chỉnh và thu hồi phiên đăng nhập cũ.`,
                `Current role: ${roleName(roleUser.role)}. Changing the role clears custom permissions and revokes existing sessions.`,
              )}
            </p>
            <fieldset disabled={busy}>
              <label>
                <span>{t('Vai trò mới', 'New role')} *</span>
                <select
                  aria-label={t('Vai trò mới', 'New role')}
                  value={selectedRole}
                  onChange={(event) => setSelectedRole(event.target.value)}
                  required
                >
                  {assignableRoles.map((role) => (
                    <option key={role} value={role}>
                      {roleName(role)}
                    </option>
                  ))}
                </select>
              </label>
            </fieldset>
            <p className="admin-account-role-description">{roleDescription(selectedRole)}</p>
            <div className="inv-actions">
              <button
                type="button"
                className="button button-secondary"
                disabled={busy}
                onClick={() => setRoleUser(null)}
              >
                {t('Hủy', 'Cancel')}
              </button>
              <button
                className="button button-primary"
                disabled={busy || selectedRole === roleUser.role}
              >
                {busy ? <RefreshCw size={14} className="spin" /> : <Pencil size={14} />}
                {t('Lưu vai trò', 'Save role')}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {passwordUser && (
        <Modal
          title={t('Đặt lại mật khẩu', 'Reset password')}
          onClose={() => {
            if (!busy) setPasswordUser(null)
          }}
        >
          <form className="inv-form modal-body" onSubmit={(event) => void resetPassword(event)}>
            <p className="inv-note">
              {t(
                `Tạo mật khẩu mới cho ${passwordUser.name}. Các phiên đăng nhập hiện tại của nhân viên sẽ bị thu hồi.`,
                `Set a new password for ${passwordUser.name}. Their active sessions will be revoked.`,
              )}
            </p>
            <fieldset disabled={busy}>
              <label>
                <span>{t('Mật khẩu mới', 'New password')} *</span>
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={10}
                  maxLength={128}
                  required
                />
              </label>
            </fieldset>
            <div className="inv-actions">
              <button
                type="button"
                className="button button-secondary"
                disabled={busy}
                onClick={() => setPasswordUser(null)}
              >
                {t('Hủy', 'Cancel')}
              </button>
              <button className="button button-primary" disabled={busy}>
                {busy ? <RefreshCw size={14} className="spin" /> : <KeyRound size={14} />}
                {t('Đặt lại', 'Reset')}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {historyOpen && (
        <Modal
          title={t('Lịch sử đăng nhập', 'Login history')}
          onClose={() => setHistoryOpen(false)}
        >
          <div className="inv-table-scroll modal-body">
            <table className="inv-table">
              <thead>
                <tr>
                  <th scope="col">{t('Tài khoản', 'Account')}</th>
                  <th scope="col">{t('Kết quả', 'Result')}</th>
                  <th scope="col">{t('Thời gian', 'Time')}</th>
                  <th scope="col">{t('Địa chỉ', 'Address')}</th>
                </tr>
              </thead>
              <tbody>
                {loginEvents.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      <strong>{entry.userName ?? t('Không xác định', 'Unknown')}</strong>
                      <small>
                        {entry.email ?? t('Tài khoản không tồn tại', 'Unknown account')}
                      </small>
                    </td>
                    <td>
                      {entry.succeeded ? t('Thành công', 'Success') : t('Thất bại', 'Failed')}
                    </td>
                    <td>{new Date(entry.createdAt).toLocaleString()}</td>
                    <td>{entry.remoteAddress || '—'}</td>
                  </tr>
                ))}
                {!loginEvents.length && (
                  <tr>
                    <td colSpan={4} className="inv-empty">
                      {t('Chưa có lịch sử đăng nhập.', 'No login history yet.')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
      {activityUser && (
        <Modal
          title={t(
            `Lịch sử hoạt động · ${activityUser.name}`,
            `Activity history · ${activityUser.name}`,
          )}
          onClose={() => {
            if (!busy) setActivityUser(null)
          }}
        >
          <div className="inv-table-scroll modal-body">
            <table className="inv-table">
              <thead>
                <tr>
                  <th scope="col">{t('Hoạt động', 'Activity')}</th>
                  <th scope="col">{t('Chi tiết', 'Details')}</th>
                  <th scope="col">{t('Thời gian', 'Time')}</th>
                </tr>
              </thead>
              <tbody>
                {activityEvents.map((event) => (
                  <tr key={event.id}>
                    <td>{activityLabel(event.action)}</td>
                    <td>
                      {event.description ??
                        (event.kind === 'login'
                          ? event.succeeded
                            ? t('Đăng nhập thành công', 'Sign-in succeeded')
                            : t('Sai thông tin đăng nhập', 'Invalid sign-in credentials')
                          : event.entityId
                            ? `${t('Mã liên quan', 'Related ID')}: ${event.entityId}`
                            : '—')}
                    </td>
                    <td>
                      <time dateTime={event.createdAt}>
                        {new Date(event.createdAt).toLocaleString()}
                      </time>
                    </td>
                  </tr>
                ))}
                {!activityEvents.length && (
                  <tr>
                    <td colSpan={3} className="inv-empty">
                      {t('Chưa ghi nhận hoạt động nào.', 'No activity recorded yet.')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
      {permissionUser && (
        <Modal
          title={t(`Phân quyền · ${permissionUser.name}`, `Permissions · ${permissionUser.name}`)}
          wide
          className="modal-permissions"
          onClose={() => {
            if (!busy) setPermissionUser(null)
          }}
        >
          {renderInvFormSection(model)}
        </Modal>
      )}
    </>
  )
}
