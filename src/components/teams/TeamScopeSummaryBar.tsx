import { useI18n } from '../../i18n'
import { TS } from './classes'

export function TeamScopeSummaryBar({
  leaderCount,
  memberCount,
  assignedCount,
  scopedUserCount,
  totalScopeTargets,
}: {
  leaderCount: number
  memberCount: number
  assignedCount: number
  scopedUserCount: number
  totalScopeTargets: number
}) {
  const { t } = useI18n()
  const scopeRate =
    totalScopeTargets > 0 ? Math.round((scopedUserCount / totalScopeTargets) * 100) : 0
  const unassignedMembers = Math.max(0, memberCount - assignedCount)

  return (
    <section className={TS.kpis} aria-label={t('Tổng quan cơ cấu nhóm', 'Team structure overview')}>
      <div className={TS.kpiCell}>
        <span className={TS.kpiLabel}>
          <span className={`${TS.kpiDot} bg-[#4f46e5]`} aria-hidden="true" />
          {t('Trưởng nhóm (F1)', 'Leaders (F1)')}
        </span>
        <div className={TS.kpiRow}>
          <strong className={TS.kpiValue}>{leaderCount}</strong>
          <span className={TS.kpiSub}>{t('đang hoạt động', 'active')}</span>
        </div>
      </div>

      <div className={TS.kpiCell}>
        <span className={TS.kpiLabel}>
          <span className={`${TS.kpiDot} bg-[#0284c7]`} aria-hidden="true" />
          {t('Nhân viên (F2)', 'Members (F2)')}
        </span>
        <div className={TS.kpiRow}>
          <strong className={TS.kpiValue}>{memberCount}</strong>
          <span className={TS.kpiSub}>
            {unassignedMembers > 0
              ? t(`${unassignedMembers} chưa gán nhóm`, `${unassignedMembers} unassigned`)
              : t('đã gán đủ nhóm', 'all assigned')}
          </span>
        </div>
      </div>

      <div className={TS.kpiCell}>
        <span className={TS.kpiLabel}>
          <span className={`${TS.kpiDot} bg-[#059669]`} aria-hidden="true" />
          {t('Đã phân công nhóm', 'Team Assigned')}
        </span>
        <div className={TS.kpiRow}>
          <strong className={TS.kpiValue}>
            {assignedCount}
            <span className={TS.kpiDenom}>/{memberCount}</span>
          </strong>
          <span className={TS.kpiSub}>{t('nhân sự F2', 'F2 staff')}</span>
        </div>
      </div>

      <div className={TS.kpiRate}>
        <div className={TS.kpiRateHead}>
          <span className={TS.kpiLabel}>{t('Phủ phạm vi ngành hàng', 'Category Coverage')}</span>
          <span className={TS.kpiRatio}>
            {scopedUserCount}/{totalScopeTargets}
          </span>
        </div>
        <div className={TS.kpiRateBody}>
          <strong className={TS.kpiValue}>{scopeRate}%</strong>
          <span
            className={TS.progressTrack}
            role="progressbar"
            aria-label={t('Tỷ lệ tài khoản đã cấp ngành hàng', 'Scoped accounts coverage')}
            aria-valuenow={scopeRate}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${scopeRate}%` }} />
          </span>
        </div>
      </div>
    </section>
  )
}
