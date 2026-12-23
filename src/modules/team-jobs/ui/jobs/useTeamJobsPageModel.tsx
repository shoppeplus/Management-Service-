import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useI18n } from '../../../../i18n'
import { useAppAccess } from '../../../../lib/access'
import { APP_MODE } from '../../../../services/inboxService'
import {
  canAssignJobs,
  canManageTeam,
  filterJobs,
  hierarchyTierForRole,
  summarizeJobs,
} from '../../domain'
import { teamJobsService } from '../../service'
import type {
  JobStatus,
  TeamAssignment,
  TenantUserOption,
  UserDataScope,
  WorkJob,
} from '../../types'

export function useTeamJobsPageModel() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const access = useAppAccess()
  const isLive = APP_MODE === 'live'
  const tier = hierarchyTierForRole(access.role)
  const allowTeamManage = canManageTeam(access.permissions)
  const allowTeamRead = access.permissions.includes('team.read')
  const allowJobAssign = canAssignJobs(access.permissions)
  const allowJobExecute = access.permissions.includes('jobs.execute')

  const [scope, setScope] = useState<UserDataScope | null>(null)
  const [tenantUsers, setTenantUsers] = useState<TenantUserOption[]>([])
  const [assignments, setAssignments] = useState<TeamAssignment[]>([])
  const [jobs, setJobs] = useState<WorkJob[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [statusFilter, setStatusFilter] = useState<JobStatus | 'all'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<'team' | 'jobs' | 'channels'>(() =>
    allowTeamManage ? 'team' : 'jobs',
  )
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  const [jobTitle, setJobTitle] = useState('')
  const [jobCategory, setJobCategory] = useState('')
  const [jobAssigneeId, setJobAssigneeId] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [jobPriority, setJobPriority] = useState<'low' | 'normal' | 'high' | 'urgent'>('normal')
  const [reportDrafts, setReportDrafts] = useState<Record<string, string>>({})

  const loadData = useCallback(async () => {
    if (!isLive) return
    setLoading(true)
    setError('')
    try {
      const [loadedScope, loadedJobs, loadedAssignments, loadedUsers] = await Promise.all([
        teamJobsService.getMyScope(),
        tier !== 'F0' && access.permissions.includes('jobs.read')
          ? teamJobsService.listJobs()
          : Promise.resolve([]),
        allowTeamRead ? teamJobsService.listAssignments() : Promise.resolve([]),
        allowTeamManage ? teamJobsService.listTenantUsers() : Promise.resolve([]),
      ])
      setScope(loadedScope)
      setJobs(loadedJobs)
      setAssignments(loadedAssignments)
      setTenantUsers(loadedUsers)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể tải dữ liệu nhóm và công việc.', 'Unable to load team and job data.'),
      )
    } finally {
      setLoading(false)
    }
  }, [access.permissions, allowTeamManage, allowTeamRead, isLive, t, tier])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const assignableJobUsers = useMemo(() => {
    if (allowTeamManage) {
      return tenantUsers
        .filter((user) => user.active)
        .map((user) => ({
          id: user.id,
          label: `${user.name} (${user.email ?? user.role}) · ${hierarchyTierForRole(user.role)}`,
        }))
    }
    return assignments
      .filter((item) => item.userActive)
      .map((item) => ({
        id: item.userId,
        label: `${item.userName} (${item.userRole}) · F2`,
      }))
  }, [allowTeamManage, assignments, tenantUsers])
  const assignableShopUsers = useMemo(
    () =>
      allowTeamManage
        ? tenantUsers.filter((user) => user.active && hierarchyTierForRole(user.role) !== 'F0')
        : assignments
            .filter((item) => item.userActive && hierarchyTierForRole(item.userRole) === 'F2')
            .map((item) => ({
              id: item.userId,
              name: item.userName,
              role: item.userRole,
              active: item.userActive,
            })),
    [allowTeamManage, assignments, tenantUsers],
  )

  const summary = useMemo(() => summarizeJobs(jobs), [jobs])
  const visibleJobs = useMemo(
    () => filterJobs(jobs, { status: statusFilter, query: searchQuery }),
    [jobs, searchQuery, statusFilter],
  )

  const handleCreateJob = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await teamJobsService.createJob({
        title: jobTitle.trim(),
        category: jobCategory.trim(),
        assigneeId: jobAssigneeId.trim(),
        description: jobDescription.trim(),
        priority: jobPriority,
      })
      setJobTitle('')
      setJobCategory('')
      setJobAssigneeId('')
      setJobDescription('')
      setJobPriority('normal')
      setCreateModalOpen(false)
      setActiveTab('jobs')
      setNotice(t('Đã tạo và giao công việc mới.', 'Job assigned successfully.'))
      await loadData()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('Không thể giao công việc.', 'Failed.'))
    }
  }

  const handleStatusChange = async (job: WorkJob, nextStatus: JobStatus) => {
    setError('')
    setNotice('')
    try {
      await teamJobsService.updateJobStatus(job.id, {
        status: nextStatus,
        reportNote: reportDrafts[job.id] ?? job.reportNote,
      })
      setNotice(t('Đã cập nhật trạng thái công việc.', 'Job status updated.'))
      await loadData()
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t('Không thể cập nhật trạng thái.', 'Failed.'),
      )
    }
  }

  const handleSignOut = async () => {
    setError('')
    try {
      await teamJobsService.logout()
      navigate('/login', { replace: true, state: { from: '/team-jobs' } })
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t('Không thể đăng xuất.', 'Sign out failed.'),
      )
    }
  }
  const handleManualRefresh = async () => {
    setRefreshKey((prev) => prev + 1)
    await loadData()
  }
  const openJobsWithFilter = (nextStatus: JobStatus | 'all') => {
    setStatusFilter(nextStatus)
    setActiveTab('jobs')
  }
  return {
    t,
    access,
    isLive,
    tier,
    allowTeamManage,
    allowTeamRead,
    allowJobAssign,
    allowJobExecute,
    scope,
    tenantUsers,
    assignments,
    jobs,
    loading,
    error,
    notice,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    activeTab,
    setActiveTab,
    createModalOpen,
    setCreateModalOpen,
    refreshKey,
    handleManualRefresh,
    openJobsWithFilter,
    jobTitle,
    setJobTitle,
    jobCategory,
    setJobCategory,
    jobAssigneeId,
    setJobAssigneeId,
    jobDescription,
    setJobDescription,
    jobPriority,
    setJobPriority,
    reportDrafts,
    setReportDrafts,
    loadData,
    assignableJobUsers,
    assignableShopUsers,
    summary,
    visibleJobs,
    handleCreateJob,
    handleStatusChange,
    handleSignOut,
  }
}
export type TeamJobsPageViewState = ReturnType<typeof useTeamJobsPageModel>
