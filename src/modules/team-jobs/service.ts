import { notifyAuthenticationExpired } from '../../services/authSession'
import type {
  AssignMemberInput,
  CreateJobInput,
  JobStatus,
  ProductScopeEntry,
  TeamAssignment,
  TenantUserOption,
  UpdateJobStatusInput,
  UserDataScope,
  WorkJob,
} from './types'

export class TeamJobsApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
    this.name = 'TeamJobsApiError'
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
    throw new TeamJobsApiError(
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
    if (response.status === 401) {
      notifyAuthenticationExpired()
    }
    const errObj =
      payload && typeof payload === 'object' && 'error' in payload
        ? (payload as { error?: { code?: string; message?: string } }).error
        : undefined
    throw new TeamJobsApiError(
      response.status,
      errObj?.code ?? 'REQUEST_FAILED',
      errObj?.message ?? `Yêu cầu thất bại (HTTP ${response.status}).`,
    )
  }

  return payload as T
}

export const teamJobsService = {
  async logout(): Promise<void> {
    await requestJson<{ signedOut: boolean }>('/auth/logout', { method: 'POST' })
  },

  async listTenantUsers(): Promise<TenantUserOption[]> {
    const data = await requestJson<{ users: TenantUserOption[] }>('/auth/users')
    return data.users
  },

  async getMyScope(): Promise<UserDataScope> {
    const data = await requestJson<{ scope: UserDataScope }>('/team/scope')
    return data.scope
  },

  async listAssignments(): Promise<TeamAssignment[]> {
    const data = await requestJson<{ assignments: TeamAssignment[] }>('/team/assignments')
    return data.assignments
  },

  async assignMember(
    input: AssignMemberInput,
  ): Promise<{ assigned: boolean; userId: string; leaderId: string }> {
    return requestJson('/team/assignments', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  async unassignMember(userId: string): Promise<{ removed: boolean; userId: string }> {
    return requestJson(`/team/assignments/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    })
  },

  async listScopes(userId?: string): Promise<ProductScopeEntry[]> {
    const path = userId ? `/team/users/${encodeURIComponent(userId)}/scopes` : '/team/scopes'
    const data = await requestJson<{ scopes: ProductScopeEntry[] }>(path)
    return data.scopes
  },

  async setUserScopes(
    userId: string,
    categories: string[],
  ): Promise<{ userId: string; categories: string[] }> {
    return requestJson(`/team/users/${encodeURIComponent(userId)}/scopes`, {
      method: 'PUT',
      body: JSON.stringify({ categories }),
    })
  },

  async listJobs(filters?: { status?: JobStatus; category?: string }): Promise<WorkJob[]> {
    const params = new URLSearchParams()
    if (filters?.status) params.set('status', filters.status)
    if (filters?.category) params.set('category', filters.category)
    const query = params.toString()
    const data = await requestJson<{ jobs: WorkJob[] }>(`/jobs${query ? `?${query}` : ''}`)
    return data.jobs
  },

  async createJob(input: CreateJobInput): Promise<WorkJob> {
    const data = await requestJson<{ job: WorkJob }>('/jobs', {
      method: 'POST',
      body: JSON.stringify(input),
    })
    return data.job
  },

  async updateJobStatus(jobId: string, input: UpdateJobStatusInput): Promise<WorkJob> {
    const data = await requestJson<{ job: WorkJob }>(`/jobs/${encodeURIComponent(jobId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
    return data.job
  },
}
