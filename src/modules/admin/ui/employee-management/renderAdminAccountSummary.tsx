import { Search } from 'lucide-react'
import { ADM } from '../../../../components/adminReportClasses'
import { INV } from '../../../../components/inventoryShellClasses'
import { roles } from '../employeePermissions'
import type { EmployeeManagementViewState } from './useEmployeeManagementModel'
import { renderInvActions } from './renderInvActions'

export function renderAdminAccountSummary(model: EmployeeManagementViewState) {
  const {
    t,
    users,
    query,
    setQuery,
    roleFilter,
    setRoleFilter,
    statusFilter,
    setStatusFilter,
    activeCount,
    onlineCount,
    privilegedCount,
    roleName,
  } = model
  return (
    <>
      <div className={ADM.accountSummary} aria-label={t('Tổng quan tài khoản', 'Account summary')}>
        <article>
          <span>{t('Tổng tài khoản', 'Total accounts')}</span>
          <strong>{users.length}</strong>
          <small>{t('Trong doanh nghiệp', 'In this business')}</small>
        </article>
        <article>
          <span>{t('Đang hoạt động', 'Active now')}</span>
          <strong>{onlineCount}</strong>
          <small>{t('Có hoạt động trong 5 phút', 'Active within 5 minutes')}</small>
        </article>
        <article>
          <span>{t('Đã tạm khóa', 'Suspended')}</span>
          <strong>{users.length - activeCount}</strong>
          <small>{t('Không thể đăng nhập', 'Cannot sign in')}</small>
        </article>
        <article>
          <span>{t('Quản trị & quản lý', 'Admins & managers')}</span>
          <strong>{privilegedCount}</strong>
          <small>{t('Tài khoản có quyền quản lý', 'Accounts with management roles')}</small>
        </article>
      </div>
      <div className={ADM.accountFilters}>
        <label>
          <span>{t('Tìm nhân viên', 'Search employees')}</span>
          <div className="relative">
            <Search
              size={15}
              className="absolute top-[11px] left-[10px] text-[#9a97a6]"
              aria-hidden="true"
            />
            <input
              className="!pl-8"
              aria-label={t('Tìm theo tên hoặc email', 'Search by name or email')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('Tên hoặc email đăng nhập', 'Name or sign-in email')}
            />
          </div>
        </label>
        <label>
          <span>{t('Vai trò', 'Role')}</span>
          <select
            aria-label={t('Lọc theo vai trò', 'Filter by role')}
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
          >
            <option value="all">{t('Tất cả vai trò', 'All roles')}</option>
            {[...new Set(['owner', ...roles, ...users.map((user) => user.role)])].map((role) => (
              <option key={role} value={role}>
                {roleName(role)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{t('Quyền đăng nhập', 'Account access')}</span>
          <select
            aria-label={t('Lọc theo trạng thái', 'Filter by status')}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">{t('Tất cả trạng thái', 'All statuses')}</option>
            <option value="active">{t('Được phép đăng nhập', 'Sign-in enabled')}</option>
            <option value="inactive">{t('Đã khóa', 'Suspended')}</option>
          </select>
        </label>
      </div>
      <div className={INV.tableScroll}>
        <table className={ADM.accountTable}>
          <thead>
            <tr>
              <th scope="col">{t('Nhân viên & tài khoản', 'Employee & account')}</th>
              <th scope="col">{t('Vai trò', 'Role')}</th>
              <th scope="col">{t('Quyền phân hệ', 'Module permissions')}</th>
              <th scope="col">{t('Hoạt động thực tế', 'Recent activity')}</th>
              <th scope="col">{t('Quyền đăng nhập', 'Account access')}</th>
              <th scope="col">{t('Thao tác', 'Actions')}</th>
            </tr>
          </thead>
          {renderInvActions(model)}
        </table>
      </div>
    </>
  )
}
