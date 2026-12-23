export type HierarchyTier = 'F0' | 'F1' | 'F2'

export type JobStatus = 'pending' | 'in_progress' | 'completed' | 'failed'

export interface UserDataScope {
  tier: HierarchyTier
  isTenantWide: boolean
  teamMemberIds: string[]
  categories: string[]
  shopIds?: string[]
}

export interface TeamAssignment {
  id: string
  userId: string
  userName: string
  userRole: string
  userActive: boolean
  leaderId: string
  leaderName: string
  assignedBy: string
  createdAt: string
}

export interface ProductScopeEntry {
  id: string
  userId: string
  category: string
  assignedBy: string
  createdAt: string
}

export interface WorkJob {
  id: string
  title: string
  description: string
  category: string
  assigneeId: string
  assigneeName?: string
  assignedBy: string
  assignedByName?: string
  status: JobStatus
  reportNote: string
  metadata: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface AssignMemberInput {
  userId: string
  leaderId: string
}

export interface CreateJobInput {
  title: string
  description?: string
  category?: string
  assigneeId: string
  metadata?: Record<string, unknown>
  priority?: 'low' | 'normal' | 'high' | 'urgent'
}

export interface UpdateJobStatusInput {
  status: JobStatus
  reportNote?: string
}

export interface TenantUserOption {
  id: string
  name: string
  email: string | null
  role: string
  active: boolean
}

export interface JobSummary {
  total: number
  pending: number
  inProgress: number
  completed: number
  failed: number
  completionRate: number
}

export interface TeamScopeService {
  listAssignments(): Promise<TeamAssignment[]>
  listScopes(): Promise<ProductScopeEntry[]>
  assignMember(input: AssignMemberInput): Promise<unknown>
  unassignMember(userId: string): Promise<unknown>
  setUserScopes(userId: string, categories: string[]): Promise<unknown>
}
