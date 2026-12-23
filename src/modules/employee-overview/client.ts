import { notifyAuthenticationExpired } from '../../services/authSession'
import type {
  AvailableJob,
  CreateEmployeePlanInput,
  EmployeeDetail,
  EmployeeOverview,
  EmployeeOverviewViewMode,
  EmployeePlanDetail,
  EmployeePlanReportData,
  EmployeePerformanceData,
  EmployeePlan,
  PlanPeriodType,
  UpdateEmployeePlanInput,
} from './types'

export { periodStartFor } from './domain'
export class EmployeeOverviewApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
    this.name = 'EmployeeOverviewApiError'
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/v1${path}`, {
      credentials: 'include',
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers ?? {}),
      },
    })
  } catch {
    throw new EmployeeOverviewApiError(
      0,
      'NETWORK_ERROR',
      'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.',
    )
  }

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    if (response.status === 401) notifyAuthenticationExpired()
    const error =
      payload && typeof payload === 'object' && 'error' in payload
        ? (payload as { error?: { code?: string; message?: string } }).error
        : undefined
    throw new EmployeeOverviewApiError(
      response.status,
      error?.code ?? 'REQUEST_FAILED',
      error?.message ?? `Yêu cầu thất bại (HTTP ${response.status}).`,
    )
  }
  return payload as T
}

const periodQuery = (
  viewMode: EmployeeOverviewViewMode,
  periodType: PlanPeriodType,
  periodStart: string,
) => {
  const params = new URLSearchParams({ viewMode, periodType, periodStart })
  return params.toString()
}

export const employeeOverviewService = {
  async getOverview(
    viewMode: EmployeeOverviewViewMode,
    periodType: PlanPeriodType,
    periodStart: string,
  ): Promise<EmployeeOverview> {
    return requestJson(`/employee-overview?${periodQuery(viewMode, periodType, periodStart)}`)
  },

  async getEmployeeDetail(
    userId: string,
    viewMode: EmployeeOverviewViewMode,
    periodType: PlanPeriodType,
    periodStart: string,
  ): Promise<EmployeeDetail> {
    return requestJson(
      `/employee-overview/users/${encodeURIComponent(userId)}?${periodQuery(viewMode, periodType, periodStart)}`,
    )
  },

  async getPerformanceAnalytics(userId: string): Promise<EmployeePerformanceData> {
    return requestJson(`/employee-overview/users/${encodeURIComponent(userId)}/performance`)
  },

  async listAvailableJobs(): Promise<AvailableJob[]> {
    const data = await requestJson<{ jobs: AvailableJob[] }>('/employee-overview/jobs')
    return data.jobs
  },

  async createPlan(input: CreateEmployeePlanInput) {
    return requestJson<{ plan: EmployeePlan }>('/employee-overview/plans', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  async getPlanReport(
    periodType: PlanPeriodType,
    periodStart: string,
  ): Promise<EmployeePlanReportData> {
    const params = new URLSearchParams({ periodType, periodStart })
    return requestJson(`/employee-overview/plans/report?${params}`)
  },

  async getPlanDetail(planId: string): Promise<EmployeePlanDetail> {
    return requestJson(`/employee-overview/plans/${encodeURIComponent(planId)}`)
  },

  async updatePlan(planId: string, input: UpdateEmployeePlanInput) {
    return requestJson<{ plan: EmployeePlan }>(
      `/employee-overview/plans/${encodeURIComponent(planId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    )
  },

  async updatePlanJobs(planId: string, jobs: { jobId: string; dueDate: string }[]) {
    return requestJson<{ plan: EmployeePlan; tasks: EmployeePlanDetail['tasks'] }>(
      `/employee-overview/plans/${encodeURIComponent(planId)}/jobs`,
      {
        method: 'PUT',
        body: JSON.stringify({ jobs }),
      },
    )
  },

  async deletePlan(planId: string) {
    return requestJson<{ deleted: boolean; planId: string }>(
      `/employee-overview/plans/${encodeURIComponent(planId)}`,
      { method: 'DELETE' },
    )
  },
}
