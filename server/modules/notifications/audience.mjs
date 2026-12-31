import { getUserDataScopeAsync, permissionsForUserAsync } from '../../access-control.mjs'
import { tenantProductCategoriesAsync, matchesProductScope } from '../../lib/category-scope.mjs'

export async function audienceAsync(asyncDb, { tenantId, userId, role }) {
  const scope = await getUserDataScopeAsync(asyncDb, tenantId, userId, role)
  const admin = scope.isTenantWide
  const manager = scope.tier === 'F1'
  const allowed = await tenantProductCategoriesAsync(
    asyncDb,
    tenantId,
    manager ? scope.categories : [],
  )
  const permissions = await permissionsForUserAsync(asyncDb, tenantId, userId, role)
  const team = (id) => id === userId || (manager && scope.teamMemberIds.includes(id))
  const product = (row) => admin || (manager && matchesProductScope(row, allowed))
  return { admin, manager, team, product, permissions }
}

export async function recipientsAsync(asyncDb, tenantId, match, directUserId = null) {
  const users = await asyncDb
    .prepare(
      `SELECT id AS userId,role FROM users WHERE tenant_id=? AND active=1 AND status='active'
       AND (role IN ('owner','admin','manager','approver','receiver') OR id=? OR EXISTS(
       SELECT 1 FROM user_permission_overrides o WHERE o.tenant_id=users.tenant_id AND o.user_id=users.id
       AND o.permission IN ('document.approve','purchaseOrder.create','purchaseRequest.manage') AND o.granted=1))`,
    )
    .all(tenantId, directUserId)
  const matched = []
  for (const user of users) {
    if (match(await audienceAsync(asyncDb, { tenantId, ...user }), user)) matched.push(user.userId)
  }
  return matched
}
