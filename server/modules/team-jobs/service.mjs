import { randomUUID } from 'node:crypto'
import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import {
  canAccessCategoryScope,
  canAccessUserScope,
  getUserDataScopeAsync,
  hasPermissionAsync,
  hierarchyTierForRole,
} from '../../access-control.mjs'
import {
  JOB_STATUSES,
  assignMemberSchema,
  createJobSchema,
  parseTeamJobPayload,
  setProductScopesSchema,
  updateJobStatusSchema,
} from './schema.mjs'
import * as repo from './repository.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export function createTeamJobs(db, { now = () => new Date() } = {}) {
  const asyncDb = createAsyncDatabase(db)

  const requirePerm = async (actor, permission, message, executor = asyncDb) => {
    const allowed = await hasPermissionAsync(
      executor,
      actor.tenantId,
      actor.userId,
      actor.role,
      permission,
    )
    if (!allowed) fail(403, 'FORBIDDEN', message)
  }

  const audit = (actor, action, entityId, details, executor = asyncDb) =>
    repo.insertAudit(executor, {
      id: randomUUID(),
      tenantId: actor.tenantId,
      actorId: actor.userId,
      action,
      entityId,
      details,
      createdAt: now().toISOString(),
    })

  return {
    async getMyScope(actor) {
      const scope = await getUserDataScopeAsync(asyncDb, actor.tenantId, actor.userId, actor.role)
      const userIds = [...new Set([actor.userId, ...scope.teamMemberIds])]
      if (scope.isTenantWide) {
        return { ...scope, categories: [], userIds, shopIds: [], connectionIds: [] }
      }
      const [connRows, allScopes, shopRows] = await Promise.all([
        scope.tier === 'F1'
          ? asyncDb
              .prepare(
                `SELECT DISTINCT a.connection_id FROM channel_lead_allocations a
                 JOIN channel_connections c
                   ON c.tenant_id=a.tenant_id AND c.id=a.connection_id
                 WHERE a.tenant_id=? AND a.leader_id=? AND c.status='connected'`,
              )
              .all(actor.tenantId, actor.userId)
          : asyncDb
              .prepare(
                `SELECT DISTINCT a.connection_id FROM channel_sale_assignments a
                 JOIN channel_lead_allocations l
                   ON l.tenant_id=a.tenant_id AND l.connection_id=a.connection_id
                     AND l.leader_id=a.leader_id
                 JOIN user_assignments team
                   ON team.tenant_id=a.tenant_id AND team.user_id=a.sale_id
                     AND team.leader_id=a.leader_id
                 JOIN users leader
                   ON leader.tenant_id=a.tenant_id AND leader.id=a.leader_id
                     AND leader.active=1 AND leader.role='manager'
                 JOIN users sale
                   ON sale.tenant_id=a.tenant_id AND sale.id=a.sale_id AND sale.active=1
                 JOIN channel_connections c
                   ON c.tenant_id=a.tenant_id AND c.id=a.connection_id
                     AND c.status='connected'
                 WHERE a.tenant_id=? AND a.sale_id=?`,
              )
              .all(actor.tenantId, actor.userId),
        repo.listProductScopes(asyncDb, actor.tenantId),
        asyncDb
          .prepare(
            `SELECT DISTINCT shop_id FROM tiktokshop_user_assignments
             WHERE tenant_id=? AND user_id IN (${userIds.map(() => '?').join(',')})`,
          )
          .all(actor.tenantId, ...userIds),
      ])
      const connectionIds = [...new Set(connRows.map((row) => row.connection_id))].sort()
      const shopIds = [...new Set(shopRows.map((row) => row.shop_id))].sort()
      const categories = [
        ...new Set(
          allScopes.filter((item) => userIds.includes(item.userId)).map((item) => item.category),
        ),
      ]
      const [channelCats, shopCats] = await Promise.all([
        connectionIds.length > 0
          ? asyncDb
              .prepare(
                `SELECT DISTINCT category FROM channel_connection_categories
                 WHERE tenant_id=? AND connection_id IN (${connectionIds.map(() => '?').join(',')})`,
              )
              .all(actor.tenantId, ...connectionIds)
          : [],
        shopIds.length > 0
          ? asyncDb
              .prepare(
                `SELECT DISTINCT category FROM tiktokshop_account_categories
                 WHERE tenant_id=? AND shop_id IN (${shopIds.map(() => '?').join(',')})`,
              )
              .all(actor.tenantId, ...shopIds)
          : [],
      ])
      categories.push(
        ...channelCats.map((row) => row.category),
        ...shopCats.map((row) => row.category),
      )
      const uniqueCategories = [...new Set(categories)].sort((left, right) =>
        left.localeCompare(right),
      )
      return { ...scope, categories: uniqueCategories, userIds, shopIds, connectionIds }
    },

    async listTeamAssignments(actor) {
      await requirePerm(actor, 'team.read', 'Bạn không có quyền xem danh sách phân công nhóm.')
      const scope = await getUserDataScopeAsync(asyncDb, actor.tenantId, actor.userId, actor.role)
      const assignments = scope.isTenantWide
        ? await repo.listAssignments(asyncDb, actor.tenantId)
        : await repo.listAssignments(asyncDb, actor.tenantId, actor.userId)
      return { assignments }
    },

    async assignMemberToLeader(actor, input) {
      await requirePerm(
        actor,
        'team.manage',
        'Chỉ quản trị viên mới được phân công nhân viên vào nhóm.',
      )
      const { userId, leaderId } = parseTeamJobPayload(assignMemberSchema, input)
      if (userId === leaderId) {
        fail(422, 'INVALID_ASSIGNMENT', 'Không thể gán tài khoản làm trưởng nhóm của chính mình.')
      }
      return asyncDb.tenantWriter(actor.tenantId).transaction(async (tx) => {
        const [member, leader] = await Promise.all([
          repo.findTenantUser(tx, actor.tenantId, userId),
          repo.findTenantUser(tx, actor.tenantId, leaderId),
        ])
        if (!member || !leader) {
          fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên hoặc trưởng nhóm trong doanh nghiệp.')
        }
        if (hierarchyTierForRole(member.role) !== 'F2') {
          fail(422, 'INVALID_MEMBER_ROLE', 'Chỉ tài khoản cấp F2 mới có thể được gán vào nhóm.')
        }
        if (hierarchyTierForRole(leader.role) !== 'F1') {
          fail(422, 'INVALID_LEADER_ROLE', 'Trưởng nhóm phải có vai trò quản lý (F1 - manager).')
        }
        const stamp = now().toISOString()
        await repo.upsertAssignment(tx, {
          id: randomUUID(),
          tenantId: actor.tenantId,
          userId,
          leaderId,
          assignedBy: actor.userId,
          createdAt: stamp,
        })
        await audit(actor, 'team.assignment.upsert', userId, { leaderId }, tx)
        return { assigned: true, userId, leaderId }
      })
    },

    async unassignMember(actor, userId) {
      await requirePerm(actor, 'team.manage', 'Chỉ quản trị viên mới được gỡ phân công nhóm.')
      return asyncDb.tenantWriter(actor.tenantId).transaction(async (tx) => {
        const deleted = await repo.deleteAssignment(tx, actor.tenantId, userId)
        if (!deleted) fail(404, 'NOT_FOUND', 'Không tìm thấy phân công nhóm của nhân viên này.')
        await audit(actor, 'team.assignment.remove', userId, {}, tx)
        return { removed: true, userId }
      })
    },

    async listProductScopes(actor, targetUserId = null) {
      const scope = await getUserDataScopeAsync(asyncDb, actor.tenantId, actor.userId, actor.role)
      if (targetUserId) {
        if (!canAccessUserScope(scope, actor.userId, targetUserId)) {
          fail(403, 'FORBIDDEN', 'Bạn không có quyền xem phạm vi sản phẩm của tài khoản này.')
        }
        return { scopes: await repo.listProductScopes(asyncDb, actor.tenantId, targetUserId) }
      }
      if (!scope.isTenantWide) {
        return { scopes: await repo.listProductScopes(asyncDb, actor.tenantId, actor.userId) }
      }
      return { scopes: await repo.listProductScopes(asyncDb, actor.tenantId) }
    },

    async setUserProductScopes(actor, targetUserId, input) {
      await requirePerm(
        actor,
        'team.manage',
        'Chỉ quản trị viên mới được phân công danh mục sản phẩm.',
      )
      const { categories } = parseTeamJobPayload(setProductScopesSchema, input)
      const unique = []
      const seen = new Set()
      for (const category of categories) {
        const key = category.toLowerCase()
        if (!seen.has(key)) {
          seen.add(key)
          unique.push(category)
        }
      }
      return asyncDb.tenantWriter(actor.tenantId).transaction(async (tx) => {
        const target = await repo.findTenantUser(tx, actor.tenantId, targetUserId)
        if (!target) fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên trong doanh nghiệp.')
        if (hierarchyTierForRole(target.role) === 'F0') {
          fail(
            422,
            'INVALID_SCOPE_TARGET',
            'Tài khoản quản trị viên (F0) đã có toàn quyền phạm vi.',
          )
        }
        await repo.replaceProductScopes(tx, {
          tenantId: actor.tenantId,
          userId: targetUserId,
          categories: unique,
          assignedBy: actor.userId,
          createdAt: now().toISOString(),
          makeId: randomUUID,
        })
        await audit(actor, 'team.scopes.update', targetUserId, { categories: unique }, tx)
        return { userId: targetUserId, categories: unique }
      })
    },

    async listJobs(actor, { status = null, category = null } = {}) {
      await requirePerm(actor, 'jobs.read', 'Bạn không có quyền xem danh sách công việc.')
      if (status && !JOB_STATUSES.includes(status)) {
        fail(422, 'INVALID_INPUT', 'Bộ lọc trạng thái công việc không hợp lệ.')
      }
      const scope = await getUserDataScopeAsync(asyncDb, actor.tenantId, actor.userId, actor.role)
      const assigneeIds = scope.isTenantWide
        ? null
        : scope.tier === 'F1'
          ? [actor.userId, ...scope.teamMemberIds]
          : [actor.userId]
      return {
        jobs: await repo.listJobs(asyncDb, {
          tenantId: actor.tenantId,
          assigneeIds,
          status,
          category,
        }),
      }
    },

    async createJob(actor, input) {
      const [canAssignAny, canAssignTeam] = await Promise.all([
        hasPermissionAsync(asyncDb, actor.tenantId, actor.userId, actor.role, 'jobs.assign'),
        hasPermissionAsync(asyncDb, actor.tenantId, actor.userId, actor.role, 'jobs.assign_team'),
      ])
      if (!canAssignAny && !canAssignTeam) {
        fail(403, 'FORBIDDEN', 'Bạn không có quyền giao công việc.')
      }
      const payload = parseTeamJobPayload(createJobSchema, input)
      return asyncDb.tenantWriter(actor.tenantId).transaction(async (tx) => {
        const assignee = await repo.findTenantUser(tx, actor.tenantId, payload.assigneeId)
        if (!assignee || !assignee.active) {
          fail(404, 'NOT_FOUND', 'Không tìm thấy người nhận việc đang hoạt động.')
        }
        if (!canAssignAny) {
          const scope = await getUserDataScopeAsync(tx, actor.tenantId, actor.userId, actor.role)
          if (
            hierarchyTierForRole(assignee.role) !== 'F2' ||
            !scope.teamMemberIds.includes(assignee.id)
          ) {
            fail(403, 'FORBIDDEN', 'Trưởng nhóm chỉ được giao việc cho thành viên thuộc nhóm mình.')
          }
          if (
            payload.category &&
            scope.categories.length > 0 &&
            !canAccessCategoryScope(scope, payload.category)
          ) {
            fail(403, 'FORBIDDEN', 'Danh mục sản phẩm nằm ngoài phạm vi quản lý của nhóm.')
          }
        }
        const stamp = now().toISOString()
        const job = {
          id: randomUUID(),
          tenantId: actor.tenantId,
          title: payload.title,
          description: payload.description,
          category: payload.category,
          assigneeId: assignee.id,
          assignedBy: actor.userId,
          status: 'pending',
          reportNote: '',
          metadata: {
            ...payload.metadata,
            ...(payload.priority ? { priority: payload.priority } : {}),
          },
          createdAt: stamp,
          updatedAt: stamp,
        }
        await repo.insertJob(tx, job)
        await audit(
          actor,
          'jobs.create',
          job.id,
          { assigneeId: assignee.id, category: job.category },
          tx,
        )
        return { job }
      })
    },

    async updateJobStatus(actor, jobId, input) {
      await requirePerm(actor, 'jobs.execute', 'Bạn không có quyền cập nhật trạng thái công việc.')
      const { status, reportNote } = parseTeamJobPayload(updateJobStatusSchema, input)
      return asyncDb.tenantWriter(actor.tenantId).transaction(async (tx) => {
        const existing = await repo.findJob(tx, actor.tenantId, jobId)
        if (!existing) fail(404, 'NOT_FOUND', 'Không tìm thấy công việc.')
        const [scope, planLeaderId] = await Promise.all([
          getUserDataScopeAsync(tx, actor.tenantId, actor.userId, actor.role),
          repo.findLinkedPlanLeader(tx, actor.tenantId, jobId),
        ])
        if (!canAccessUserScope(scope, actor.userId, existing.assigneeId)) {
          fail(403, 'FORBIDDEN', 'Bạn không có quyền cập nhật công việc ngoài phạm vi được giao.')
        }
        if (
          planLeaderId &&
          (scope.isTenantWide || (scope.tier === 'F1' && planLeaderId !== actor.userId))
        ) {
          fail(403, 'FORBIDDEN', 'Chỉ Leader phụ trách mới được quản lý công việc trong kế hoạch.')
        }
        if (existing.status === 'completed' && status !== 'completed' && !scope.isTenantWide) {
          fail(409, 'JOB_ALREADY_COMPLETED', 'Công việc đã hoàn thành không thể đổi trạng thái.')
        }
        const updatedAt = now().toISOString()
        await repo.updateJobStatus(tx, {
          tenantId: actor.tenantId,
          jobId,
          status,
          reportNote,
          updatedAt,
        })
        await audit(actor, 'jobs.status.update', jobId, { from: existing.status, to: status }, tx)
        return { job: await repo.findJob(tx, actor.tenantId, jobId) }
      })
    },
  }
}
