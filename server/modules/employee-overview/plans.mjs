import { randomUUID } from 'node:crypto'
import { DomainError } from '../../database.mjs'
import { hasPermissionAsync } from '../../access-control.mjs'
import {
  createPlanSchema,
  parseEmployeeOverviewPayload,
  updatePlanJobsSchema,
  updatePlanSchema,
} from './schema.mjs'
import * as repo from './repository.mjs'
import { periodBounds, scopeFor, withinCategoryScope } from './metrics.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

const datePart = (value) => value.toISOString().slice(0, 10)

export function createEmployeePlanCommands(db, { now = () => new Date() } = {}) {
  const requirePlanEditor = async (actor, scope) => {
    const canAssignTeam = await hasPermissionAsync(
      db,
      actor.tenantId,
      actor.userId,
      actor.role,
      'jobs.assign_team',
    )
    if (scope.tier !== 'F1' || !canAssignTeam)
      fail(403, 'FORBIDDEN', 'Chỉ Leader mới được tạo kế hoạch cho nhóm.')
  }

  const requirePlan = async (executor, actor, scope, planId) => {
    const plan = await repo.findPlan(executor, actor.tenantId, planId)
    if (!plan) fail(404, 'PLAN_NOT_FOUND', 'Không tìm thấy kế hoạch.')
    if (!scope.isTenantWide && plan.leaderId !== actor.userId)
      fail(404, 'PLAN_NOT_FOUND', 'Không tìm thấy kế hoạch trong phạm vi được phép.')
    return plan
  }

  const validatePlanJobs = async (executor, actor, scope, plan, jobs) => {
    if (plan.periodType === 'month' && jobs.length)
      fail(422, 'INVALID_PLAN_JOBS', 'Công việc cần được gắn vào kế hoạch tuần.')
    const ids = jobs.map((job) => job.jobId)
    if (new Set(ids).size !== ids.length)
      fail(422, 'INVALID_PLAN_JOBS', 'Không thể thêm trùng công việc vào kế hoạch.')
    const start = new Date(`${plan.periodStart}T00:00:00.000Z`)
    const end = new Date(`${plan.periodEnd}T23:59:59.999Z`)
    const normalizedJobs = jobs.map((job) => {
      const dueDate = new Date(`${job.dueDate}T00:00:00.000Z`)
      if (
        !Number.isFinite(dueDate.getTime()) ||
        datePart(dueDate) !== job.dueDate ||
        dueDate < start ||
        dueDate > end
      )
        fail(422, 'INVALID_DUE_DATE', 'Hạn công việc phải nằm trong kỳ kế hoạch.')
      return { ...job, dueAt: `${job.dueDate}T23:59:59.999Z` }
    })
    const [workJobs, existingLinks] = await Promise.all([
      repo.findJobs(executor, actor.tenantId, ids),
      repo.findPlanLinks(executor, actor.tenantId, ids),
    ])
    if (workJobs.length !== ids.length)
      fail(404, 'JOB_NOT_FOUND', 'Một hoặc nhiều công việc không tồn tại trong doanh nghiệp.')
    const allowedUserIds = new Set([actor.userId, ...scope.teamMemberIds])
    for (const job of workJobs)
      if (!allowedUserIds.has(job.assigneeId) || !withinCategoryScope(job, scope))
        fail(403, 'FORBIDDEN', 'Công việc nằm ngoài phạm vi nhóm hoặc danh mục được giao.')
    if (existingLinks.some((link) => link.planId !== plan.id))
      fail(409, 'JOB_ALREADY_PLANNED', 'Công việc đã được gắn vào một kế hoạch khác.')
    return normalizedJobs
  }

  return {
    async createPlan(actor, input) {
      const scope = await scopeFor(db, actor)
      await requirePlanEditor(actor, scope)
      const payload = parseEmployeeOverviewPayload(createPlanSchema, input)
      const dates = periodBounds(payload.periodType, payload.periodStart)
      if (payload.periodType === 'month' && payload.parentPlanId)
        fail(422, 'INVALID_PLAN_PARENT', 'Kế hoạch tháng không thể có kế hoạch cha.')
      if (payload.periodType === 'month' && payload.jobIds.length)
        fail(422, 'INVALID_PLAN_JOBS', 'Công việc cần được gắn vào kế hoạch tuần.')
      const stamp = now().toISOString()
      const planId = randomUUID()
      return db.tenantWriter(actor.tenantId).transaction(async (tx) => {
        if (payload.parentPlanId) {
          const parent = await repo.findPlan(tx, actor.tenantId, payload.parentPlanId)
          if (
            !parent ||
            parent.periodType !== 'month' ||
            parent.leaderId !== actor.userId ||
            parent.periodEnd < dates.periodStart ||
            parent.periodStart > dates.periodEnd
          )
            fail(422, 'INVALID_PLAN_PARENT', 'Kế hoạch tháng liên kết không hợp lệ.')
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
        const jobs = await validatePlanJobs(tx, actor, scope, plan, requestedJobs)
        await repo.insertPlan(tx, {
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
        for (const job of jobs)
          await repo.insertPlanJob(tx, {
            id: randomUUID(),
            tenantId: actor.tenantId,
            planId,
            jobId: job.jobId,
            dueAt: job.dueAt,
            createdAt: stamp,
          })
        await repo.insertAudit({
          db: tx,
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
        return { plan: await repo.findPlan(tx, actor.tenantId, planId) }
      })
    },
    async updatePlan(actor, planId, input) {
      const scope = await scopeFor(db, actor)
      await requirePlanEditor(actor, scope)
      const payload = parseEmployeeOverviewPayload(updatePlanSchema, input)
      const stamp = now().toISOString()
      return db.tenantWriter(actor.tenantId).transaction(async (tx) => {
        const plan = await requirePlan(tx, actor, scope, planId)
        const parentPlanId = payload.parentPlanId === undefined ? undefined : payload.parentPlanId
        if (plan.periodType === 'month' && parentPlanId)
          fail(422, 'INVALID_PLAN_PARENT', 'Kế hoạch tháng không thể có kế hoạch cha.')
        if (parentPlanId) {
          const parent = await repo.findPlan(tx, actor.tenantId, parentPlanId)
          if (
            !parent ||
            parent.periodType !== 'month' ||
            parent.leaderId !== actor.userId ||
            parent.periodEnd < plan.periodStart ||
            parent.periodStart > plan.periodEnd
          )
            fail(422, 'INVALID_PLAN_PARENT', 'Kế hoạch tháng liên kết không hợp lệ.')
        }
        await repo.updatePlan(tx, {
          tenantId: actor.tenantId,
          planId,
          leaderId: actor.userId,
          title: payload.title,
          note: payload.note,
          parentPlanId,
          updatedAt: stamp,
        })
        await repo.insertAudit({
          db: tx,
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
        return { plan: await repo.findPlan(tx, actor.tenantId, planId) }
      })
    },
    async updatePlanJobs(actor, planId, input) {
      const scope = await scopeFor(db, actor)
      await requirePlanEditor(actor, scope)
      const payload = parseEmployeeOverviewPayload(updatePlanJobsSchema, input)
      const stamp = now().toISOString()
      return db.tenantWriter(actor.tenantId).transaction(async (tx) => {
        const plan = await requirePlan(tx, actor, scope, planId)
        const jobs = await validatePlanJobs(tx, actor, scope, plan, payload.jobs)
        const before = (await repo.listPlanJobsById(tx, actor.tenantId, planId)).map(
          (job) => job.jobId,
        )
        await repo.replacePlanJobs(tx, { tenantId: actor.tenantId, planId, jobs, createdAt: stamp })
        await repo.insertAudit({
          db: tx,
          id: randomUUID(),
          tenantId: actor.tenantId,
          actorId: actor.userId,
          action: 'team.plan.jobs.updated',
          entityId: planId,
          details: { previousJobIds: before, jobIds: jobs.map((job) => job.jobId) },
          createdAt: stamp,
        })
        return { plan, tasks: await repo.listPlanJobsById(tx, actor.tenantId, planId) }
      })
    },
    async deletePlan(actor, planId) {
      const scope = await scopeFor(db, actor)
      await requirePlanEditor(actor, scope)
      const stamp = now().toISOString()
      return db.tenantWriter(actor.tenantId).transaction(async (tx) => {
        const plan = await requirePlan(tx, actor, scope, planId)
        const dependencies = await repo.countPlanDependencies(tx, actor.tenantId, planId)
        if (dependencies.jobs || dependencies.children)
          fail(
            409,
            'PLAN_HAS_DEPENDENCIES',
            'Không thể xóa kế hoạch đã có công việc hoặc kế hoạch tuần liên kết.',
          )
        await repo.insertAudit({
          db: tx,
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
        await repo.deletePlan(tx, actor.tenantId, planId, actor.userId)
        return { deleted: true, planId }
      })
    },
  }
}
