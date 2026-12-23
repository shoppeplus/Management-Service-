import { DomainError } from '../../database.mjs'
import {
  getUserDataScopeAsync,
  hasPermissionAsync,
  hierarchyTierForRole,
} from '../../access-control.mjs'
import { parseOverviewViewMode, parsePeriodQuery } from './schema.mjs'
import * as repo from './repository.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

const datePart = (value) => value.toISOString().slice(0, 10)

export function periodBounds(periodType, periodStart) {
  const start = new Date(`${periodStart}T00:00:00.000Z`)
  if (!Number.isFinite(start.getTime()) || datePart(start) !== periodStart)
    fail(422, 'INVALID_PERIOD', 'Ngày bắt đầu kỳ kế hoạch không hợp lệ.')
  const day = start.getUTCDay()
  if (periodType === 'week' && day !== 1)
    fail(422, 'INVALID_PERIOD', 'Kế hoạch tuần phải bắt đầu vào thứ Hai.')
  if (periodType === 'month' && start.getUTCDate() !== 1)
    fail(422, 'INVALID_PERIOD', 'Kế hoạch tháng phải bắt đầu vào ngày đầu tháng.')
  const end = new Date(start)
  if (periodType === 'week') end.setUTCDate(end.getUTCDate() + 6)
  else end.setUTCMonth(end.getUTCMonth() + 1, 0)
  return {
    periodStart,
    periodEnd: datePart(end),
    dueAt: `${datePart(end)}T23:59:59.999Z`,
  }
}

export function firstDayOfMonth(value) {
  return `${value.slice(0, 7)}-01`
}

export async function scopeFor(db, actor) {
  const [scope, canReadJobs] = await Promise.all([
    getUserDataScopeAsync(db, actor.tenantId, actor.userId, actor.role),
    hasPermissionAsync(db, actor.tenantId, actor.userId, actor.role, 'jobs.read'),
  ])
  if (scope.tier !== 'F0' && scope.tier !== 'F1')
    fail(403, 'FORBIDDEN', 'Chỉ Admin và Leader mới được xem tổng quan nhân viên.')
  if (!canReadJobs) fail(403, 'FORBIDDEN', 'Bạn không có quyền xem thống kê công việc.')
  const userIds = scope.isTenantWide ? null : [...new Set([actor.userId, ...scope.teamMemberIds])]
  return { ...scope, userIds }
}

async function visibleUsers(db, actor, scope) {
  const [users, assignments] = await Promise.all([
    repo.listUsers(db, actor.tenantId, scope.userIds),
    repo.listAssignments(db, actor.tenantId, scope.userIds),
  ])
  const leaderByUserId = new Map(assignments.map((item) => [item.userId, item]))
  return users
    .filter((user) => hierarchyTierForRole(user.role) !== 'F0')
    .map((user) => {
      const assignment = leaderByUserId.get(user.id)
      return {
        ...user,
        leaderId: assignment?.leaderId ?? (user.id === actor.userId ? actor.userId : null),
        leaderName: assignment?.leaderName ?? (user.id === actor.userId ? user.name : ''),
      }
    })
}

export function withinCategoryScope(job, scope) {
  return (
    scope.isTenantWide ||
    !job.category ||
    scope.categories.some(
      (category) => category.toLocaleLowerCase() === job.category.toLocaleLowerCase(),
    )
  )
}

function summarize(users, tasks, now, includeOverdue) {
  const summaries = new Map(
    users.map((user) => [
      user.id,
      {
        userId: user.id,
        userName: user.name,
        role: user.role,
        active: user.active,
        leaderId: user.leaderId,
        leaderName: user.leaderName,
        total: 0,
        pending: 0,
        inProgress: 0,
        completed: 0,
        failed: 0,
        notCompleted: 0,
        overdue: includeOverdue ? 0 : null,
      },
    ]),
  )
  for (const task of tasks) {
    const row = summaries.get(task.assigneeId)
    if (!row) continue
    row.total += 1
    if (task.status === 'pending') row.pending += 1
    else if (task.status === 'in_progress') row.inProgress += 1
    else if (task.status === 'completed') row.completed += 1
    else if (task.status === 'failed') row.failed += 1
    if (task.status !== 'completed') {
      row.notCompleted += 1
      if (includeOverdue && task.dueAt && Date.parse(task.dueAt) < now.getTime()) row.overdue += 1
    }
  }
  for (const row of summaries.values())
    row.completionRate = row.total ? Math.round((row.completed * 100) / row.total) : 0
  return [...summaries.values()]
}

function summarizePlanTasks(tasks, now) {
  const completed = tasks.filter((task) => task.status === 'completed').length
  const pending = tasks.filter((task) => task.status === 'pending').length
  const inProgress = tasks.filter((task) => task.status === 'in_progress').length
  const failed = tasks.filter((task) => task.status === 'failed').length
  const overdue = tasks.filter(
    (task) => task.status !== 'completed' && Date.parse(task.dueAt) < now.getTime(),
  ).length
  return {
    total: tasks.length,
    pending,
    inProgress,
    completed,
    failed,
    notCompleted: tasks.length - completed,
    overdue,
    completionRate: tasks.length ? Math.round((completed * 100) / tasks.length) : 0,
  }
}

export function createEmployeeMetrics(db, { now = () => new Date() } = {}) {
  const readPeriod = (periodType, periodStart) => parsePeriodQuery(periodType, periodStart)
  const readTasks = async (actor, scope, period, userId, viewMode) => {
    const tasks =
      viewMode === 'general'
        ? await repo.listAllJobs(db, { tenantId: actor.tenantId, userIds: scope.userIds, userId })
        : await repo.listPlanJobs(db, {
            tenantId: actor.tenantId,
            ...period,
            leaderId: scope.isTenantWide ? null : actor.userId,
            userId,
          })
    return tasks.filter((task) => withinCategoryScope(task, scope))
  }

  return {
    async getOverview(actor, query) {
      const scope = await scopeFor(db, actor)
      const period = readPeriod(query.periodType, query.periodStart)
      const viewMode = parseOverviewViewMode(query.viewMode)
      const leaderId = scope.isTenantWide ? null : actor.userId
      const [users, plans, parentPlans, tasks] = await Promise.all([
        visibleUsers(db, actor, scope),
        viewMode === 'plan'
          ? repo.listPlans(db, { tenantId: actor.tenantId, ...period, leaderId })
          : [],
        viewMode === 'plan' && period.periodType === 'week'
          ? repo.listParentPlans(db, {
              tenantId: actor.tenantId,
              periodStart: firstDayOfMonth(period.periodStart),
              leaderId,
            })
          : [],
        readTasks(actor, scope, period, null, viewMode),
      ])
      const employeeSummaries = summarize(users, tasks, now(), viewMode === 'plan')
      return {
        viewMode,
        period,
        groups: [...new Set(users.map((user) => user.leaderId ?? 'unassigned'))].map((lid) => {
          const members = users.filter((user) => (user.leaderId ?? 'unassigned') === lid)
          return {
            leaderId: lid === 'unassigned' ? null : lid,
            leaderName: members[0]?.leaderName ?? 'Chưa có trưởng nhóm',
            employees: members.map((member) =>
              employeeSummaries.find((employee) => employee.userId === member.id),
            ),
          }
        }),
        plans,
        parentPlans,
        taskSummary: employeeSummaries.reduce(
          (total, employee) => ({
            total: total.total + employee.total,
            pending: total.pending + employee.pending,
            inProgress: total.inProgress + employee.inProgress,
            completed: total.completed + employee.completed,
            notCompleted: total.notCompleted + employee.notCompleted,
            overdue: total.overdue === null ? null : total.overdue + (employee.overdue ?? 0),
          }),
          {
            total: 0,
            pending: 0,
            inProgress: 0,
            completed: 0,
            notCompleted: 0,
            overdue: viewMode === 'plan' ? 0 : null,
          },
        ),
      }
    },
    async getEmployeeDetail(actor, userId, query) {
      const scope = await scopeFor(db, actor)
      const period = readPeriod(query.periodType, query.periodStart)
      const viewMode = parseOverviewViewMode(query.viewMode)
      const users = await visibleUsers(db, actor, scope)
      const employee = users.find((user) => user.id === userId)
      if (!employee) fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên trong phạm vi được phép.')
      const [tasks, plans] = await Promise.all([
        readTasks(actor, scope, period, userId, viewMode),
        viewMode === 'plan'
          ? repo.listPlans(db, {
              tenantId: actor.tenantId,
              ...period,
              leaderId: scope.isTenantWide ? null : actor.userId,
            })
          : [],
      ])
      const employeeSummary = summarize([employee], tasks, now(), viewMode === 'plan')[0]
      return { employee, summary: employeeSummary, tasks, plans, parentPlans: [], period, viewMode }
    },
    async getPlanReport(actor, query) {
      const scope = await scopeFor(db, actor)
      const period = readPeriod(query.periodType, query.periodStart)
      const leaderId = scope.isTenantWide ? null : actor.userId
      const [plans, rawTasks] = await Promise.all([
        repo.listPlans(db, { tenantId: actor.tenantId, ...period, leaderId }),
        repo.listPlanJobs(db, { tenantId: actor.tenantId, ...period, leaderId }),
      ])
      const tasks = rawTasks.filter((task) => withinCategoryScope(task, scope))
      const planReports = plans.map((plan) => {
        const planTasks =
          plan.periodType === 'month'
            ? tasks.filter((task) => task.parentPlanId === plan.id)
            : tasks.filter((task) => task.planId === plan.id)
        return { ...plan, tasks: planTasks, summary: summarizePlanTasks(planTasks, now()) }
      })
      const distinctTasks = [...new Map(tasks.map((task) => [task.jobId, task])).values()]
      return { period, plans: planReports, summary: summarizePlanTasks(distinctTasks, now()) }
    },
    async getPlanDetail(actor, planId) {
      const scope = await scopeFor(db, actor)
      const plan = await repo.findPlan(db, actor.tenantId, planId)
      if (!plan) fail(404, 'PLAN_NOT_FOUND', 'Không tìm thấy kế hoạch.')
      if (!scope.isTenantWide && plan.leaderId !== actor.userId)
        fail(404, 'PLAN_NOT_FOUND', 'Không tìm thấy kế hoạch trong phạm vi được phép.')
      const [rawTasks, history] = await Promise.all([
        repo.listPlanJobsById(db, actor.tenantId, planId),
        repo.listPlanHistory(db, actor.tenantId, planId),
      ])
      const tasks = rawTasks.filter((task) => withinCategoryScope(task, scope))
      return { plan, tasks, summary: summarizePlanTasks(tasks, now()), history }
    },
    async getPerformanceAnalytics(actor, userId) {
      const scope = await scopeFor(db, actor)
      const employee = (await visibleUsers(db, actor, scope)).find((user) => user.id === userId)
      if (!employee) fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên trong phạm vi được phép.')
      const [rawJobs, statusEvents] = await Promise.all([
        repo.listPerformanceJobs(db, actor.tenantId, userId),
        repo.listPerformanceStatusEvents(db, actor.tenantId, userId),
      ])
      const jobs = rawJobs.filter((job) => withinCategoryScope(job, scope))
      const jobsById = new Map(jobs.map((job) => [job.jobId, job]))
      const latestStatusByJob = new Map()
      const completionEvents = []
      for (const event of statusEvents) {
        const job = jobsById.get(event.jobId)
        if (!job) continue
        const parsedDetails = event.detailsJson ? JSON.parse(event.detailsJson) : {}
        const details =
          parsedDetails && typeof parsedDetails === 'object' && !Array.isArray(parsedDetails)
            ? parsedDetails
            : {}
        const from = typeof details.from === 'string' ? details.from : null
        const to = typeof details.to === 'string' ? details.to : null
        if (!to) continue
        const previous = latestStatusByJob.get(event.jobId)
        const startedAt =
          previous?.to === 'completed' && to !== 'completed'
            ? event.changedAt
            : (previous?.startedAt ?? job.createdAt)
        if (to === 'completed') {
          const durationMs = Date.parse(event.changedAt) - Date.parse(startedAt)
          completionEvents.push({
            jobId: job.jobId,
            completedAt: event.changedAt,
            startedAt,
            durationMs: Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : null,
            dueAt: job.dueAt,
            priority:
              typeof job.metadata.priority === 'string' &&
              ['low', 'normal', 'high', 'urgent'].includes(job.metadata.priority)
                ? job.metadata.priority
                : null,
          })
        }
        latestStatusByJob.set(event.jobId, { from, to, startedAt })
      }
      return {
        employeeId: userId,
        jobs: jobs.map((job) => ({
          jobId: job.jobId,
          title: job.title,
          status: job.status,
          createdAt: job.createdAt,
          dueAt: job.dueAt,
          priority:
            typeof job.metadata.priority === 'string' &&
            ['low', 'normal', 'high', 'urgent'].includes(job.metadata.priority)
              ? job.metadata.priority
              : null,
        })),
        completionEvents,
      }
    },
    async listAvailableJobs(actor) {
      const scope = await scopeFor(db, actor)
      const jobs = await repo.listAvailableJobs(db, {
        tenantId: actor.tenantId,
        userIds: scope.userIds,
      })
      return { jobs: jobs.filter((job) => withinCategoryScope(job, scope)) }
    },
  }
}
