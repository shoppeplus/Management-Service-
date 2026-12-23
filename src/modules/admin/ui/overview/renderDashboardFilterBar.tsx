import { CalendarDays, Clock3 } from 'lucide-react'
import { ADM } from '../../../../components/adminReportClasses'
import { DASH } from '../../../../components/dashboardShellClasses'
import type { AdminPageViewState } from './useAdminPageModel'

export function renderDashboardFilterBar(model: AdminPageViewState) {
  const {
    t,
    locale,
    days,
    setDays,
    customRange,
    setCustomRange,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    updatedAt,
  } = model
  return (
    <div className={ADM.filterBar}>
      <div
        className={ADM.periodFilter}
        role="group"
        aria-label={t('Khoảng thời gian báo cáo', 'Report period')}
      >
        {([7, 30, 90] as const).map((period) => (
          <button
            type="button"
            key={period}
            aria-pressed={customRange === null && period === days}
            onClick={() => {
              setCustomRange(null)
              setDays(period)
            }}
          >
            {period} {t('ngày', 'days')}
          </button>
        ))}
      </div>
      <div
        className={ADM.customRange}
        aria-label={t('Khoảng thời gian tùy chỉnh', 'Custom date range')}
      >
        <CalendarDays size={14} aria-hidden="true" />
        <input
          type="date"
          aria-label={t('Từ ngày', 'Start date')}
          value={customStart}
          max={customEnd || undefined}
          onChange={(event) => setCustomStart(event.target.value)}
        />
        <span>–</span>
        <input
          type="date"
          aria-label={t('Đến ngày', 'End date')}
          value={customEnd}
          min={customStart || undefined}
          onChange={(event) => setCustomEnd(event.target.value)}
        />
        <button
          type="button"
          disabled={!customStart || !customEnd || customEnd < customStart}
          onClick={() => setCustomRange({ start: customStart, end: customEnd })}
        >
          {t('Áp dụng', 'Apply')}
        </button>
      </div>
      {customRange && (
        <span className={DASH.dateRange}>
          <CalendarDays size={14} />
          {customRange.start}
          <span>–</span>
          {customRange.end}
        </span>
      )}
      <span className={ADM.updated}>
        <Clock3 size={13} />
        <span>{t('Cập nhật', 'Updated')}</span>
        <time dateTime={updatedAt.toISOString()}>
          {updatedAt.toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </time>
      </span>
    </div>
  )
}
