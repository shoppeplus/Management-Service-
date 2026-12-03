import { useEffect, useMemo, useState } from 'react'
import type { ChangeEvent } from 'react'
import { ArrowRight, BriefcaseBusiness, CheckCircle2, Clock3, Search, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { periodStartFor } from '../modules/employee-overview/domain'
import { employeeOverviewService } from '../modules/employee-overview/service'
import type { EmployeeOverview } from '../modules/employee-overview/types'
import '../modules/employee-overview/employee-overview.css'

function roleLabel(role: string, t: (vi: string, en: string) => string) {
  if (role === 'manager') return t('Leader', 'Leader')
  if (role === 'owner' || role === 'admin') return t('Admin', 'Admin')
  return t('Nhân viên', 'Employee')
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  return `${parts[0].charAt(0)}${parts.length > 1 ? parts[parts.length - 1].charAt(0) : ''}`.toLocaleUpperCase()
}

export default function AdminEmployeeOverview({
  compact = false,
  backHref,
}: {
  compact?: boolean
  backHref?: string
}) {
  const { t, locale } = useI18n()
  const [periodStart] = useState(() => periodStartFor('week'))
  const [overview, setOverview] = useState<EmployeeOverview | null>(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void employeeOverviewService
      .getOverview('general', 'week', periodStart)
      .then((result) => {
        if (!active) return
        if (result.viewMode !== 'general') {
          throw new Error(
            t(
              'API chưa trả dữ liệu tổng quan mới. Hãy khởi động lại máy chủ.',
              'The API has not returned the new overview data. Restart the server.',
            ),
          )
        }
        setOverview(result)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : t('Không thể tải tổng quan nhân viên.', 'Unable to load employee overview.'),
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [periodStart, reloadToken, t])

  const employees = useMemo(
    () =>
      (overview?.groups.flatMap((group) => group.employees) ?? []).sort((left, right) =>
        left.userName.localeCompare(right.userName, locale === 'vi' ? 'vi' : 'en'),
      ),
    [locale, overview],
  )
  const normalizedSearch = search.trim().toLocaleLowerCase(locale === 'vi' ? 'vi-VN' : 'en-GB')
  const filteredEmployees = employees.filter((employee) =>
    [employee.userName, employee.leaderName, roleLabel(employee.role, t)]
      .join(' ')
      .toLocaleLowerCase(locale === 'vi' ? 'vi-VN' : 'en-GB')
      .includes(normalizedSearch),
  )
  const visibleEmployees = compact ? filteredEmployees.slice(0, 6) : filteredEmployees

  const stats = [
    {
      label: t('Nhân viên', 'Employees'),
      value: employees.length,
      icon: Users,
      tone: 'people',
    },
    {
      label: t('Tổng công việc', 'Total jobs'),
      value: overview?.taskSummary.total ?? 0,
      icon: BriefcaseBusiness,
      tone: 'jobs',
    },
    {
      label: t('Đang làm', 'In progress'),
      value: overview?.taskSummary.inProgress ?? 0,
      icon: Clock3,
      tone: 'active',
    },
    {
      label: t('Hoàn thành', 'Completed'),
      value: overview?.taskSummary.completed ?? 0,
      icon: CheckCircle2,
      tone: 'complete',
    },
    {
      label: t('Chưa hoàn thành', 'Not completed'),
      value: overview?.taskSummary.notCompleted ?? 0,
      icon: Clock3,
      tone: 'remaining',
    },
  ]

  const handleSearch = (event: ChangeEvent<HTMLInputElement>) => {
    setSearch(event.currentTarget.value)
  }

  return (
    <section className={`admin-employee-overview${compact ? ' is-compact' : ''}`}>
      <header className="admin-employee-overview-header">
        <div>
          <span className="admin-employee-overview-eyebrow">
            <Users size={14} />
            {t('NHÂN SỰ', 'PEOPLE')}
          </span>
          <h2>{t('Tổng quan nhân viên', 'Employee overview')}</h2>
          <p>
            {t(
              'Thống kê toàn bộ công việc được giao trong doanh nghiệp.',
              'All assigned work across the business.',
            )}
          </p>
        </div>
        <div className="admin-employee-overview-header-actions">
          {backHref && (
            <Link to={backHref} className="admin-employee-overview-back">
              {t('Quay lại', 'Back')}
            </Link>
          )}
          {compact && (
            <Link to="/admin/employees" className="admin-employee-overview-open">
              {t('Mở bảng đầy đủ', 'Open full table')}
              <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </header>

      <div className="admin-employee-overview-stats">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <article className={`admin-employee-overview-stat tone-${tone}`} key={label}>
            <span className="admin-employee-overview-stat-icon">
              <Icon size={17} />
            </span>
            <div>
              <p>{label}</p>
              <strong>
                {loading || !overview
                  ? '—'
                  : value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')}
              </strong>
            </div>
          </article>
        ))}
      </div>

      <div className="admin-employee-overview-table-heading">
        <div>
          <h3>{t('Danh sách nhân viên', 'Employee list')}</h3>
          <p>
            {t(
              'Mở hồ sơ riêng để xem công việc, quyền hạn và lịch sử hoạt động.',
              'Open an employee profile to review work, access, and activity.',
            )}
          </p>
        </div>
        <label className="admin-employee-overview-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">{t('Tìm nhân viên', 'Search employees')}</span>
          <input
            type="search"
            value={search}
            onChange={handleSearch}
            placeholder={t('Tìm theo tên hoặc nhóm', 'Search name or team')}
          />
        </label>
      </div>

      {error && (
        <div className="admin-employee-overview-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setReloadToken((token) => token + 1)}>
            {t('Thử lại', 'Retry')}
          </button>
        </div>
      )}

      <div className="admin-employee-overview-table-wrap">
        <table className="admin-employee-overview-table">
          <thead>
            <tr>
              <th>{t('Nhân viên', 'Employee')}</th>
              <th>{t('Trưởng nhóm', 'Team leader')}</th>
              <th className="is-numeric">{t('Tổng việc', 'Total jobs')}</th>
              <th className="is-numeric">{t('Đang làm', 'In progress')}</th>
              <th className="is-numeric">{t('Hoàn thành', 'Completed')}</th>
              <th className="is-numeric">{t('Chưa hoàn thành', 'Not completed')}</th>
              <th className="is-numeric">{t('Tiến độ', 'Progress')}</th>
            </tr>
          </thead>
          <tbody>
            {visibleEmployees.map((employee) => (
              <tr key={employee.userId}>
                <td>
                  <div className="admin-employee-overview-person">
                    <span className="admin-employee-overview-avatar" aria-hidden="true">
                      {initials(employee.userName)}
                    </span>
                    <div className="admin-employee-overview-identity">
                      <Link
                        to={`/admin/employees/${encodeURIComponent(employee.userId)}`}
                        className="admin-employee-overview-employee"
                        aria-label={t(
                          `Xem chi tiết ${employee.userName}`,
                          `View details for ${employee.userName}`,
                        )}
                      >
                        <span className="admin-employee-overview-name">{employee.userName}</span>
                        <span className="admin-employee-overview-profile-link">
                          {t('Xem chi tiết', 'View details')}
                          <ArrowRight size={13} aria-hidden="true" />
                        </span>
                      </Link>
                      <div className="admin-employee-overview-badges">
                        <span className="admin-employee-overview-role">
                          {roleLabel(employee.role, t)}
                        </span>
                        {!employee.active && (
                          <span className="admin-employee-overview-inactive">
                            {t('Đã khóa', 'Inactive')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                <td>
                  {employee.role === 'manager' ? (
                    <span className="admin-employee-overview-no-leader">—</span>
                  ) : employee.leaderName ? (
                    <span className="admin-employee-overview-leader">
                      <span className="admin-employee-overview-avatar is-leader" aria-hidden="true">
                        {initials(employee.leaderName)}
                      </span>
                      <span>{employee.leaderName}</span>
                    </span>
                  ) : (
                    <span className="admin-employee-overview-unassigned">
                      {t('Chưa phân nhóm', 'Unassigned')}
                    </span>
                  )}
                </td>
                <td className="is-numeric">
                  <span className="admin-employee-overview-number">{employee.total}</span>
                </td>
                <td className="is-numeric">
                  <span className="admin-employee-overview-number">{employee.inProgress}</span>
                </td>
                <td className="is-numeric">
                  <span className="admin-employee-overview-number">{employee.completed}</span>
                </td>
                <td className="is-numeric">
                  <span className="admin-employee-overview-number">{employee.notCompleted}</span>
                </td>
                <td className="is-numeric">
                  <div
                    className={`admin-employee-overview-progress ${
                      employee.completionRate === 0
                        ? 'is-empty'
                        : employee.completionRate === 100
                          ? 'is-complete'
                          : 'is-progress'
                    }`}
                  >
                    <span className="admin-employee-overview-progress-value">
                      {employee.completionRate}%
                    </span>
                    <span
                      className="admin-employee-overview-progress-track"
                      role="progressbar"
                      aria-label={t(
                        `Tiến độ hoàn thành của ${employee.userName}`,
                        `Completion progress for ${employee.userName}`,
                      )}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={employee.completionRate}
                    >
                      <span style={{ width: `${employee.completionRate}%` }} />
                    </span>
                  </div>
                </td>
              </tr>
            ))}
            {loading && !employees.length && (
              <tr>
                <td className="admin-employee-overview-empty" colSpan={7}>
                  {t('Đang tải thống kê nhân viên…', 'Loading employee statistics…')}
                </td>
              </tr>
            )}
            {!loading && !error && !visibleEmployees.length && (
              <tr>
                <td className="admin-employee-overview-empty" colSpan={7}>
                  {search
                    ? t('Không tìm thấy nhân viên phù hợp.', 'No employees match your search.')
                    : t('Chưa có nhân viên trong phạm vi doanh nghiệp.', 'No employees found.')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {compact && filteredEmployees.length > visibleEmployees.length && (
        <p className="admin-employee-overview-preview-note">
          {t(
            `Đang hiển thị ${visibleEmployees.length} trên ${filteredEmployees.length} nhân viên.`,
            `Showing ${visibleEmployees.length} of ${filteredEmployees.length} employees.`,
          )}
        </p>
      )}
    </section>
  )
}
