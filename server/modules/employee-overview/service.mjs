import { randomUUID } from 'node:crypto'
import { DomainError, transaction } from '../../database.mjs'
import { getUserDataScope, hasPermission, hierarchyTierForRole } from '../../access-control.mjs'
import {
  createPlanSchema,
  parseEmployeeOverviewPayload,
  parseOverviewViewMode,
  parsePeriodQuery,
  updatePlanJobsSchema,
  updatePlanSchema,
} from './schema.mjs'
import * as repo from './repository.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

const datePart = (value) => value.toISOString().slice(0, 10)

function periodBounds(periodType, periodStart) {
  const start = new Date(`${periodStart}T00:00:00.000Z`)
  if (!Number.isFinite(start.getTime()) || datePart(start) !== periodStart) {
    fail(422, 'INVALID_PERIOD', 'Ngày bắt đầu kỳ kế hoạch không hợp lệ.')
  }
  const day = start.getUTCDay()
  if (periodType === 'week' && day !== 1) {
    fail(422, 'INVALID_PERIOD', 'Kế hoạch tuần phải bắt đầu vào thứ Hai.')
  }
  if (periodType === 'month' && start.getUTCDate() !== 1) {
    fail(422, 'INVALID_PERIOD', 'Kế hoạch tháng phải bắt đầu vào ngày đầu tháng.')
  }
  const end = new Date(start)
  if (periodType === 'week') end.setUTCDate(end.getUTCDate() + 6)
  else end.setUTCMonth(end.getUTCMonth() + 1, 0)
  return {
    periodStart,
    periodEnd: datePart(end),
    dueAt: `${datePart(end)}T23:59:59.999Z`,
  }
}

function firstDayOfMonth(value) {
  return `${value.slice(0, 7)}-01`
}

function scopeFor(db, actor) {
  const scope = getUserDataScope(db, actor.tenantId, actor.userId, actor.role)
  if (scope.tier !== 'F0' && scope.tier !== 'F1') {
    fail(403, 'FORBIDDEN', 'Chỉ Admin và Leader mới được xem tổng quan nhân viên.')
  }
  if (!hasPermission(db, actor.tenantId, actor.userId, actor.role, 'jobs.read')) {
    fail(403, 'FORBIDDEN', 'Bạn không có quyền xem thống kê công việc.')
  }
  const userIds = scope.isTenantWide ? null : [...new Set([actor.userId, ...scope.teamMemberIds])]
  return { ...scope, userIds }
}

function visibleUsers(db, actor, scope) {
  const users = repo.listUsers(db, actor.tenantId, scope.userIds)
  const assignments = repo.listAssignments(db, actor.tenantId, scope.userIds)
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

function withinCategoryScope(job, scope) {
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
      if (includeOverdue && task.dueAt && Date.parse(task.dueAt) < now.getTime()) {
        row.overdue += 1
      }
    }
  }
  for (const row of summaries.values()) {
    row.completionRate = row.total ? Math.round((row.completed * 100) / row.total) : 0
  }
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

export function createEmployeeOverview(db, { now = () => new Date() } = {}) {
  const requirePlanEditor = (actor, scope) => {
    if (
      scope.tier !== 'F1' ||
      !hasPermission(db, actor.tenantId, actor.userId, actor.role, 'jobs.assign_team')
    ) {
      fail(403, 'FORBIDDEN', 'Chỉ Leader mới được tạo kế hoạch cho nhóm.')
    }
  }

  const readPeriod = (periodType, periodStart) => parsePeriodQuery(periodType, periodStart)

  const readTasks = (actor, scope, period, userId, viewMode) => {
    const tasks =
      viewMode === 'general'
        ? repo.listAllJobs(db, {
            tenantId: actor.tenantId,
            userIds: scope.userIds,
            userId,
          })
        : repo.listPlanJobs(db, {
            tenantId: actor.tenantId,
            ...period,
            leaderId: scope.isTenantWide ? null : actor.userId,
            userId,
          })
    return tasks.filter((task) => withinCategoryScope(task, scope))
  }

  const requirePlan = (actor, scope, planId) => {
    const plan = repo.findPlan(db, actor.tenantId, planId)
    if (!plan) fail(404, 'PLAN_NOT_FOUND', 'Không tìm thấy kế hoạch.')
    if (!scope.isTenantWide && plan.leaderId !== actor.userId) {
      fail(404, 'PLAN_NOT_FOUND', 'Không tìm thấy kế hoạch trong phạm vi được phép.')
    }
    return plan
  }

  const validatePlanJobs = (actor, scope, plan, jobs) => {
    if (plan.periodType === 'month' && jobs.length) {
      fail(422, 'INVALID_PLAN_JOBS', 'Công việc cần được gắn vào kế hoạch tuần.')
    }
    const ids = jobs.map((job) => job.jobId)
    if (new Set(ids).size !== ids.length) {
      fail(422, 'INVALID_PLAN_JOBS', 'Không thể thêm trùng công việc vào kế hoạch.')
    }
    const start = new Date(`${plan.periodStart}T00:00:00.000Z`)
    const end = new Date(`${plan.periodEnd}T23:59:59.999Z`)
    const normalizedJobs = jobs.map((job) => {
      const dueDate = new Date(`${job.dueDate}T00:00:00.000Z`)
      if (
        !Number.isFinite(dueDate.getTime()) ||
        datePart(dueDate) !== job.dueDate ||
        dueDate < start ||
        dueDate > end
      ) {
        fail(422, 'INVALID_DUE_DATE', 'Hạn công việc phải nằm trong kỳ kế hoạch.')
      }
      return { ...job, dueAt: `${job.dueDate}T23:59:59.999Z` }
    })
    const workJobs = repo.findJobs(db, actor.tenantId, ids)
    if (workJobs.length !== ids.length) {
      fail(404, 'JOB_NOT_FOUND', 'Một hoặc nhiều công việc không tồn tại trong doanh nghiệp.')
    }
    const allowedUserIds = new Set([actor.userId, ...scope.teamMemberIds])
    for (const job of workJobs) {
      if (!allowedUserIds.has(job.assigneeId) || !withinCategoryScope(job, scope)) {
        fail(403, 'FORBIDDEN', 'Công việc nằm ngoài phạm vi nhóm hoặc danh mục được giao.')
      }
    }
    const existingLinks = repo.findPlanLinks(db, actor.tenantId, ids)
    if (existingLinks.some((link) => link.planId !== plan.id)) {
      fail(409, 'JOB_ALREADY_PLANNED', 'Công việc đã được gắn vào một kế hoạch khác.')
    }
    return normalizedJobs
  }

  return {
    getOverview(actor, query) {
      const scope = scopeFor(db, actor)
      const period = readPeriod(query.periodType, query.periodStart)
      const viewMode = parseOverviewViewMode(query.viewMode)
      const users = visibleUsers(db, actor, scope)
      const plans =
        viewMode === 'plan'
          ? repo.listPlans(db, {
              tenantId: actor.tenantId,
              ...period,
              leaderId: scope.isTenantWide ? null : actor.userId,
            })
          : []
      const parentPlans =
        viewMode === 'plan' && period.periodType === 'week'
          ? repo.listParentPlans(db, {
              tenantId: actor.tenantId,
              periodStart: firstDayOfMonth(period.periodStart),
              leaderId: scope.isTenantWide ? null : actor.userId,
            })
          : []
      const tasks = readTasks(actor, scope, period, null, viewMode)
      const employeeSummaries = summarize(users, tasks, now(), viewMode === 'plan')
      return {
        viewMode,
        period,
        groups: [...new Set(users.map((user) => user.leaderId ?? 'unassigned'))].map((leaderId) => {
          const members = users.filter((user) => (user.leaderId ?? 'unassigned') === leaderId)
          return {
            leaderId: leaderId === 'unassigned' ? null : leaderId,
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

    getEmployeeDetail(actor, userId, query) {
      const scope = scopeFor(db, actor)
      const period = readPeriod(query.periodType, query.periodStart)
      const viewMode = parseOverviewViewMode(query.viewMode)
      const users = visibleUsers(db, actor, scope)
      const employee = users.find((user) => user.id === userId)
      if (!employee) fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên trong phạm vi được phép.')
      const tasks = readTasks(actor, scope, period, userId, viewMode)
      const plans =
        viewMode === 'plan'
          ? repo.listPlans(db, {
              tenantId: actor.tenantId,
              ...period,
              leaderId: scope.isTenantWide ? null : actor.userId,
            })
          : []
      const employeeSummary = summarize([employee], tasks, now(), viewMode === 'plan')[0]
      return { employee, summary: employeeSummary, tasks, plans, parentPlans: [], period, viewMode }
    },

    getPlanReport(actor, query) {
      const scope = scopeFor(db, actor)
      const period = readPeriod(query.periodType, query.periodStart)
      const plans = repo.listPlans(db, {
        tenantId: actor.tenantId,
        ...period,
        leaderId: scope.isTenantWide ? null : actor.userId,
      })
      const tasks = repo
        .listPlanJobs(db, {
          tenantId: actor.tenantId,
          ...period,
          leaderId: scope.isTenantWide ? null : actor.userId,
        })
        .filter((task) => withinCategoryScope(task, scope))
      const planReports = plans.map((plan) => {
        const planTasks =
          plan.periodType === 'month'
            ? tasks.filter((task) => task.parentPlanId === plan.id)
            : tasks.filter((task) => task.planId === plan.id)
        return {
          ...plan,
          tasks: planTasks,
          summary: summarizePlanTasks(planTasks, now()),
        }
      })
      const distinctTasks = [...new Map(tasks.map((task) => [task.jobId, task])).values()]
      return {
        period,
        plans: planReports,
        summary: summarizePlanTasks(distinctTasks, now()),
      }
    },

    getPlanDetail(actor, planId) {
      const scope = scopeFor(db, actor)
      const plan = requirePlan(actor, scope, planId)
      const tasks = repo
        .listPlanJobsById(db, actor.tenantId, planId)
        .filter((task) => withinCategoryScope(task, scope))
      const history = repo.listPlanHistory(db, actor.tenantId, planId)
      return { plan, tasks, summary: summarizePlanTasks(tasks, now()), history }
    },

    getPerformanceAnalytics(actor, userId) {
      const scope = scopeFor(db, actor)
      const employee = visibleUsers(db, actor, scope).find((user) => user.id === userId)
      if (!employee) fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên trong phạm vi được phép.')

      const jobs = repo
        .listPerformanceJobs(db, actor.tenantId, userId)
        .filter((job) => withinCategoryScope(job, scope))
      const jobsById = new Map(jobs.map((job) => [job.jobId, job]))
      const latestStatusByJob = new Map()
      const completionEvents = []

      for (const event of repo.listPerformanceStatusEvents(db, actor.tenantId, userId)) {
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

    listAvailableJobs(actor) {
      const scope = scopeFor(db, actor)
      const jobs = repo.listAvailableJobs(db, { tenantId: actor.tenantId, userIds: scope.userIds })
      return {
        jobs: jobs.filter((job) => withinCategoryScope(job, scope)),
      }
    },

    createPlan(actor, input) {
      const scope = scopeFor(db, actor)
      requirePlanEditor(actor, scope)
      const payload = parseEmployeeOverviewPayload(createPlanSchema, input)
      const dates = periodBounds(payload.periodType, payload.periodStart)
      if (payload.periodType === 'month' && payload.parentPlanId) {
        fail(422, 'INVALID_PLAN_PARENT', 'Kế hoạch tháng không thể có kế hoạch cha.')
      }
      if (payload.periodType === 'month' && payload.jobIds.length) {
        fail(422, 'INVALID_PLAN_JOBS', 'Công việc cần được gắn vào kế hoạch tuần.')
      }
      const stamp = now().toISOString()
      const planId = randomUUID()
      return transaction(db, () => {
        if (payload.parentPlanId) {
          const parent = repo.findPlan(db, actor.tenantId, payload.parentPlanId)
          if (
            !parent ||
            parent.periodType !== 'month' ||
            parent.leaderId !== actor.userId ||
            parent.periodEnd < dates.periodStart ||
            parent.periodStart > dates.periodEnd
          ) {
            fail(422, 'INVALID_PLAN_PARENT', 'Kế hoạch tháng liên kết không hợp lệ.')
          }
        }
        const plan = {
          id: planId,
          leaderId: actor.userId,
          periodType: payload.periodType,
          periodStart: dates.periodStart,
          periodEnd: dates.periodEnd,
        }
        const requestedJobs =
          payload.jobs ?? payload.jobIds.map((jobId) => ({ jobId, dueDate: dates.periodEnd }))
        const jobs = validatePlanJobs(actor, scope, plan, requestedJobs)
        repo.insertPlan(db, {
          id: planId,
          tenantId: actor.tenantId,
          leaderId: actor.userId,
          parentPlanId: payload.parentPlanId,
          periodType: payload.periodType,
          periodStart: dates.periodStart,
          periodEnd: dates.periodEnd,
          title: payload.title,
          note: payload.note,
          createdAt: stamp,
          updatedAt: stamp,
        })
        for (const job of jobs) {
          repo.insertPlanJob(db, {
            id: randomUUID(),
            tenantId: actor.tenantId,
            planId,
            jobId: job.jobId,
            dueAt: job.dueAt,
            createdAt: stamp,
          })
        }
        repo.insertAudit({
          db,
          id: randomUUID(),
          tenantId: actor.tenantId,
          actorId: actor.userId,
          entityId: planId,
          details: {
            periodType: payload.periodType,
            periodStart: dates.periodStart,
            jobIds: jobs.map((job) => job.jobId),
          },
          createdAt: stamp,
        })
        return { plan: repo.findPlan(db, actor.tenantId, planId) }
      })
    },

    updatePlan(actor, planId, input) {
      const scope = scopeFor(db, actor)
      requirePlanEditor(actor, scope)
      const payload = parseEmployeeOverviewPayload(updatePlanSchema, input)
      const stamp = now().toISOString()
      return transaction(db, () => {
        const plan = requirePlan(actor, scope, planId)
        const parentPlanId = payload.parentPlanId === undefined ? undefined : payload.parentPlanId
        if (plan.periodType === 'month' && parentPlanId) {
          fail(422, 'INVALID_PLAN_PARENT', 'Kế hoạch tháng không thể có kế hoạch cha.')
        }
        if (parentPlanId) {
          const parent = repo.findPlan(db, actor.tenantId, parentPlanId)
          if (
            !parent ||
            parent.periodType !== 'month' ||
            parent.leaderId !== actor.userId ||
            parent.periodEnd < plan.periodStart ||
            parent.periodStart > plan.periodEnd
          ) {
            fail(422, 'INVALID_PLAN_PARENT', 'Kế hoạch tháng liên kết không hợp lệ.')
          }
        }
        repo.updatePlan(db, {
          tenantId: actor.tenantId,
          planId,
          leaderId: actor.userId,
          title: payload.title,
          note: payload.note,
          parentPlanId,
          updatedAt: stamp,
        })
        repo.insertAudit({
          db,
          id: randomUUID(),
          tenantId: actor.tenantId,
          actorId: actor.userId,
          action: 'team.plan.updated',
          entityId: planId,
          details: {
            title: payload.title ?? plan.title,
            note: payload.note ?? plan.note,
            parentPlanId: parentPlanId === undefined ? plan.parentPlanId : parentPlanId,
          },
          createdAt: stamp,
        })
        return { plan: repo.findPlan(db, actor.tenantId, planId) }
      })
    },

    updatePlanJobs(actor, planId, input) {
      const scope = scopeFor(db, actor)
      requirePlanEditor(actor, scope)
      const payload = parseEmployeeOverviewPayload(updatePlanJobsSchema, input)
      const stamp = now().toISOString()
      return transaction(db, () => {
        const plan = requirePlan(actor, scope, planId)
        const jobs = validatePlanJobs(actor, scope, plan, payload.jobs)
        const before = repo.listPlanJobsById(db, actor.tenantId, planId).map((job) => job.jobId)
        repo.replacePlanJobs(db, {
          tenantId: actor.tenantId,
          planId,
          jobs,
          createdAt: stamp,
        })
        repo.insertAudit({
          db,
          id: randomUUID(),
          tenantId: actor.tenantId,
          actorId: actor.userId,
          action: 'team.plan.jobs.updated',
          entityId: planId,
          details: {
            previousJobIds: before,
            jobIds: jobs.map((job) => job.jobId),
          },
          createdAt: stamp,
        })
        return { plan, tasks: repo.listPlanJobsById(db, actor.tenantId, planId) }
      })
    },

    deletePlan(actor, planId) {
      const scope = scopeFor(db, actor)
      requirePlanEditor(actor, scope)
      const stamp = now().toISOString()
      return transaction(db, () => {
        const plan = requirePlan(actor, scope, planId)
        const dependencies = repo.countPlanDependencies(db, actor.tenantId, planId)
        if (dependencies.jobs || dependencies.children) {
          fail(
            409,
            'PLAN_HAS_DEPENDENCIES',
            'Không thể xóa kế hoạch đã có công việc hoặc kế hoạch tuần liên kết.',
          )
        }
        repo.insertAudit({
          db,
          id: randomUUID(),
          tenantId: actor.tenantId,
          actorId: actor.userId,
          action: 'team.plan.deleted',
          entityId: planId,
          details: {
            title: plan.title,
            periodType: plan.periodType,
            periodStart: plan.periodStart,
          },
          createdAt: stamp,
        })
        repo.deletePlan(db, actor.tenantId, planId, actor.userId)
        return { deleted: true, planId }
      })
    },
  }
}
