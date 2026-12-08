import {
  BriefcaseBusiness,
  ChartColumn,
  Clock3,
  LockKeyhole,
  Pencil,
  ShieldCheck,
  UnlockKeyhole,
  UserRound,
} from 'lucide-react'
import type { ProfileData, ProfileTab, Translate } from './profile-types'
import { initials, roleLabel } from './profile-display'

export function EmployeeProfileHeader({
  data,
  tab,
  setTab,
  canManageTarget,
  editing,
  busyAction,
  t,
  onToggleEditing,
  onToggleActive,
}: {
  data: ProfileData
  tab: ProfileTab
  setTab: (tab: ProfileTab) => void
  canManageTarget: boolean
  editing: boolean
  busyAction: string
  t: Translate
  onToggleEditing: () => void
  onToggleActive: () => void
}) {
  const tabs: { id: ProfileTab; label: string; icon: typeof UserRound }[] = [
    { id: 'overview', label: t('Tổng quan', 'Overview'), icon: UserRound },
    { id: 'work', label: t('Công việc', 'Work'), icon: BriefcaseBusiness },
    { id: 'performance', label: t('Hiệu suất', 'Performance'), icon: ChartColumn },
    { id: 'access', label: t('Vai trò & quyền', 'Role & access'), icon: ShieldCheck },
    { id: 'activity', label: t('Lịch sử hoạt động', 'Activity'), icon: Clock3 },
  ]
  return (
    <>
      <header className="employee-profile-hero">
        <div className="employee-profile-identity">
          <span className="employee-profile-avatar" aria-hidden="true">
            {initials(data.user.name)}
          </span>
          <div className="employee-profile-heading">
            <span className="employee-profile-eyebrow">
              {t('HỒ SƠ NHÂN VIÊN', 'EMPLOYEE PROFILE')}
            </span>
            <h1>{data.user.name}</h1>
            <div className="employee-profile-badges">
              <span
                className={`employee-profile-badge ${data.user.active ? 'is-active' : 'is-inactive'}`}
              >
                {data.user.active ? t('Đang hoạt động', 'Active') : t('Đã khóa', 'Locked')}
              </span>
              <span className="employee-profile-badge is-role">{roleLabel(data.user.role, t)}</span>
              {data.user.isOnline && (
                <span className="employee-profile-badge is-online">
                  {t('Đang trực tuyến', 'Online')}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="employee-profile-hero-actions">
          {canManageTarget && (
            <>
              <button
                type="button"
                className="employee-profile-button is-secondary"
                onClick={onToggleEditing}
              >
                <Pencil size={15} />
                {editing
                  ? t('Đóng chỉnh sửa', 'Close editor')
                  : t('Chỉnh sửa hồ sơ', 'Edit profile')}
              </button>
              <button
                type="button"
                className={`employee-profile-button ${data.user.active ? 'is-danger' : 'is-primary'}`}
                disabled={Boolean(busyAction)}
                onClick={onToggleActive}
              >
                {data.user.active ? <LockKeyhole size={15} /> : <UnlockKeyhole size={15} />}
                {data.user.active
                  ? t('Khóa tài khoản', 'Lock account')
                  : t('Mở khóa tài khoản', 'Unlock account')}
              </button>
            </>
          )}
        </div>
      </header>
      <nav
        className="employee-profile-tabs"
        role="tablist"
        aria-label={t('Mục hồ sơ', 'Profile sections')}
      >
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'is-active' : ''}
            onClick={() => setTab(id)}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </nav>
    </>
  )
}
