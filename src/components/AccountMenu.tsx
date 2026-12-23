import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ChevronDown, KeyRound, LogOut } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useI18n } from '../i18n'
import { useAppAccess } from '../lib/access'
import { STANDALONE_DEMO } from '../lib/featureFlags'
import { InventoryApiError, inventoryService } from '../services/inventory'
import type { InventoryAccountSession } from '../services/inventory'
import { ACCT } from './navigationClasses'

const roleLabel = (role: string, t: (vi: string, en: string) => string) =>
  ({
    owner: t('F0 · Chủ doanh nghiệp', 'F0 · Owner'),
    admin: t('F0 · Quản trị viên', 'F0 · Administrator'),
    manager: t('F1 · Quản lý (Leader)', 'F1 · Manager (Leader)'),
    accountant: t('F2 · Kế toán', 'F2 · Accountant'),
    receiver: t('F2 · Nhân viên kho', 'F2 · Stock operator'),
    issuer: t('F2 · Nhân viên xuất hàng', 'F2 · Stock issuer'),
    counter: t('F2 · Nhân viên kiểm kê', 'F2 · Stock counter'),
    approver: t('F2 · Người duyệt chứng từ', 'F2 · Approver'),
    staff: t('F2 · Nhân viên (Member)', 'F2 · Staff (Member)'),
    viewer: t('F2 · Chỉ xem', 'F2 · Read only'),
  })[role] ?? role

const permissionLabel = (permission: string, t: (vi: string, en: string) => string) => {
  const labels: Record<string, [string, string]> = {
    'account.users.manage': ['Quản lý tài khoản', 'Manage accounts'],
    'warehouse.create': ['Tạo kho', 'Create warehouses'],
    'warehouse.update': ['Sửa kho', 'Update warehouses'],
    'location.create': ['Tạo vị trí kho', 'Create locations'],
    'supplier.create': ['Tạo nhà cung cấp', 'Create suppliers'],
    'supplier.update': ['Sửa nhà cung cấp', 'Update suppliers'],
    'sku.create': ['Thêm sản phẩm', 'Add products'],
    'sku.update': ['Sửa sản phẩm', 'Edit products'],
    'sku.import': ['Nhập danh sách sản phẩm', 'Import products'],
    'document.create': ['Tạo chứng từ kho', 'Create stock documents'],
    'document.approve': ['Duyệt chứng từ kho', 'Approve stock documents'],
    'document.post': ['Ghi sổ chứng từ kho', 'Post stock documents'],
    'document.cancel': ['Hủy chứng từ kho', 'Cancel stock documents'],
    'document.transfer_receive': ['Nhận hàng chuyển kho', 'Receive transfers'],
    'reservation.create': ['Giữ hàng', 'Reserve stock'],
    'reservation.release': ['Giải phóng hàng giữ', 'Release reservations'],
    'purchaseOrder.create': ['Tạo đơn mua hàng', 'Create purchase orders'],
    'purchaseOrder.approve': ['Duyệt đơn mua hàng', 'Approve purchase orders'],
    'purchaseOrder.cancel': ['Hủy đơn mua hàng', 'Cancel purchase orders'],
    'purchaseOrder.receive': ['Nhận hàng mua', 'Receive purchase orders'],
    'count.create': ['Tạo phiên kiểm kê', 'Create stocktakes'],
    'count.record': ['Ghi số liệu kiểm kê', 'Record stocktake counts'],
    'count.approve': ['Duyệt kiểm kê', 'Approve stocktakes'],
    'warranty.create': ['Tạo hồ sơ bảo hành', 'Create warranty cases'],
    'warranty.transition': ['Cập nhật bảo hành', 'Update warranty cases'],
    'quality.reclassify': ['Phân loại chất lượng', 'Reclassify stock quality'],
    'config.update': ['Sửa cấu hình kho', 'Update inventory settings'],
    'salesOrder.create': ['Tạo đơn bán', 'Create sales orders'],
    'salesOrder.confirm': ['Xác nhận đơn bán', 'Confirm sales orders'],
    'salesOrder.cancel': ['Hủy đơn bán', 'Cancel sales orders'],
    'salesOrder.fulfill': ['Xuất hàng bán', 'Fulfill sales orders'],
    'salesOrder.return': ['Nhận hàng bán trả', 'Process sales returns'],
    'team.read': ['Xem danh sách nhóm', 'View team assignments'],
    'team.manage': ['Quản lý phân nhóm & phạm vi', 'Manage team & product scopes'],
    'jobs.read': ['Xem công việc', 'View work jobs'],
    'jobs.assign': ['Giao việc toàn doanh nghiệp', 'Assign tenant jobs'],
    'jobs.assign_team': ['Giao việc trong nhóm', 'Assign team jobs'],
    'jobs.execute': ['Cập nhật & báo cáo công việc', 'Execute & report jobs'],
  }
  const value = labels[permission]
  return value ? t(value[0], value[1]) : permission
}

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => Array.from(part)[0] ?? '')
    .join('')
    .toLocaleUpperCase()

const roleTier = (role: string) =>
  role === 'owner' || role === 'admin' ? 'F0' : role === 'manager' ? 'F1' : 'F2'

type AccountMenuProps = { expanded?: boolean; onOpenChange?: (open: boolean) => void }

export default function AccountMenu({ expanded = false, onOpenChange }: AccountMenuProps) {
  const { t } = useI18n()
  const { permissions } = useAppAccess()
  const navigate = useNavigate()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [session, setSession] = useState<InventoryAccountSession | null>(null)
  const [checked, setChecked] = useState(false)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [sessionError, setSessionError] = useState('')
  const [passwordOpen, setPasswordOpen] = useState(false)
  useEffect(() => onOpenChange?.(open), [onOpenChange, open])

  useEffect(() => {
    if (STANDALONE_DEMO) return
    let active = true
    void inventoryService
      .checkSession(permissions)
      .then((value) => {
        if (active) setSession(value)
      })
      .catch((cause) => {
        if (!active) return
        if (cause instanceof InventoryApiError && cause.status === 401) setSession(null)
        else
          setSessionError(
            cause instanceof Error
              ? cause.message
              : t('Không thể tải thông tin tài khoản.', 'Unable to load account information.'),
          )
      })
      .finally(() => {
        if (active) setChecked(true)
      })
    return () => {
      active = false
    }
  }, [permissions, t])

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      if (root.current?.contains(document.activeElement)) trigger.current?.focus()
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeEscape)
    }
  }, [open])

  const signOut = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await inventoryService.logout()
      setSession(null)
      setOpen(false)
      navigate('/login')
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t('Không thể đăng xuất.', 'Unable to sign out.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const values = new FormData(form)
    const currentPassword = String(values.get('currentPassword') ?? '')
    const newPassword = String(values.get('newPassword') ?? '')
    if (newPassword !== String(values.get('confirmPassword') ?? '')) {
      setError(t('Mật khẩu mới nhập lại chưa khớp.', 'The new passwords do not match.'))
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await inventoryService.changePassword(currentPassword, newPassword)
      form.reset()
      setPasswordOpen(false)
      setNotice(
        t(
          'Đã đổi mật khẩu. Các phiên đăng nhập khác đã bị thu hồi.',
          'Password changed. Other signed-in sessions have been revoked.',
        ),
      )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể đổi mật khẩu.', 'Unable to change password.'),
      )
    } finally {
      setBusy(false)
    }
  }

  if (STANDALONE_DEMO) return null
  if (!checked || !session)
    return (
      <div className={ACCT.root(expanded)}>
        <Link
          to="/login"
          className={ACCT.trigger(expanded)}
          aria-label={t('Đăng nhập hoặc đăng ký tài khoản', 'Sign in or create an account')}
          title={sessionError || t('Tài khoản kho', 'Inventory account')}
        >
          <span className={ACCT.avatar} aria-hidden="true">
            ?
          </span>
          {expanded && (
            <span className={ACCT.meta}>
              <strong className="truncate text-[12.5px] text-[#1f2230]">
                {t('Tài khoản', 'Account')}
              </strong>
              <span className={ACCT.role}>{t('Đăng nhập để tiếp tục', 'Sign in to continue')}</span>
            </span>
          )}
        </Link>
      </div>
    )

  return (
    <div className={ACCT.root(expanded)} ref={root}>
      <button
        ref={trigger}
        type="button"
        className={ACCT.trigger(expanded)}
        aria-label={t(`Tài khoản ${session.user.name}`, `Account for ${session.user.name}`)}
        aria-expanded={open}
        aria-controls="signed-in-account"
        title={t('Thông tin tài khoản', 'Account information')}
        onClick={() => {
          setError('')
          setOpen((value) => !value)
        }}
      >
        <span className={ACCT.avatar} aria-hidden="true">
          {initials(session.user.name)}
          <span className={ACCT.avatarStatus} />
        </span>
        {expanded && (
          <span className={ACCT.meta}>
            <span className={ACCT.nameRow}>
              <strong>{session.user.name}</strong>
              <span className={ACCT.roleBadge}>{roleTier(session.user.role)}</span>
            </span>
            <span className={`${ACCT.role} truncate`}>{roleLabel(session.user.role, t)}</span>
            <small className={ACCT.scope}>{session.tenant.name}</small>
          </span>
        )}
        {expanded && <ChevronDown className={ACCT.chevron(open)} size={15} aria-hidden="true" />}
      </button>
      {open && (
        <section
          id="signed-in-account"
          className={ACCT.popover}
          role="dialog"
          aria-label={t('Thông tin tài khoản', 'Account information')}
        >
          <header className={ACCT.popoverHeading}>
            <div className={ACCT.avatarLarge}>{initials(session.user.name)}</div>
            <div>
              <strong>{session.user.name}</strong>
              <span>{roleLabel(session.user.role, t)}</span>
            </div>
          </header>
          <dl className={ACCT.details}>
            <div>
              <dt>{t('Email', 'Email')}</dt>
              <dd>{session.user.email || '—'}</dd>
            </div>
            <div>
              <dt>{t('Doanh nghiệp', 'Business')}</dt>
              <dd>{session.tenant.name}</dd>
            </div>
            <div>
              <dt>{t('Trạng thái', 'Status')}</dt>
              <dd>{t('Đang hoạt động', 'Active')}</dd>
            </div>
          </dl>
          <button
            type="button"
            className={ACCT.passwordToggle}
            aria-expanded={passwordOpen}
            onClick={() => {
              setError('')
              setNotice('')
              setPasswordOpen((value) => !value)
            }}
          >
            <KeyRound size={15} />
            {t('Đổi mật khẩu', 'Change password')}
          </button>
          {passwordOpen && (
            <form className={ACCT.passwordForm} onSubmit={(event) => void changePassword(event)}>
              <label>
                {t('Mật khẩu hiện tại', 'Current password')}
                <input
                  type="password"
                  name="currentPassword"
                  autoComplete="current-password"
                  maxLength={128}
                  required
                />
              </label>
              <label>
                {t('Mật khẩu mới', 'New password')}
                <input
                  type="password"
                  name="newPassword"
                  autoComplete="new-password"
                  minLength={10}
                  maxLength={128}
                  required
                />
              </label>
              <label>
                {t('Nhập lại mật khẩu mới', 'Confirm new password')}
                <input
                  type="password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  minLength={10}
                  maxLength={128}
                  required
                />
              </label>
              <button type="submit" className="button button-primary" disabled={busy}>
                {busy
                  ? t('Đang cập nhật…', 'Updating…')
                  : t('Lưu mật khẩu mới', 'Save new password')}
              </button>
            </form>
          )}
          <details className={ACCT.permissions}>
            <summary>
              {t('Quyền được cấp', 'Assigned permissions')} ({session.permissions.length})
            </summary>
            {session.permissions.length ? (
              <ul>
                {session.permissions.map((permission) => (
                  <li key={permission}>{permissionLabel(permission, t)}</li>
                ))}
              </ul>
            ) : (
              <p>{t('Chưa được cấp quyền thao tác.', 'No operational permissions assigned.')}</p>
            )}
          </details>
          {error && (
            <p className={ACCT.error} role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className={ACCT.success} role="status">
              {notice}
            </p>
          )}
          <button
            type="button"
            className={ACCT.signout}
            disabled={busy}
            onClick={() => void signOut()}
          >
            <LogOut size={15} />
            {busy ? t('Đang đăng xuất…', 'Signing out…') : t('Đăng xuất', 'Sign out')}
          </button>
        </section>
      )}
    </div>
  )
}
