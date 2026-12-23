import {
  hasAdminCapabilityAsync,
  hierarchyTierForRole,
  permissionsForUserAsync,
} from '../../access-control.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { normalizeCategory } from './integration-helpers.mjs'

export function createIntegrationAccess(db, fail, getTikTokShopAccount) {
  const asyncDb = createAsyncDatabase(db)
  const listTikTokShopCategories = asyncDb.prepare(
    'SELECT category FROM tiktokshop_account_categories WHERE tenant_id=? AND shop_id=? ORDER BY LOWER(category)',
  )
  const requireAdmin = async (actor) => {
    if (!(await hasAdminCapabilityAsync(asyncDb, actor, 'integrations.manage')))
      fail(403, 'FORBIDDEN', 'Chỉ owner/admin có thể quản lý tích hợp.')
  }
  const requireInboxMessagePermission = async (actor) => {
    const user =
      actor?.tenantId && actor?.userId
        ? await asyncDb
            .prepare('SELECT id,role FROM users WHERE tenant_id=? AND id=? AND active=1')
            .get(actor.tenantId, actor.userId)
        : null
    if (!user || actor.role !== user.role)
      fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    const permissions = await permissionsForUserAsync(
      asyncDb,
      actor.tenantId,
      actor.userId,
      user.role,
    )
    if (!permissions.includes('inbox.message'))
      fail(403, 'FORBIDDEN', 'Bạn không có quyền gửi tin nhắn trong Inbox.')
  }
  const requireShopAssignmentAccess = (actor) => {
    if (!actor?.tenantId || !actor?.userId || !['owner', 'admin', 'manager'].includes(actor.role))
      fail(403, 'FORBIDDEN', 'Bạn không có quyền phân công TikTok Shop.')
  }
  const shopCategories = async (tenantId, shopId) =>
    (await listTikTokShopCategories.all(tenantId, shopId)).map((row) => row.category)
  const leaderCanAccessShop = async (actor, shopId) => {
    const directlyAssigned = await asyncDb
      .prepare(
        'SELECT 1 FROM tiktokshop_user_assignments WHERE tenant_id=? AND shop_id=? AND user_id=?',
      )
      .get(actor.tenantId, shopId, actor.userId)
    if (directlyAssigned) return true
    const shopTags = new Set((await shopCategories(actor.tenantId, shopId)).map(normalizeCategory))
    if (shopTags.size === 0) return false
    const userScopes = await asyncDb
      .prepare('SELECT category FROM user_product_scopes WHERE tenant_id=? AND user_id=?')
      .all(actor.tenantId, actor.userId)
    return userScopes.some((row) => shopTags.has(normalizeCategory(row.category)))
  }
  const requireShopExists = async (tenantId, shopId) => {
    if (!(await getTikTokShopAccount.get(tenantId, shopId)))
      fail(404, 'TIKTOK_SHOP_NOT_FOUND', 'Không tìm thấy TikTok Shop đã kết nối.')
  }
  const requireAssignableUser = async (actor, userId) => {
    const target = await asyncDb
      .prepare('SELECT id,role,active FROM users WHERE tenant_id=? AND id=?')
      .get(actor.tenantId, userId)
    if (!target || target.active !== 1)
      fail(404, 'NOT_FOUND', 'Không tìm thấy nhân viên đang hoạt động.')
    const targetTier = hierarchyTierForRole(target.role)
    if (!['F1', 'F2'].includes(targetTier))
      fail(422, 'INVALID_ASSIGNMENT_TARGET', 'Chỉ có thể gán Shop cho Leader hoặc Member.')
    if (actor.role === 'manager') {
      if (targetTier !== 'F2')
        fail(403, 'FORBIDDEN', 'Leader chỉ được gán Shop cho Member thuộc nhóm mình.')
      const membership = await asyncDb
        .prepare('SELECT 1 FROM user_assignments WHERE tenant_id=? AND user_id=? AND leader_id=?')
        .get(actor.tenantId, userId, actor.userId)
      if (!membership)
        fail(403, 'FORBIDDEN', 'Leader chỉ được gán Shop cho Member thuộc nhóm mình.')
    }
  }

  return {
    requireAdmin,
    requireInboxMessagePermission,
    requireShopAssignmentAccess,
    shopCategories,
    leaderCanAccessShop,
    requireShopExists,
    requireAssignableUser,
  }
}
