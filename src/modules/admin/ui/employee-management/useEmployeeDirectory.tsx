import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useI18n } from '../../../../i18n'
import { InventoryApiError, inventoryService } from '../../../inventory/service'
import type {
  InventoryAccountActivity,
  InventoryAccountUser,
  InventoryLoginEvent,
} from '../../../inventory/service'
import { roles, permissionLabels } from '../employeePermissions'
import type { PermissionGroupKey } from '../employeePermissions'

export function useEmployeeDirectory({
  currentRole,
  onSessionExpired,
}: {
  currentRole: string
  onSessionExpired: () => void
}) {
  const { t } = useI18n()
  const [users, setUsers] = useState<InventoryAccountUser[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [passwordUser, setPasswordUser] = useState<InventoryAccountUser | null>(null)
  const [permissionUser, setPermissionUser] = useState<InventoryAccountUser | null>(null)
  const [permissionActions, setPermissionActions] = useState<string[]>([])
  const [defaultPermissions, setDefaultPermissions] = useState<string[]>([])
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [loginEvents, setLoginEvents] = useState<InventoryLoginEvent[]>([])
  const [activityUser, setActivityUser] = useState<InventoryAccountUser | null>(null)
  const [activityEvents, setActivityEvents] = useState<InventoryAccountActivity[]>([])
  const [query, setQuery] = useState('')
  const [currentTime, setCurrentTime] = useState(() => Date.now())
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [roleUser, setRoleUser] = useState<InventoryAccountUser | null>(null)
  const [selectedRole, setSelectedRole] = useState('')
  const [newUserRole, setNewUserRole] = useState('staff')
  const assignableRoles = roles.filter((role) => currentRole !== 'admin' || role !== 'admin')
  const filteredUsers = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    return users.filter((user) => {
      const matchesQuery =
        !normalizedQuery ||
        `${user.name} ${user.email ?? ''}`.toLocaleLowerCase().includes(normalizedQuery)
      const matchesRole = roleFilter === 'all' || user.role === roleFilter
      const matchesStatus =
        statusFilter === 'all' || (statusFilter === 'active' ? user.active : !user.active)
      return matchesQuery && matchesRole && matchesStatus
    })
  }, [query, roleFilter, statusFilter, users])
  const groupedPermissions = permissionActions.reduce<
    Partial<Record<PermissionGroupKey, string[]>>
  >((groups, permission) => {
    const group = permissionLabels[permission]?.group ?? 'other'
    const current = groups[group] ?? []
    current.push(permission)
    groups[group] = current
    return groups
  }, {})
  const selectedPermissionCount = permissionActions.filter((permission) =>
    selectedPermissions.includes(permission),
  ).length
  const activeCount = users.filter((user) => user.active).length
  const isUserOnline = (user: InventoryAccountUser) =>
    user.isOnline &&
    user.lastActivityAt !== null &&
    Date.parse(user.lastActivityAt) >= currentTime - 5 * 60 * 1000
  const onlineCount = users.filter(isUserOnline).length
  const privilegedCount = users.filter((user) => ['admin', 'manager'].includes(user.role)).length

  const roleName = (role: string) =>
    ({
      owner: t('F0 – Chủ doanh nghiệp (Admin)', 'F0 – Owner (Admin)'),
      admin: t('F0 – Quản trị viên (Admin)', 'F0 – Administrator'),
      manager: t('F1 – Trưởng nhóm (Leader)', 'F1 – Team Leader'),
      staff: t('F2 – Nhân viên (Member)', 'F2 – Team Member'),
      accountant: t('F2 – Kế toán', 'F2 – Accountant'),
      receiver: t('F2 – Nhân viên kho', 'F2 – Stock operator'),
      issuer: t('F2 – Nhân viên xuất hàng', 'F2 – Issuing'),
      counter: t('F2 – Nhân viên kiểm kê', 'F2 – Stock counting'),
      approver: t('F2 – Người duyệt chứng từ', 'F2 – Approver'),
      viewer: t('F2 – Chỉ xem', 'F2 – Read only'),
    })[role] ?? role
  const roleDescription = (role: string) =>
    ({
      owner: t('Toàn quyền quản trị doanh nghiệp.', 'Full business administration.'),
      admin: t(
        'Quản trị, báo cáo và phân tích; không có quyền nghiệp vụ theo mặc định.',
        'Administration, reports and insights; no operational access by default.',
      ),
      manager: t(
        'Quản lý các nghiệp vụ bán hàng, chăm sóc và kho.',
        'Manages sales, care and inventory operations.',
      ),
      accountant: t(
        'Kiểm tra và duyệt đơn mua trước khi kho được nhận hàng.',
        'Reviews and approves purchase orders before inventory can receive goods.',
      ),
      receiver: t(
        'Quản lý sản phẩm và xử lý chứng từ kho được phân quyền; không nhận đơn mua trực tiếp.',
        'Manages products and permitted stock documents; cannot receive purchase orders directly.',
      ),
      issuer: t('Tạo và xử lý đơn bán.', 'Creates and processes sales orders.'),
      counter: t('Ghi nhận kiểm kê kho.', 'Records inventory counts.'),
      approver: t('Duyệt chứng từ và kiểm kê.', 'Approves documents and stocktakes.'),
      staff: t(
        'Xử lý công việc và hội thoại được giao.',
        'Handles assigned work and conversations.',
      ),
      viewer: t('Chỉ xem dữ liệu được cấp.', 'Read-only access to assigned data.'),
    })[role] ?? t('Quyền tùy chỉnh theo tài khoản.', 'Custom account permissions.')
  const activityLabel = (action: string) => {
    const labels: Record<string, [string, string]> = {
      'login.success': ['Đăng nhập thành công', 'Signed in'],
      'login.failure': ['Đăng nhập thất bại', 'Sign-in failed'],
      'account.user.create': ['Tạo tài khoản', 'Created an account'],
      'account.user.update': ['Cập nhật tài khoản', 'Updated an account'],
      'account.user.permissions.update': ['Thay đổi quyền', 'Changed permissions'],
      'account.user.password.reset': ['Đặt lại mật khẩu', 'Reset a password'],
      'account.password.change': ['Đổi mật khẩu', 'Changed password'],
      'customer.created': ['Tạo khách hàng', 'Created a customer'],
      'customer.updated': ['Cập nhật khách hàng', 'Updated a customer'],
      'conversation.updated': ['Cập nhật hội thoại', 'Updated a conversation'],
      'conversation.message.sent': ['Gửi tin nhắn', 'Sent a message'],
      'conversation.note.created': ['Thêm ghi chú hội thoại', 'Added a conversation note'],
      'order.created': ['Tạo đơn hàng', 'Created an order'],
      'shipment.created': ['Tạo vận đơn', 'Created a shipment'],
      'ticket.created': ['Tạo yêu cầu chăm sóc', 'Created a care ticket'],
    }
    const knownLabel = labels[action]
    if (knownLabel) return t(knownLabel[0], knownLabel[1])
    return action.replace(/[._-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toLocaleUpperCase())
  }

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setUsers(await inventoryService.listUsers())
    } catch (cause) {
      if (cause instanceof InventoryApiError && cause.status === 401) onSessionExpired()
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được nhân viên.', 'Unable to load employees.'),
      )
    } finally {
      setLoading(false)
    }
  }, [onSessionExpired, t])

  useEffect(() => {
    void loadUsers()
  }, [loadUsers])

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!document.hidden) setCurrentTime(Date.now())
    }, 30_000)
    return () => window.clearInterval(interval)
  }, [])

  const createUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const formData = new FormData(event.currentTarget)
    const input = {
      name: String(formData.get('name') ?? '').trim(),
      email: String(formData.get('email') ?? '').trim(),
      password: String(formData.get('password') ?? ''),
      role: String(formData.get('role') ?? 'receiver'),
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await inventoryService.createUser(input)
      setFormOpen(false)
      setNotice(t('Đã tạo tài khoản nhân viên.', 'Employee account created.'))
      await loadUsers()
    } catch (cause) {
      if (cause instanceof InventoryApiError && cause.status === 401) onSessionExpired()
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tạo được tài khoản.', 'Unable to create account.'),
      )
    } finally {
      setBusy(false)
    }
  }
  return {
    currentRole,
    onSessionExpired,
    t,
    users,
    loading,
    busy,
    setBusy,
    error,
    setError,
    notice,
    setNotice,
    formOpen,
    setFormOpen,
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
    historyOpen,
    setHistoryOpen,
    loginEvents,
    setLoginEvents,
    activityUser,
    setActivityUser,
    activityEvents,
    setActivityEvents,
    query,
    setQuery,
    roleFilter,
    setRoleFilter,
    statusFilter,
    setStatusFilter,
    roleUser,
    setRoleUser,
    selectedRole,
    setSelectedRole,
    newUserRole,
    setNewUserRole,
    assignableRoles,
    filteredUsers,
    groupedPermissions,
    selectedPermissionCount,
    activeCount,
    isUserOnline,
    onlineCount,
    privilegedCount,
    roleName,
    roleDescription,
    activityLabel,
    loadUsers,
    createUser,
  }
}
