import type { EmployeeJobStatus } from '../types'
import type { Translate } from './profile-types'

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

export const jobStatusLabels: Record<EmployeeJobStatus, [string, string]> = {
  pending: ['Chờ xử lý', 'Pending'],
  in_progress: ['Đang thực hiện', 'In progress'],
  completed: ['Hoàn thành', 'Completed'],
  failed: ['Thất bại', 'Failed'],
}

export const permissionDomains: Record<string, [string, string]> = {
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

export function roleLabel(role: string, t: Translate) {
  const [vi, en] = roleLabels[role] ?? [role, role]
  return t(vi, en)
}

export function permissionLabel(permission: string, t: Translate) {
  const [domain, action] = permission.split('.')
  const domainLabels = permissionDomains[domain] ?? [domain, domain]
  const actionLabels = permissionActions[action] ?? [action, action]
  return `${t(domainLabels[0], domainLabels[1])} · ${t(actionLabels[0], actionLabels[1])}`
}

export function formatDate(value: string | null, locale: string, withTime = false) {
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

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part.charAt(0))
    .join('')
    .toLocaleUpperCase()
}

export function activityLabel(action: string, t: Translate) {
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
