import { Activity, CalendarDays, CheckCircle2, Clock3, RefreshCw } from 'lucide-react'
import { formatDuration } from '../performance'
import type { PerformanceGranularity } from '../performance'
import { formatCount, formatPercent, formatRange, metricChange } from './performanceDisplay'
import { MetricCard, DeadlineDonut, LineChart, PriorityBarChart } from './PerformanceCharts'
import { usePerformanceAnalytics } from './usePerformanceAnalytics'
import { PerformanceDefinitions } from './PerformanceDefinitions'
import { PROF } from './profileClasses'
import { PERF } from './performanceClasses'

export default function PerformanceAnalytics({ employeeId }: { employeeId: string }) {
  const {
    t,
    locale,
    data,
    loading,
    error,
    setReloadToken,
    preset,
    range,
    compare,
    setCompare,
    granularity,
    setGranularity,
    validRange,
    previousRange,
    currentMetrics,
    previousMetrics,
    trend,
    priorityRows,
    updatePreset,
    updateRange,
    selectedPresetLabel,
  } = usePerformanceAnalytics(employeeId)
  if (loading && !data)
    return (
      <section className={PERF.card}>
        <div className={PERF.chartEmpty} role="status">
          <RefreshCw size={17} className="spin" />
          {t('Đang tải phân tích hiệu suất…', 'Loading performance analytics…')}
        </div>
      </section>
    )

  return (
    <section className={PERF.card}>
      <div className={PERF.heading}>
        <div>
          <span className={PROF.sectionIcon}>
            <Activity size={16} />
          </span>
          <div>
            <h2>{t('Hiệu suất nhân viên', 'Performance analytics')}</h2>
            <p>
              {t(
                'Phân tích công việc dựa trên dữ liệu và nhật ký hệ thống.',
                'Work performance from recorded system data.',
              )}
            </p>
          </div>
        </div>
        {data && (
          <span className={PERF.dataCount}>
            {formatCount(data.jobs.length, locale)} {t('công việc', 'jobs')}
          </span>
        )}
      </div>

      <div className={PERF.toolbar}>
        <div
          className={PERF.rangeOptions}
          role="group"
          aria-label={t('Khoảng thời gian', 'Time range')}
        >
          {(['7d', '30d', '90d', 'custom'] as const).map((value) => (
            <button
              type="button"
              key={value}
              className={preset === value ? PERF.rangeBtnActive : PERF.rangeBtn}
              aria-pressed={preset === value}
              onClick={() => updatePreset(value)}
            >
              {value === '7d'
                ? t('7 ngày', '7 days')
                : value === '30d'
                  ? t('30 ngày', '30 days')
                  : value === '90d'
                    ? t('90 ngày', '90 days')
                    : t('Tùy chỉnh', 'Custom')}
            </button>
          ))}
        </div>
        {preset === 'custom' && (
          <div className={PERF.customRange}>
            <label>
              <span>{t('Từ ngày', 'From')}</span>
              <input
                type="date"
                aria-label={t('Từ ngày', 'From date')}
                value={range.from}
                onChange={(event) => updateRange('from', event.currentTarget.value)}
              />
            </label>
            <label>
              <span>{t('Đến ngày', 'To')}</span>
              <input
                type="date"
                aria-label={t('Đến ngày', 'To date')}
                value={range.to}
                onChange={(event) => updateRange('to', event.currentTarget.value)}
              />
            </label>
          </div>
        )}
        <label className={PERF.compareToggle}>
          <input
            type="checkbox"
            checked={compare}
            onChange={(event) => setCompare(event.currentTarget.checked)}
          />
          <span>{t('So sánh kỳ trước', 'Compare previous period')}</span>
        </label>
      </div>

      {!validRange && (
        <div className={PERF.inlineAlert} role="alert">
          {t('Vui lòng chọn khoảng ngày hợp lệ.', 'Select a valid date range.')}
        </div>
      )}
      {error && (
        <div className={PERF.inlineAlert} role="alert">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => {
              setReloadToken((token) => token + 1)
            }}
          >
            {t('Thử lại', 'Retry')}
          </button>
        </div>
      )}

      {validRange && currentMetrics && (
        <>
          <div className={PERF.selectedPeriod}>
            <CalendarDays size={14} />
            <span>
              {selectedPresetLabel}: {formatRange(range, locale)}
            </span>
            {compare && previousRange && (
              <small>
                {t('Kỳ trước', 'Previous')}: {formatRange(previousRange, locale)}
              </small>
            )}
          </div>

          <div className={PERF.kpiGrid}>
            <MetricCard
              title={t('Tỷ lệ hoàn thành', 'Completion rate')}
              value={formatPercent(currentMetrics.completionRate, locale)}
              caption={t(
                `${formatCount(currentMetrics.completed, locale)} / ${formatCount(currentMetrics.assigned, locale)} công việc tạo trong kỳ`,
                `${formatCount(currentMetrics.completed, locale)} / ${formatCount(currentMetrics.assigned, locale)} jobs created in period`,
              )}
              comparison={metricChange(
                currentMetrics.completionRate,
                previousMetrics?.completionRate ?? null,
                'percentagePoints',
                locale,
                t,
                compare,
              )}
              tooltip={t(
                'Tỷ lệ = công việc tạo trong kỳ hiện có trạng thái Hoàn thành / tổng công việc tạo trong kỳ. Không phụ thuộc sự kiện lịch sử.',
                'Rate = jobs created in the period currently marked Completed / all jobs created in the period. Does not depend on audit history.',
              )}
              icon={CheckCircle2}
              tone="violet"
            />
            <MetricCard
              title={t('Hoàn thành đúng hạn', 'On-time completion')}
              value={formatPercent(currentMetrics.onTimeRate, locale)}
              caption={t(
                `${formatCount(currentMetrics.onTime, locale)} đúng hạn · ${formatCount(currentMetrics.late, locale)} trễ`,
                `${formatCount(currentMetrics.onTime, locale)} on time · ${formatCount(currentMetrics.late, locale)} late`,
              )}
              comparison={metricChange(
                currentMetrics.onTimeRate,
                previousMetrics?.onTimeRate ?? null,
                'percentagePoints',
                locale,
                t,
                compare,
              )}
              tooltip={t(
                'Tính trên các lượt chuyển sang Hoàn thành trong kỳ có hạn kế hoạch: đúng hạn nếu thời điểm audit không muộn hơn hạn.',
                'Among audited completion transitions in the period with a plan deadline: on time means the transition timestamp is no later than the deadline.',
              )}
              icon={CalendarDays}
              tone="green"
            />
            <MetricCard
              title={t('Thời gian xử lý trung bình', 'Average processing time')}
              value={formatDuration(currentMetrics.averageDurationMs, locale)}
              caption={t(
                `${formatCount(currentMetrics.completedEvents, locale)} lượt hoàn thành có lịch sử`,
                `${formatCount(currentMetrics.completedEvents, locale)} audited completion events`,
              )}
              comparison={metricChange(
                currentMetrics.averageDurationMs,
                previousMetrics?.averageDurationMs ?? null,
                'duration',
                locale,
                t,
                compare,
              )}
              tooltip={t(
                'Thời gian từ lúc giao việc (hoặc mở lại sau khi hoàn thành) đến lúc nhật ký ghi nhận chuyển trạng thái sang Hoàn thành.',
                'Elapsed time from job creation (or reopening after completion) to the audited transition into Completed.',
              )}
              icon={Clock3}
              tone="blue"
            />
            <MetricCard
              title={t('Công việc tạo trong kỳ', 'Jobs created in period')}
              value={formatCount(currentMetrics.assigned, locale)}
              caption={t(
                `${formatCount(currentMetrics.completed, locale)} đang ở trạng thái hoàn thành`,
                `${formatCount(currentMetrics.completed, locale)} currently completed`,
              )}
              comparison={metricChange(
                currentMetrics.assigned,
                previousMetrics?.assigned ?? null,
                'percent',
                locale,
                t,
                compare,
              )}
              tooltip={t(
                'Đếm công việc theo createdAt và trạng thái hiện tại; công việc chuyển trạng thái nhiều lần chỉ được tính một lần trong KPI này.',
                'Counts jobs by createdAt and current status; a job with multiple status transitions is counted once in this KPI.',
              )}
              icon={Activity}
              tone="amber"
            />
          </div>

          <div className={PERF.chartGrid}>
            <section className={`${PERF.chartCard} ${PERF.chartCardWide}`}>
              <header>
                <div>
                  <h3>{t('Xu hướng năng suất', 'Productivity trend')}</h3>
                  <p>
                    {t(
                      'Số lượt chuyển sang Hoàn thành theo thời gian.',
                      'Audited transitions into Completed over time.',
                    )}
                  </p>
                </div>
                <select
                  aria-label={t('Độ chi tiết biểu đồ', 'Chart granularity')}
                  value={granularity}
                  onChange={(event) =>
                    setGranularity(event.currentTarget.value as PerformanceGranularity)
                  }
                >
                  <option value="day">{t('Theo ngày', 'Daily')}</option>
                  <option value="week">{t('Theo tuần', 'Weekly')}</option>
                  <option value="month">{t('Theo tháng', 'Monthly')}</option>
                </select>
              </header>
              <div className={PERF.chartLegend}>
                <span>
                  <i className="bg-[#6358ce]" />
                  {t('Kỳ hiện tại', 'Current period')}
                </span>
                {compare && (
                  <span>
                    <i className="bg-[#a7afbd]" />
                    {t('Kỳ trước', 'Previous period')}
                  </span>
                )}
              </div>
              {trend.some((point) => point.current > 0 || (point.previous ?? 0) > 0) ? (
                <LineChart points={trend} compare={compare} locale={locale} t={t} />
              ) : (
                <div className={PERF.chartEmpty}>
                  {t(
                    'Không có sự kiện hoàn thành trong khoảng thời gian này.',
                    'No completion events in this date range.',
                  )}
                </div>
              )}
            </section>

            <section className={PERF.chartCard}>
              <header>
                <div>
                  <h3>{t('Đúng hạn & trễ hạn', 'On time & late')}</h3>
                  <p>
                    {t(
                      'Chỉ tính lượt hoàn thành có hạn kế hoạch.',
                      'Only completed work with a plan deadline.',
                    )}
                  </p>
                </div>
              </header>
              {currentMetrics.deadlineEvents ? (
                <DeadlineDonut
                  onTime={currentMetrics.onTime}
                  late={currentMetrics.late}
                  rate={currentMetrics.onTimeRate}
                  locale={locale}
                  t={t}
                />
              ) : (
                <div className={PERF.chartEmpty}>
                  {t(
                    'Chưa có công việc hoàn thành có hạn trong kỳ.',
                    'No completed work with a deadline in this period.',
                  )}
                </div>
              )}
            </section>

            <section className={PERF.chartCard}>
              <header>
                <div>
                  <h3>{t('Hiệu suất theo mức độ ưu tiên', 'Performance by priority')}</h3>
                  <p>
                    {t(
                      'Tỷ lệ hoàn thành hiện tại của công việc tạo trong kỳ.',
                      'Current completion rate of work created in the selected period.',
                    )}
                  </p>
                </div>
              </header>
              <PriorityBarChart rows={priorityRows} locale={locale} t={t} />
              <p className={PERF.chartNote}>
                {t(
                  'Mức ưu tiên chỉ được đọc từ metadata.priority có giá trị low, normal, high hoặc urgent; các công việc khác nằm trong “Chưa phân loại”.',
                  'Priority is read only from metadata.priority values low, normal, high, or urgent; all other jobs are grouped as “Unclassified”.',
                )}
              </p>
            </section>
          </div>

          <section
            className={PERF.durationStrip}
            aria-label={t('Thời gian xử lý', 'Processing duration')}
          >
            <div>
              <span>{t('Nhanh nhất', 'Fastest')}</span>
              <strong>{formatDuration(currentMetrics.fastestDurationMs, locale)}</strong>
            </div>
            <div>
              <span>{t('Trung bình', 'Average')}</span>
              <strong>{formatDuration(currentMetrics.averageDurationMs, locale)}</strong>
            </div>
            <div>
              <span>{t('Lâu nhất', 'Longest')}</span>
              <strong>{formatDuration(currentMetrics.longestDurationMs, locale)}</strong>
            </div>
          </section>

          <PerformanceDefinitions />
        </>
      )}
    </section>
  )
}
