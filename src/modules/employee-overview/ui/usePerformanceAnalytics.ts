import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '../../../i18n'
import { employeeOverviewService } from '../service'
import type { EmployeePerformanceData } from '../types'
import {
  buildPerformanceTrend,
  previousPeriodRange,
  rangeForPreset,
  summarizePerformance,
  summarizePriorityPerformance,
} from '../performance'
import type { PerformanceGranularity, PerformancePreset } from '../performance'
import { isValidRange } from './performanceDisplay'

export function usePerformanceAnalytics(employeeId: string) {
  const { t, locale } = useI18n()
  const [data, setData] = useState<EmployeePerformanceData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadToken, setReloadToken] = useState(0)
  const [preset, setPreset] = useState<PerformancePreset>('30d')
  const [range, setRange] = useState(() => rangeForPreset('30d'))
  const [compare, setCompare] = useState(true)
  const [granularity, setGranularity] = useState<PerformanceGranularity>('week')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void employeeOverviewService
      .getPerformanceAnalytics(employeeId)
      .then((result) => {
        if (active) setData(result)
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : t('Không thể tải dữ liệu hiệu suất.', 'Unable to load performance data.'),
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [employeeId, reloadToken, t])

  const validRange = isValidRange(range)
  const previousRange = useMemo(
    () => (compare && validRange ? previousPeriodRange(range) : null),
    [compare, range, validRange],
  )
  const currentMetrics = useMemo(
    () =>
      data && validRange ? summarizePerformance(data.jobs, data.completionEvents, range) : null,
    [data, range, validRange],
  )
  const previousMetrics = useMemo(
    () =>
      data && previousRange
        ? summarizePerformance(data.jobs, data.completionEvents, previousRange)
        : null,
    [data, previousRange],
  )
  const trend = useMemo(
    () =>
      data && validRange
        ? buildPerformanceTrend(data.completionEvents, range, previousRange, granularity, locale)
        : [],
    [data, granularity, locale, previousRange, range, validRange],
  )
  const priorityRows = useMemo(
    () => (data && validRange ? summarizePriorityPerformance(data.jobs, range) : []),
    [data, range, validRange],
  )

  const updatePreset = (nextPreset: PerformancePreset) => {
    setPreset(nextPreset)
    if (nextPreset === 'custom') return
    const nextRange = rangeForPreset(nextPreset)
    setRange(nextRange)
    setGranularity(nextPreset === '7d' ? 'day' : nextPreset === '90d' ? 'month' : 'week')
  }

  const updateRange = (field: 'from' | 'to', value: string) => {
    setRange((current) => ({ ...current, [field]: value }))
  }

  const selectedPresetLabel =
    preset === '7d'
      ? t('7 ngày', '7 days')
      : preset === '30d'
        ? t('30 ngày', '30 days')
        : preset === '90d'
          ? t('90 ngày', '90 days')
          : t('Tùy chỉnh', 'Custom')

  return {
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
  }
}
