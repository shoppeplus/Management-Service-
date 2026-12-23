import { createHash, randomUUID } from 'node:crypto'
import { isAdminRole } from '../../access-control.mjs'

export function createAccountsQueries({
  db,
  repository,
  createRepository,
  now,
  fail,
  permissionsForUser,
  allPermissions,
  defaults,
}) {
  const identity = async (actor, executor = db) => {
    const repo = executor === db ? repository : createRepository(executor)
    const row = await repo.findIdentity(actor.userId, actor.tenantId)
    if (!row) fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    const permissions = await permissionsForUser(executor, row.tenant_id, row.id, row.role)
    if (isAdminRole(row.role)) permissions.push('account.users.manage')
    return {
      actor: { userId: row.id, tenantId: row.tenant_id, role: row.role },
      user: { id: row.id, name: row.name, email: row.email ?? null, role: row.role },
      tenant: { id: row.tenant_id, name: row.company_name },
      permissions: [...new Set(permissions)],
    }
  }
  const requireManager = async (actor, executor = db) => {
    const value = await identity(actor, executor)
    if (!value.permissions.includes('account.users.manage'))
      fail(403, 'FORBIDDEN', 'Bạn không có quyền quản lý tài khoản nhân viên.')
    return value
  }

  return {
    identity,
    requireManager,
    recordLogin(email, user, succeeded, context = {}) {
      return repository.insertLoginEvent({
        id: randomUUID(),
        tenantId: user?.tenant_id ?? null,
        userId: user?.id ?? null,
        emailHash: createHash('sha256').update(email).digest('hex'),
        succeeded: Number(succeeded),
        remoteAddress:
          typeof context.remoteAddress === 'string' ? context.remoteAddress.slice(0, 100) : '',
        userAgent: typeof context.userAgent === 'string' ? context.userAgent.slice(0, 300) : '',
        createdAt: now().toISOString(),
      })
    },
    async loginEvents(actor) {
      const current = await requireManager(actor)
      return {
        events: (await repository.listLoginEvents(current.tenant.id)).map((row) => ({
          ...row,
          succeeded: Boolean(row.succeeded),
        })),
      }
    },
    async permissionCatalog(actor) {
      await requireManager(actor)
      return { permissions: allPermissions, defaults }
    },
    async listUsers(actor) {
      const current = await requireManager(actor)
      const currentTime = now()
      const onlineSince = new Date(currentTime.getTime() - 5 * 60 * 1000).toISOString()
      const rows = await repository.listUsers({
        tenantId: current.tenant.id,
        onlineSince,
        currentTime: currentTime.toISOString(),
      })
      const users = []
      for (const row of rows) {
        users.push({
          ...row,
          active: Boolean(row.active),
          isOnline: Boolean(row.isOnline),
          lastActivityAt: row.lastActivityAt ?? null,
          email: row.email ?? null,
          permissions: await permissionsForUser(db, current.tenant.id, row.id, row.role),
        })
      }
      return { users }
    },
    async userActivity(actor, userId) {
      const current = await requireManager(actor)
      if (!(await repository.findUser(userId, current.tenant.id)))
        fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên trong doanh nghiệp.')
      const events = (
        await repository.listUserActivity({ tenantId: current.tenant.id, userId })
      ).map((row) => {
        const details = row.detailsJson ? JSON.parse(row.detailsJson) : null
        return {
          id: row.id,
          kind: row.kind,
          action: row.action,
          entityId: row.entityId,
          description:
            details && typeof details.description === 'string' ? details.description : null,
          succeeded: row.succeeded === null ? null : Boolean(row.succeeded),
          createdAt: row.createdAt,
          actorName: row.actorName ?? null,
          performedByTarget: Boolean(row.performedByTarget),
        }
      })
      return { events }
    },
  }
}
