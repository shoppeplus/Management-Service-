import type { FormEvent } from 'react'
import { InventoryApiError, inventoryService } from '../../../inventory/service'
import type { InventoryAccountUser } from '../../../inventory/service'
import { useEmployeeDirectory } from './useEmployeeDirectory'

export function useEmployeeManagementModel({
  currentRole,
  onSessionExpired,
}: {
  currentRole: string
  onSessionExpired: () => void
}) {
  const previous = useEmployeeDirectory({ currentRole, onSessionExpired })
  const {
    t,
    busy,
    setBusy,
    setError,
    setNotice,
    passwordUser,
    setPasswordUser,
    permissionUser,
    setPermissionUser,
    permissionActions,
    setPermissionActions,
    defaultPermissions,
    setDefaultPermissions,
    selectedPermissions,
    setSelectedPermissions,
    setHistoryOpen,
    setLoginEvents,
    setActivityUser,
    setActivityEvents,
    roleUser,
    setRoleUser,
    selectedRole,
    setSelectedRole,
    loadUsers,
  } = previous

  const toggleUser = async (user: InventoryAccountUser) => {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await inventoryService.updateUser(user.id, { active: !user.active })
      setNotice(
        user.active
          ? t('Đã tạm khóa tài khoản nhân viên.', 'Employee account disabled.')
          : t('Đã kích hoạt tài khoản nhân viên.', 'Employee account enabled.'),
      )
      await loadUsers()
    } catch (cause) {
      if (cause instanceof InventoryApiError && cause.status === 401) onSessionExpired()
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không cập nhật được tài khoản.', 'Unable to update account.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const showRoleEditor = (user: InventoryAccountUser) => {
    setSelectedRole(user.role)
    setRoleUser(user)
  }

  const saveRole = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || !roleUser) return
    if (selectedRole === roleUser.role) {
      setRoleUser(null)
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await inventoryService.updateUser(roleUser.id, { role: selectedRole })
      setRoleUser(null)
      setNotice(
        t(
          'Đã cập nhật vai trò và thu hồi phiên đăng nhập cũ.',
          'Role updated; previous sessions were revoked.',
        ),
      )
      await loadUsers()
    } catch (cause) {
      if (cause instanceof InventoryApiError && cause.status === 401) onSessionExpired()
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không cập nhật được vai trò.', 'Unable to update the role.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const resetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || !passwordUser) return
    const formData = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await inventoryService.resetUserPassword(
        passwordUser.id,
        String(formData.get('password') ?? ''),
      )
      setPasswordUser(null)
      setNotice(
        t('Đã đặt lại mật khẩu và thu hồi các phiên cũ.', 'Password reset; old sessions revoked.'),
      )
    } catch (cause) {
      if (cause instanceof InventoryApiError && cause.status === 401) onSessionExpired()
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không đặt lại được mật khẩu.', 'Unable to reset password.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const showLoginHistory = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      setLoginEvents(await inventoryService.listLoginEvents())
      setHistoryOpen(true)
    } catch (cause) {
      if (cause instanceof InventoryApiError && cause.status === 401) onSessionExpired()
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được lịch sử đăng nhập.', 'Unable to load login history.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const showUserActivity = async (user: InventoryAccountUser) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      setActivityEvents(await inventoryService.listUserActivity(user.id))
      setActivityUser(user)
    } catch (cause) {
      if (cause instanceof InventoryApiError && cause.status === 401) onSessionExpired()
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được lịch sử hoạt động.', 'Unable to load activity history.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const showPermissions = async (user: InventoryAccountUser) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const catalog = await inventoryService.permissionCatalog()
      setPermissionActions(catalog.permissions)
      setDefaultPermissions(catalog.defaults[user.role] ?? [])
      setSelectedPermissions(user.permissions ?? catalog.defaults[user.role] ?? [])
      setPermissionUser(user)
    } catch (cause) {
      if (cause instanceof InventoryApiError && cause.status === 401) onSessionExpired()
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được danh mục quyền.', 'Unable to load permissions.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const updatePermissions = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || !permissionUser) return
    const selected = new Set(selectedPermissions)
    const defaults = new Set(defaultPermissions)
    const overrides = permissionActions.map((permission) => ({
      permission,
      granted:
        selected.has(permission) === defaults.has(permission) ? null : selected.has(permission),
    }))
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await inventoryService.updateUserPermissions(permissionUser.id, overrides)
      setPermissionUser(null)
      setNotice(
        t(
          'Đã cập nhật quyền và thu hồi các phiên cũ.',
          'Permissions updated; old sessions revoked.',
        ),
      )
      await loadUsers()
    } catch (cause) {
      if (cause instanceof InventoryApiError && cause.status === 401) onSessionExpired()
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không cập nhật được quyền.', 'Unable to update permissions.'),
      )
    } finally {
      setBusy(false)
    }
  }
  return {
    ...previous,
    currentRole,
    toggleUser,
    showRoleEditor,
    saveRole,
    resetPassword,
    showLoginHistory,
    showUserActivity,
    showPermissions,
    updatePermissions,
  }
}
export type EmployeeManagementViewState = ReturnType<typeof useEmployeeManagementModel>
