import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useI18n } from '../../../i18n'
import { useAppAccess } from '../../../lib/access'
import { periodEndFor, periodStartFor, shiftPeriod } from '../../../lib/planPeriods'
import type {
  AvailableJob,
  EmployeePanelService,
  EmployeeDetail,
  EmployeeOverview,
  EmployeeOverviewViewMode,
  PlanPeriodType,
} from '../../../types/employeeOverview'
import { displayDate } from './employeeLabels'

export function useEmployeeOverviewPanelModel({
  service: employeeOverviewService,
  compact = false,
  backHref,
}: {
  service: EmployeePanelService
  compact?: boolean
  backHref?: string
}) {
  const { t, locale } = useI18n()
  const access = useAppAccess()
  const canManagePlans =
    access.role === 'manager' && access.permissions.includes('jobs.assign_team')
  const [viewMode, setViewMode] = useState<EmployeeOverviewViewMode>('general')
  const [periodType, setPeriodType] = useState<PlanPeriodType>('week')
  const [periodStart, setPeriodStart] = useState(() => periodStartFor('week'))
  const [overview, setOverview] = useState<EmployeeOverview | null>(null)
  const [availableJobs, setAvailableJobs] = useState<AvailableJob[]>([])
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('')
  const [detail, setDetail] = useState<EmployeeDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reloadToken, setReloadToken] = useState(0)
  const [planTitle, setPlanTitle] = useState('')
  const [planNote, setPlanNote] = useState('')
  const [parentPlanId, setParentPlanId] = useState('')
  const [selectedJobIds, setSelectedJobIds] = useState<string[]>([])

  const periodEnd = useMemo(() => periodEndFor(periodType, periodStart), [periodStart, periodType])
  const periodLabel =
    periodType === 'week'
      ? `${displayDate(periodStart, locale)} – ${displayDate(periodEnd, locale)}`
      : displayDate(periodStart, locale)
  const allEmployees = useMemo(
    () => overview?.groups.flatMap((group) => group.employees) ?? [],
    [overview],
  )
  const selectedEmployee = allEmployees.find((employee) => employee.userId === selectedEmployeeId)
  const monthParentPlans = overview?.parentPlans ?? []

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const jobsRequest =
      !compact && canManagePlans && viewMode === 'plan' && periodType === 'week'
        ? employeeOverviewService.listAvailableJobs()
        : Promise.resolve([])
    void Promise.all([
      employeeOverviewService.getOverview(viewMode, periodType, periodStart),
      jobsRequest,
    ])
      .then(([nextOverview, jobs]) => {
        if (!active) return
        setOverview(nextOverview)
        setAvailableJobs(jobs)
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
  }, [
    employeeOverviewService,
    canManagePlans,
    compact,
    periodStart,
    periodType,
    reloadToken,
    t,
    viewMode,
  ])

  const selectEmployee = async (employeeId: string) => {
    setSelectedEmployeeId(employeeId)
    setDetail(null)
    setError('')
    try {
      setDetail(
        await employeeOverviewService.getEmployeeDetail(
          employeeId,
          viewMode,
          periodType,
          periodStart,
        ),
      )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được chi tiết nhân viên.', 'Unable to load employee details.'),
      )
    }
  }

  const changeViewMode = (nextMode: EmployeeOverviewViewMode) => {
    setViewMode(nextMode)
    setSelectedEmployeeId('')
    setDetail(null)
    setNotice('')
  }

  const changePeriodType = (nextType: PlanPeriodType) => {
    setPeriodType(nextType)
    setPeriodStart(periodStartFor(nextType))
    setViewMode('plan')
    setSelectedEmployeeId('')
    setDetail(null)
    setNotice('')
  }

  const changePeriod = (offset: number) => {
    setPeriodStart((current) => shiftPeriod(periodType, current, offset))
    setSelectedEmployeeId('')
    setDetail(null)
    setNotice('')
  }

  const createPlan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await employeeOverviewService.createPlan({
        periodType,
        periodStart,
        title: planTitle.trim(),
        note: planNote.trim(),
        parentPlanId: periodType === 'week' ? parentPlanId || null : null,
        jobIds: periodType === 'week' ? selectedJobIds : [],
      })
      setPlanTitle('')
      setPlanNote('')
      setParentPlanId('')
      setSelectedJobIds([])
      setNotice(t('Đã lưu kế hoạch.', 'Plan saved.'))
      reload()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('Không lưu được kế hoạch.', 'Failed.'))
    } finally {
      setSaving(false)
    }
  }

  const title = t('Tổng quan nhóm', 'Team overview')
  return {
    compact,
    backHref,
    t,
    locale,
    canManagePlans,
    viewMode,
    periodType,
    periodStart,
    overview,
    availableJobs,
    selectedEmployeeId,
    setSelectedEmployeeId,
    detail,
    setDetail,
    loading,
    saving,
    error,
    notice,
    planTitle,
    setPlanTitle,
    planNote,
    setPlanNote,
    parentPlanId,
    setParentPlanId,
    selectedJobIds,
    setSelectedJobIds,
    periodEnd,
    periodLabel,
    allEmployees,
    selectedEmployee,
    monthParentPlans,
    reload,
    selectEmployee,
    changeViewMode,
    changePeriodType,
    changePeriod,
    createPlan,
    title,
  }
}
export type EmployeeOverviewPanelViewState = ReturnType<typeof useEmployeeOverviewPanelModel>
