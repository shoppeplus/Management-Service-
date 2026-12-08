import type { FormEvent } from 'react'
import {
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  Clock3,
  Mail,
  Pencil,
  RefreshCw,
  UserRound,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ProfileData, Translate } from './profile-types'
import { formatDate, initials, roleLabel } from './profile-display'

export function ProfileOverviewTab({
  data,
  locale,
  t,
  editing,
  canManageTarget,
  busyAction,
  onSave,
}: {
  data: ProfileData
  locale: string
  t: Translate
  editing: boolean
  canManageTarget: boolean
  busyAction: string
  onSave: (event: FormEvent<HTMLFormElement>) => void
}) {
  const { summary } = data.detail
  const leadAssignment = data.assignments.find((assignment) => assignment.userId === data.user.id)
  const directReports = data.assignments.filter(
    (assignment) => assignment.leaderId === data.user.id,
  )
  return (
    <div className="employee-profile-content">
      {summary && (
        <section
          className="employee-profile-metrics"
          aria-label={t('Thống kê công việc', 'Work metrics')}
        >
          {[
            {
              label: t('Tổng công việc', 'Total jobs'),
              value: summary.total,
              icon: BriefcaseBusiness,
              tone: 'jobs',
            },
            {
              label: t('Đang thực hiện', 'In progress'),
              value: summary.inProgress,
              icon: Clock3,
              tone: 'active',
            },
            {
              label: t('Hoàn thành', 'Completed'),
              value: summary.completed,
              icon: CheckCircle2,
              tone: 'complete',
            },
            {
              label: t('Chưa hoàn thành', 'Not completed'),
              value: summary.notCompleted,
              icon: RefreshCw,
              tone: 'pending',
            },
          ].map(({ label, value, icon: Icon, tone }) => (
            <article className={`employee-profile-metric tone-${tone}`} key={label}>
              <span>
                <Icon size={17} />
              </span>
              <div>
                <p>{label}</p>
                <strong>{value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')}</strong>
              </div>
            </article>
          ))}
        </section>
      )}

      {editing && canManageTarget && (
        <section className="employee-profile-card employee-profile-edit-card">
          <div className="employee-profile-section-heading">
            <div>
              <span className="employee-profile-section-icon">
                <Pencil size={16} />
              </span>
              <h2>{t('Thông tin hồ sơ', 'Profile information')}</h2>
            </div>
            <p>
              {t(
                'Chỉnh sửa thông tin tài khoản nhân viên.',
                'Edit the employee account information.',
              )}
            </p>
          </div>
          <form className="employee-profile-form" onSubmit={onSave}>
            <label>
              <span>{t('Họ và tên', 'Full name')}</span>
              <input
                name="name"
                defaultValue={data.user.name}
                minLength={2}
                maxLength={200}
                required
              />
            </label>
            <label>
              <span>{t('Email đăng nhập', 'Login email')}</span>
              <input
                name="email"
                type="email"
                defaultValue={data.user.email ?? ''}
                maxLength={254}
                required
              />
            </label>
            <div className="employee-profile-form-actions">
              <button className="employee-profile-button is-primary" disabled={Boolean(busyAction)}>
                {busyAction === 'profile' ? (
                  <RefreshCw size={15} className="spin" />
                ) : (
                  <Check size={15} />
                )}
                {t('Lưu thay đổi', 'Save changes')}
              </button>
            </div>
            <p className="employee-profile-hint">
              {t(
                'Hệ thống hiện chỉ lưu tên và email cho hồ sơ cá nhân; chưa có trường dữ liệu điện thoại, địa chỉ hoặc chức danh riêng.',
                'The current account profile stores name and email only; phone, address, and a separate job-title field are not available.',
              )}
            </p>
          </form>
        </section>
      )}

      <div className="employee-profile-columns">
        <section className="employee-profile-card">
          <div className="employee-profile-section-heading">
            <div>
              <span className="employee-profile-section-icon">
                <UserRound size={16} />
              </span>
              <h2>{t('Thông tin cá nhân', 'Personal information')}</h2>
            </div>
            <p>
              {t(
                'Thông tin tài khoản hiện có trong hệ thống.',
                'Account information currently stored in the system.',
              )}
            </p>
          </div>
          <dl className="employee-profile-details">
            <div>
              <dt>{t('Họ và tên', 'Full name')}</dt>
              <dd>{data.user.name}</dd>
            </div>
            <div>
              <dt>{t('Email đăng nhập', 'Login email')}</dt>
              <dd>
                <Mail size={14} />
                {data.user.email || '—'}
              </dd>
            </div>
            <div>
              <dt>{t('Lần hoạt động gần nhất', 'Last activity')}</dt>
              <dd>{formatDate(data.user.lastActivityAt, locale, true)}</dd>
            </div>
            <div>
              <dt>{t('Tình trạng trực tuyến', 'Online status')}</dt>
              <dd>
                {data.user.isOnline ? t('Đang trực tuyến', 'Online') : t('Ngoại tuyến', 'Offline')}
              </dd>
            </div>
          </dl>
        </section>

        <section className="employee-profile-card">
          <div className="employee-profile-section-heading">
            <div>
              <span className="employee-profile-section-icon">
                <Users size={16} />
              </span>
              <h2>{t('Nhóm & phạm vi phụ trách', 'Team & responsibilities')}</h2>
            </div>
            <Link to="/team-jobs">{t('Quản lý nhóm', 'Manage teams')}</Link>
          </div>
          <dl className="employee-profile-details">
            <div>
              <dt>{t('Trưởng nhóm', 'Team leader')}</dt>
              <dd>
                {leadAssignment ? (
                  <Link to={`/admin/employees/${encodeURIComponent(leadAssignment.leaderId)}`}>
                    {leadAssignment.leaderName}
                  </Link>
                ) : data.user.role === 'manager' ? (
                  t('Trưởng nhóm', 'Team leader')
                ) : (
                  t('Chưa phân nhóm', 'Unassigned')
                )}
              </dd>
            </div>
            <div>
              <dt>{t('Thành viên trực tiếp', 'Direct reports')}</dt>
              <dd>{directReports.length}</dd>
            </div>
          </dl>
          {directReports.length > 0 && (
            <div className="employee-profile-member-list">
              {directReports.map((member) => (
                <Link
                  key={member.userId}
                  to={`/admin/employees/${encodeURIComponent(member.userId)}`}
                >
                  <span className="employee-profile-member-avatar">
                    {initials(member.userName)}
                  </span>
                  <span>
                    {member.userName}
                    <small>{roleLabel(member.userRole, t)}</small>
                  </span>
                  <span
                    className={`employee-profile-member-state ${member.userActive ? 'is-active' : ''}`}
                  />
                </Link>
              ))}
            </div>
          )}
          <div className="employee-profile-scope-list">
            <span>{t('Danh mục phụ trách', 'Assigned categories')}</span>
            {data.scopes.length ? (
              <div>
                {data.scopes.map((scope) => (
                  <span className="employee-profile-category" key={scope.id}>
                    {scope.category}
                  </span>
                ))}
              </div>
            ) : (
              <p>
                {t(
                  'Chưa thiết lập phạm vi danh mục riêng.',
                  'No specific category scope has been set.',
                )}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
