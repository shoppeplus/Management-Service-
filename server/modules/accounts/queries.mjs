import { createHash, randomUUID } from 'node:crypto'

export function createAccountsQueries({
  db,
  repository,
  now,
  fail,
  permissionsForUser,
  allPermissions,
  defaults,
}) {
  const identity = (actor) => {
    const row = repository.findIdentity(actor.userId, actor.tenantId)
    if (!row) fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    const permissions = permissionsForUser(db, row.tenant_id, row.id, row.role)
    if (['owner', 'admin'].includes(row.role)) permissions.push('account.users.manage')
    return {
      actor: { userId: row.id, tenantId: row.tenant_id, role: row.role },
      user: { id: row.id, name: row.name, email: row.email ?? null, role: row.role },
      tenant: { id: row.tenant_id, name: row.company_name },
      permissions: [...new Set(permissions)],
    }
  }
  const requireManager = (actor) => {
    const value = identity(actor)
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
    loginEvents(actor) {
      const current = requireManager(actor)
      return {
        events: repository.listLoginEvents(current.tenant.id).map((row) => ({
          ...row,
          succeeded: Boolean(row.succeeded),
        })),
      }
    },
    permissionCatalog(actor) {
      requireManager(actor)
      return { permissions: allPermissions, defaults }
    },
    listUsers(actor) {
      const current = requireManager(actor)
      const currentTime = now()
      const onlineSince = new Date(currentTime.getTime() - 5 * 60 * 1000).toISOString()
      return {
        users: repository
          .listUsers({
            tenantId: current.tenant.id,
            onlineSince,
            currentTime: currentTime.toISOString(),
          })
          .map((row) => ({
            ...row,
            active: Boolean(row.active),
            isOnline: Boolean(row.isOnline),
            lastActivityAt: row.lastActivityAt ?? null,
            email: row.email ?? null,
            permissions: permissionsForUser(db, current.tenant.id, row.id, row.role),
          })),
      }
    },
    userActivity(actor, userId) {
      const current = requireManager(actor)
      if (!repository.findUser(userId, current.tenant.id))
        fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên trong doanh nghiệp.')
      const events = repository
        .listUserActivity({ tenantId: current.tenant.id, userId })
        .map((row) => {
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
