import { useEffect, useMemo, useState } from 'react'
import type { ChangeEvent } from 'react'
import { ArrowRight, BriefcaseBusiness, CheckCircle2, Clock3, Search, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../../i18n'
import { periodStartFor } from '../domain'
import { employeeOverviewService } from '../service'
import type { EmployeeOverview } from '../types'
import { ADMIN_EO, ADMIN_EO_STAT_TONES } from '../../../components/employee-overview/classes'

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

  const Heading = compact ? 'h2' : 'h1'
  return (
    <section className={compact ? ADMIN_EO.rootCompact : ADMIN_EO.root}>
      <header className={ADMIN_EO.header}>
        <div className="min-w-0">
          <span className={ADMIN_EO.eyebrow}>
            <Users size={14} />
            {t('NHÂN SỰ', 'PEOPLE')}
          </span>
          <Heading>{t('Tổng quan nhân viên', 'Employee overview')}</Heading>
          <p>
            {t(
              'Thống kê toàn bộ công việc được giao trong doanh nghiệp.',
              'All assigned work across the business.',
            )}
          </p>
        </div>
        <div className={ADMIN_EO.headerActions}>
          {backHref && (
            <Link to={backHref} className={ADMIN_EO.backLink}>
              {t('Quay lại', 'Back')}
            </Link>
          )}
          {compact && (
            <Link to="/admin/employees" className={ADMIN_EO.openLink}>
              {t('Mở bảng đầy đủ', 'Open full table')}
              <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </header>

      <div className={ADMIN_EO.stats}>
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <article className={ADMIN_EO.stat} key={label}>
            <span className={`${ADMIN_EO.statIcon} ${ADMIN_EO_STAT_TONES[tone] ?? ''}`}>
              <Icon size={17} />
            </span>
            <div className="min-w-0">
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

      <div className={ADMIN_EO.tableHeading}>
        <div>
          <h3>{t('Danh sách nhân viên', 'Employee list')}</h3>
          <p>
            {t(
              'Mở hồ sơ riêng để xem công việc, quyền hạn và lịch sử hoạt động.',
              'Open an employee profile to review work, access, and activity.',
            )}
          </p>
        </div>
        <label className={ADMIN_EO.search}>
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
        <div className={ADMIN_EO.error} role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setReloadToken((token) => token + 1)}>
            {t('Thử lại', 'Retry')}
          </button>
        </div>
      )}

      <div className={ADMIN_EO.tableWrap}>
        <table className={ADMIN_EO.table}>
          <thead>
            <tr>
              <th>{t('Nhân viên', 'Employee')}</th>
              <th>{t('Trưởng nhóm', 'Team leader')}</th>
              <th className="text-right">{t('Tổng việc', 'Total jobs')}</th>
              <th className="text-right">{t('Đang làm', 'In progress')}</th>
              <th className="text-right">{t('Hoàn thành', 'Completed')}</th>
              <th className="text-right">{t('Chưa hoàn thành', 'Not completed')}</th>
              <th className="text-right">{t('Tiến độ', 'Progress')}</th>
            </tr>
          </thead>
          <tbody>
            {visibleEmployees.map((employee) => {
              const progressTone =
                employee.completionRate === 0
                  ? 'is-empty'
                  : employee.completionRate === 100
                    ? 'is-complete'
                    : 'is-progress'
              const valueTone =
                employee.completionRate === 0
                  ? 'text-[#738096]'
                  : employee.completionRate === 100
                    ? 'text-[#047857]'
                    : 'text-[#5145bd]'
              const barTone =
                employee.completionRate === 0
                  ? 'bg-[#aab4c3]'
                  : employee.completionRate === 100
                    ? 'bg-gradient-to-r from-[#10a878] to-[#35bd8e]'
                    : 'bg-gradient-to-r from-[#7168c9] to-[#8b83df]'
              return (
                <tr key={employee.userId}>
                  <td>
                    <div className={ADMIN_EO.person}>
                      <span className={ADMIN_EO.avatar} aria-hidden="true">
                        {initials(employee.userName)}
                      </span>
                      <div className={ADMIN_EO.identity}>
                        <Link
                          to={`/admin/employees/${encodeURIComponent(employee.userId)}`}
                          className={ADMIN_EO.empLink}
                          aria-label={t(
                            `Xem chi tiết ${employee.userName}`,
                            `View details for ${employee.userName}`,
                          )}
                        >
                          <span className="min-w-0 truncate">{employee.userName}</span>
                          <span className={ADMIN_EO.profileLink}>
                            {t('Xem chi tiết', 'View details')}
                            <ArrowRight size={13} aria-hidden="true" />
                          </span>
                        </Link>
                        <div className="flex flex-wrap gap-1.5">
                          <span className={ADMIN_EO.rolePill}>{roleLabel(employee.role, t)}</span>
                          {!employee.active && (
                            <span className={ADMIN_EO.inactivePill}>
                              {t('Đã khóa', 'Inactive')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    {employee.role === 'manager' ? (
                      <span className="text-[11px] text-[#8a94a5]">—</span>
                    ) : employee.leaderName ? (
                      <span className={ADMIN_EO.leader}>
                        <span className={ADMIN_EO.avatarLeader} aria-hidden="true">
                          {initials(employee.leaderName)}
                        </span>
                        <span>{employee.leaderName}</span>
                      </span>
                    ) : (
                      <span className="truncate text-[11px] text-[#8a94a5]">
                        {t('Chưa phân nhóm', 'Unassigned')}
                      </span>
                    )}
                  </td>
                  <td className="text-right tabular-nums">
                    <span className={ADMIN_EO.number}>{employee.total}</span>
                  </td>
                  <td className="text-right tabular-nums">
                    <span className={ADMIN_EO.number}>{employee.inProgress}</span>
                  </td>
                  <td className="text-right tabular-nums">
                    <span className={ADMIN_EO.number}>{employee.completed}</span>
                  </td>
                  <td className="text-right tabular-nums">
                    <span className={ADMIN_EO.number}>{employee.notCompleted}</span>
                  </td>
                  <td className="text-right tabular-nums">
                    <div className={`${ADMIN_EO.progressWrap} ${progressTone}`}>
                      <span className={`text-[11px] font-extrabold tabular-nums ${valueTone}`}>
                        {employee.completionRate}%
                      </span>
                      <span
                        className={ADMIN_EO.progressTrack}
                        role="progressbar"
                        aria-label={t(
                          `Tiến độ hoàn thành của ${employee.userName}`,
                          `Completion progress for ${employee.userName}`,
                        )}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={employee.completionRate}
                      >
                        <span
                          className={`block h-full rounded-full transition-[width] duration-180 ${barTone}`}
                          style={{ width: `${employee.completionRate}%` }}
                        />
                      </span>
                    </div>
                  </td>
                </tr>
              )
            })}
            {loading && !employees.length && (
              <tr>
                <td className={ADMIN_EO.emptyCell} colSpan={7}>
                  {t('Đang tải thống kê nhân viên…', 'Loading employee statistics…')}
                </td>
              </tr>
            )}
            {!loading && !error && !visibleEmployees.length && (
              <tr>
                <td className={ADMIN_EO.emptyCell} colSpan={7}>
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
        <p className={ADMIN_EO.previewNote}>
          {t(
            `Đang hiển thị ${visibleEmployees.length} trên ${filteredEmployees.length} nhân viên.`,
            `Showing ${visibleEmployees.length} of ${filteredEmployees.length} employees.`,
          )}
        </p>
      )}
    </section>
  )
}
