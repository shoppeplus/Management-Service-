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
import { PROF } from './profileClasses'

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
      <header className={PROF.hero}>
        <div className={PROF.identity}>
          <span className={PROF.avatar} aria-hidden="true">
            {initials(data.user.name)}
          </span>
          <div className={PROF.heading}>
            <span className={PROF.eyebrow}>{t('HỒ SƠ NHÂN VIÊN', 'EMPLOYEE PROFILE')}</span>
            <h1>{data.user.name}</h1>
            <div className={PROF.badges}>
              <span
                className={`${PROF.badge} ${data.user.active ? PROF.badgeActive : PROF.badgeInactive}`}
              >
                {data.user.active ? t('Đang hoạt động', 'Active') : t('Đã khóa', 'Locked')}
              </span>
              <span className={`${PROF.badge} ${PROF.badgeRole}`}>
                {roleLabel(data.user.role, t)}
              </span>
              {data.user.isOnline && (
                <span className={`${PROF.badge} ${PROF.badgeOnline}`}>
                  {t('Đang trực tuyến', 'Online')}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className={PROF.heroActions}>
          {canManageTarget && (
            <>
              <button type="button" className={PROF.btnSecondary} onClick={onToggleEditing}>
                <Pencil size={15} />
                {editing
                  ? t('Đóng chỉnh sửa', 'Close editor')
                  : t('Chỉnh sửa hồ sơ', 'Edit profile')}
              </button>
              <button
                type="button"
                className={data.user.active ? PROF.btnDanger : PROF.btnPrimary}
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
      <nav className={PROF.tabs} role="tablist" aria-label={t('Mục hồ sơ', 'Profile sections')}>
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? PROF.tabActive : PROF.tab}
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
