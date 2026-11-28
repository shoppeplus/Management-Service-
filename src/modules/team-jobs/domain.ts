import type { HierarchyTier, JobStatus, JobSummary, WorkJob } from './types'

export const ALL_JOB_STATUSES: readonly JobStatus[] = [
  'pending',
  'in_progress',
  'completed',
  'failed',
]

export function hierarchyTierForRole(role: string): HierarchyTier {
  if (role === 'owner' || role === 'admin') return 'F0'
  if (role === 'manager') return 'F1'
  return 'F2'
}

export function canManageTeam(permissions: readonly string[]): boolean {
  return permissions.includes('team.manage')
}

export function canAssignJobs(permissions: readonly string[]): boolean {
  return permissions.includes('jobs.assign') || permissions.includes('jobs.assign_team')
}

export function allowedNextJobStatuses(
  current: JobStatus,
  isTenantWide: boolean,
): readonly JobStatus[] {
  if (current === 'completed' && !isTenantWide) {
    return ['completed']
  }
  return ALL_JOB_STATUSES
}

export function parseCategoriesInput(raw: string): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const part of raw.split(/[,\n]/)) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      result.push(trimmed)
    }
  }
  return result
}

export function summarizeJobs(jobs: readonly WorkJob[]): JobSummary {
  let pending = 0
  let inProgress = 0
  let completed = 0
  let failed = 0
  for (const job of jobs) {
    if (job.status === 'pending') pending += 1
    else if (job.status === 'in_progress') inProgress += 1
    else if (job.status === 'completed') completed += 1
    else if (job.status === 'failed') failed += 1
  }
  const total = jobs.length
  const completionRate = total > 0 ? Math.round((completed * 100) / total) : 0
  return { total, pending, inProgress, completed, failed, completionRate }
}

export function filterJobs(
  jobs: readonly WorkJob[],
  filters: { status?: JobStatus | 'all'; query?: string },
): WorkJob[] {
  const normalizedQuery = (filters.query ?? '').trim().toLowerCase()
  return jobs.filter((job) => {
    const matchesStatus =
      !filters.status || filters.status === 'all' || job.status === filters.status
    const matchesQuery =
      !normalizedQuery ||
      `${job.title} ${job.category} ${job.assigneeName ?? job.assigneeId} ${job.reportNote}`
        .toLowerCase()
        .includes(normalizedQuery)
    return matchesStatus && matchesQuery
  })
}
