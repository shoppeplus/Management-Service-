export type PlanPeriodType = 'week' | 'month'
export type EmployeeOverviewViewMode = 'general' | 'plan'

export type EmployeeJobStatus = 'pending' | 'in_progress' | 'completed' | 'failed'

export interface EmployeeSummary {
  userId: string
  userName: string
  role: string
  active: boolean
  leaderId: string | null
  leaderName: string
  total: number
  pending: number
  inProgress: number
  completed: number
  failed: number
  notCompleted: number
  overdue: number | null
  completionRate: number
}

export interface EmployeeGroup {
  leaderId: string | null
  leaderName: string
  employees: EmployeeSummary[]
}

export interface EmployeePlan {
  id: string
  leaderId: string
  leaderName: string
  parentPlanId: string | null
  periodType: PlanPeriodType
  periodStart: string
  periodEnd: string
  title: string
  note: string
  createdAt: string
  updatedAt: string
}

export interface EmployeeTask {
  planJobId: string | null
  dueAt: string | null
  planId: string | null
  parentPlanId: string | null
  planTitle: string | null
  planPeriodType: PlanPeriodType | null
  planPeriodStart: string | null
  jobId: string
  jobTitle: string
  description: string
  category: string
  assigneeId: string
  assigneeName: string
  status: EmployeeJobStatus
  reportNote: string
  priority?: EmployeeWorkPriority | null
  createdAt: string
  updatedAt: string
}

export interface AvailableJob {
  id: string
  title: string
  category: string
  assigneeId: string
  assigneeName: string
  status: EmployeeJobStatus
  priority?: EmployeeWorkPriority | null
}

export interface EmployeeOverview {
  viewMode: EmployeeOverviewViewMode
  period: { periodType: PlanPeriodType; periodStart: string }
  groups: EmployeeGroup[]
  plans: EmployeePlan[]
  parentPlans: EmployeePlan[]
  taskSummary: {
    total: number
    pending: number
    inProgress: number
    completed: number
    notCompleted: number
    overdue: number | null
  }
}

export interface EmployeeDetail {
  employee: EmployeeSummary
  summary: EmployeeSummary
  tasks: EmployeeTask[]
  plans: EmployeePlan[]
  period: { periodType: PlanPeriodType; periodStart: string }
  viewMode: EmployeeOverviewViewMode
}

export type EmployeeWorkPriority = 'low' | 'normal' | 'high' | 'urgent'

export interface EmployeePerformanceJob {
  jobId: string
  title: string
  status: EmployeeJobStatus
  createdAt: string
  dueAt: string | null
  priority: EmployeeWorkPriority | null
}

export interface EmployeeCompletionEvent {
  jobId: string
  completedAt: string
  startedAt: string
  durationMs: number | null
  dueAt: string | null
  priority: EmployeeWorkPriority | null
}

export interface EmployeePerformanceData {
  employeeId: string
  jobs: EmployeePerformanceJob[]
  completionEvents: EmployeeCompletionEvent[]
}

export interface CreateEmployeePlanInput {
  periodType: PlanPeriodType
  periodStart: string
  title: string
  note: string
  parentPlanId?: string | null
  jobIds?: string[]
  jobs?: { jobId: string; dueDate: string }[]
}

export interface EmployeePlanSummary {
  total: number
  pending: number
  inProgress: number
  completed: number
  failed: number
  notCompleted: number
  overdue: number
  completionRate: number
}

export interface EmployeePlanReport extends EmployeePlan {
  tasks: EmployeeTask[]
  summary: EmployeePlanSummary
}

export interface EmployeePlanReportData {
  period: { periodType: PlanPeriodType; periodStart: string }
  plans: EmployeePlanReport[]
  summary: EmployeePlanSummary
}

export interface EmployeePlanDetail {
  plan: EmployeePlan
  tasks: EmployeeTask[]
  summary: EmployeePlanSummary
  history: EmployeePlanHistoryEvent[]
}

export interface EmployeePlanHistoryEvent {
  id: string
  actorId: string
  actorName: string | null
  action: string
  entityId: string
  details: Record<string, unknown>
  createdAt: string
}

export interface UpdateEmployeePlanInput {
  title?: string
  note?: string
  parentPlanId?: string | null
}

export interface EmployeePanelService {
  listAvailableJobs(): Promise<AvailableJob[]>
  getOverview(
    view: EmployeeOverviewViewMode,
    period: PlanPeriodType,
    start: string,
  ): Promise<EmployeeOverview>
  getEmployeeDetail(
    id: string,
    view: EmployeeOverviewViewMode,
    period: PlanPeriodType,
    start: string,
  ): Promise<EmployeeDetail>
  createPlan(input: CreateEmployeePlanInput): Promise<unknown>
}
