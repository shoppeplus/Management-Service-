import { randomUUID } from 'node:crypto'
import { DomainError, transaction } from '../../database.mjs'
import {
  canAccessCategoryScope,
  canAccessUserScope,
  getUserDataScope,
  hasPermission,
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
  const requirePerm = (actor, permission, message) => {
    if (!hasPermission(db, actor.tenantId, actor.userId, actor.role, permission)) {
      fail(403, 'FORBIDDEN', message)
    }
  }

  const audit = (actor, action, entityId, details) => {
    repo.insertAudit(db, {
      id: randomUUID(),
      tenantId: actor.tenantId,
      actorId: actor.userId,
      action,
      entityId,
      details,
      createdAt: now().toISOString(),
    })
  }

  return {
    getMyScope(actor) {
      const scope = getUserDataScope(db, actor.tenantId, actor.userId, actor.role)
      const userIds = [...new Set([actor.userId, ...scope.teamMemberIds])]
      const categories = scope.isTenantWide
        ? []
        : [
            ...new Set(
              repo
                .listProductScopes(db, actor.tenantId)
                .filter((item) => userIds.includes(item.userId))
                .map((item) => item.category),
            ),
          ]
      const shopIds = scope.isTenantWide
        ? []
        : [
            ...new Set(
              db
                .prepare(
                  `SELECT DISTINCT shop_id FROM tiktokshop_user_assignments
                  WHERE tenant_id=? AND user_id IN (${userIds.map(() => '?').join(',')})`,
                )
                .all(actor.tenantId, ...userIds)
                .map((row) => row.shop_id),
            ),
          ].sort()
      if (shopIds.length > 0) {
        categories.push(
          ...db
            .prepare(
              `SELECT DISTINCT category FROM tiktokshop_account_categories
              WHERE tenant_id=? AND shop_id IN (${shopIds.map(() => '?').join(',')})`,
            )
            .all(actor.tenantId, ...shopIds)
            .map((row) => row.category),
        )
      }
      const uniqueCategories = [...new Set(categories)].sort((left, right) =>
        left.localeCompare(right),
      )
      return { ...scope, categories: uniqueCategories, userIds, shopIds }
    },

    listTeamAssignments(actor) {
      requirePerm(actor, 'team.read', 'Bạn không có quyền xem danh sách phân công nhóm.')
      const scope = getUserDataScope(db, actor.tenantId, actor.userId, actor.role)
      const assignments = scope.isTenantWide
        ? repo.listAssignments(db, actor.tenantId)
        : repo.listAssignments(db, actor.tenantId, actor.userId)
      return { assignments }
    },

    assignMemberToLeader(actor, input) {
      requirePerm(actor, 'team.manage', 'Chỉ quản trị viên mới được phân công nhân viên vào nhóm.')
      const { userId, leaderId } = parseTeamJobPayload(assignMemberSchema, input)
      if (userId === leaderId) {
        fail(422, 'INVALID_ASSIGNMENT', 'Không thể gán tài khoản làm trưởng nhóm của chính mình.')
      }
      return transaction(db, () => {
        const member = repo.findTenantUser(db, actor.tenantId, userId)
        const leader = repo.findTenantUser(db, actor.tenantId, leaderId)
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
        repo.upsertAssignment(db, {
          id: randomUUID(),
          tenantId: actor.tenantId,
          userId,
          leaderId,
          assignedBy: actor.userId,
          createdAt: stamp,
        })
        audit(actor, 'team.assignment.upsert', userId, { leaderId })
        return { assigned: true, userId, leaderId }
      })
    },

    unassignMember(actor, userId) {
      requirePerm(actor, 'team.manage', 'Chỉ quản trị viên mới được gỡ phân công nhóm.')
      return transaction(db, () => {
        const deleted = repo.deleteAssignment(db, actor.tenantId, userId)
        if (!deleted) fail(404, 'NOT_FOUND', 'Không tìm thấy phân công nhóm của nhân viên này.')
        audit(actor, 'team.assignment.remove', userId, {})
        return { removed: true, userId }
      })
    },

    listProductScopes(actor, targetUserId = null) {
      const scope = getUserDataScope(db, actor.tenantId, actor.userId, actor.role)
      if (targetUserId) {
        if (!canAccessUserScope(scope, actor.userId, targetUserId)) {
          fail(403, 'FORBIDDEN', 'Bạn không có quyền xem phạm vi sản phẩm của tài khoản này.')
        }
        return { scopes: repo.listProductScopes(db, actor.tenantId, targetUserId) }
      }
      if (!scope.isTenantWide) {
        return { scopes: repo.listProductScopes(db, actor.tenantId, actor.userId) }
      }
      return { scopes: repo.listProductScopes(db, actor.tenantId) }
    },

    setUserProductScopes(actor, targetUserId, input) {
      requirePerm(actor, 'team.manage', 'Chỉ quản trị viên mới được phân công danh mục sản phẩm.')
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
      return transaction(db, () => {
        const target = repo.findTenantUser(db, actor.tenantId, targetUserId)
        if (!target) fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên trong doanh nghiệp.')
        if (hierarchyTierForRole(target.role) === 'F0') {
          fail(
            422,
            'INVALID_SCOPE_TARGET',
            'Tài khoản quản trị viên (F0) đã có toàn quyền phạm vi.',
          )
        }
        repo.replaceProductScopes(db, {
          tenantId: actor.tenantId,
          userId: targetUserId,
          categories: unique,
          assignedBy: actor.userId,
          createdAt: now().toISOString(),
          makeId: randomUUID,
        })
        audit(actor, 'team.scopes.update', targetUserId, { categories: unique })
        return { userId: targetUserId, categories: unique }
      })
    },

    listJobs(actor, { status = null, category = null } = {}) {
      requirePerm(actor, 'jobs.read', 'Bạn không có quyền xem danh sách công việc.')
      if (status && !JOB_STATUSES.includes(status)) {
        fail(422, 'INVALID_INPUT', 'Bộ lọc trạng thái công việc không hợp lệ.')
      }
      const scope = getUserDataScope(db, actor.tenantId, actor.userId, actor.role)
      const assigneeIds = scope.isTenantWide
        ? null
        : scope.tier === 'F1'
          ? [actor.userId, ...scope.teamMemberIds]
          : [actor.userId]
      return {
        jobs: repo.listJobs(db, { tenantId: actor.tenantId, assigneeIds, status, category }),
      }
    },

    createJob(actor, input) {
      const canAssignAny = hasPermission(
        db,
        actor.tenantId,
        actor.userId,
        actor.role,
        'jobs.assign',
      )
      const canAssignTeam = hasPermission(
        db,
        actor.tenantId,
        actor.userId,
        actor.role,
        'jobs.assign_team',
      )
      if (!canAssignAny && !canAssignTeam) {
        fail(403, 'FORBIDDEN', 'Bạn không có quyền giao công việc.')
      }
      const payload = parseTeamJobPayload(createJobSchema, input)
      return transaction(db, () => {
        const assignee = repo.findTenantUser(db, actor.tenantId, payload.assigneeId)
        if (!assignee || !assignee.active) {
          fail(404, 'NOT_FOUND', 'Không tìm thấy người nhận việc đang hoạt động.')
        }
        if (!canAssignAny) {
          const scope = getUserDataScope(db, actor.tenantId, actor.userId, actor.role)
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
        repo.insertJob(db, job)
        audit(actor, 'jobs.create', job.id, {
          assigneeId: assignee.id,
          category: job.category,
        })
        return { job }
      })
    },

    updateJobStatus(actor, jobId, input) {
      requirePerm(actor, 'jobs.execute', 'Bạn không có quyền cập nhật trạng thái công việc.')
      const { status, reportNote } = parseTeamJobPayload(updateJobStatusSchema, input)
      return transaction(db, () => {
        const existing = repo.findJob(db, actor.tenantId, jobId)
        if (!existing) fail(404, 'NOT_FOUND', 'Không tìm thấy công việc.')
        const scope = getUserDataScope(db, actor.tenantId, actor.userId, actor.role)
        if (!canAccessUserScope(scope, actor.userId, existing.assigneeId)) {
          fail(403, 'FORBIDDEN', 'Bạn không có quyền cập nhật công việc ngoài phạm vi được giao.')
        }
        const planLeaderId = repo.findLinkedPlanLeader(db, actor.tenantId, jobId)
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
        repo.updateJobStatus(db, {
          tenantId: actor.tenantId,
          jobId,
          status,
          reportNote,
          updatedAt,
        })
        audit(actor, 'jobs.status.update', jobId, {
          from: existing.status,
          to: status,
        })
        return { job: repo.findJob(db, actor.tenantId, jobId) }
      })
    },
  }
}
