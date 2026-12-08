export type PlanPeriodType = 'week' | 'month'
export type Translate = (vi: string, en: string) => string

export interface AvailableJobView {
  id: string
  title: string
  category: string
  assigneeId: string
  assigneeName: string
  status: string
  priority?: string | null
}

export interface PlanTaskView {
  jobId: string
  jobTitle: string
  category: string
  assigneeId: string
  assigneeName: string
  status: string
  priority?: string | null
  dueAt: string | null
  planTitle?: string | null
  reportNote?: string | null
}

export interface PlanReportView {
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
  tasks: PlanTaskView[]
  summary: {
    total: number
    completed: number
    inProgress: number
    overdue: number
    completionRate: number
  }
}

export interface PlanHistoryView {
  plan: PlanHistoryTarget
  history: {
    id: string
    actorName: string | null
    action: string
    createdAt: string
  }[]
}

export interface PlanHistoryTarget {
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
