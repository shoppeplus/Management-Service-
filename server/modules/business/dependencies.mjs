import { randomUUID } from 'node:crypto'
import { permissionsForUser } from '../../access-control.mjs'
import { createBusinessDataScope } from '../../lib/business-data-scope.mjs'
import { fail, json } from './helpers.mjs'

export function createDependencies({ inventory, db, now }) {
  if (!inventory) throw new TypeError('createBusiness requires the inventory service')
  const get = (sql, ...values) => db.prepare(sql).get(...values)
  const all = (sql, ...values) => db.prepare(sql).all(...values)
  const run = (sql, ...values) => db.prepare(sql).run(...values)
  const dataScope = createBusinessDataScope(db)
  const {
    canAssignToUser,
    customerIsInScope,
    getCategoryScope,
    inferConversationCategory,
    isConversationInScope: conversationIsInScope,
    isProductInScope,
    ticketIsInScope,
    visibleOrderIds,
  } = dataScope
  const hasAiInboxClaims = true
  const stamp = () => now().toISOString()
  const newId = () => randomUUID()
  const insertInboxMessage = ({
    id,
    tenantId,
    conversationId,
    externalId = null,
    type,
    messageText,
    sentAt,
    delivery = 'sent',
    deliveryStatus = 'sent',
    authorName = null,
    createdAt = sentAt,
    origin = 'human',
  }) => {
    return run(
      `INSERT INTO messages(
        id,tenant_id,conversation_id,external_id,type,text,sent_at,delivery,delivery_status,
        author_name,created_at,origin
      ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(tenant_id,conversation_id,external_id) DO NOTHING`,
      id,
      tenantId,
      conversationId,
      externalId,
      type,
      messageText,
      sentAt,
      delivery,
      deliveryStatus,
      authorName,
      createdAt,
      origin,
    )
  }
  const requirePermission = (actor, permission) => {
    const user = get(
      'SELECT id,role FROM users WHERE tenant_id=? AND id=? AND active=1',
      actor.tenantId,
      actor.userId,
    )
    if (!user || actor.role !== user.role)
      fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    if (!permissionsForUser(db, actor.tenantId, actor.userId, user.role).includes(permission))
      fail(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.')
  }
  const requireAnyPermission = (actor, permissions) => {
    const user = get(
      'SELECT id,role FROM users WHERE tenant_id=? AND id=? AND active=1',
      actor.tenantId,
      actor.userId,
    )
    if (!user || actor.role !== user.role)
      fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    const granted = permissionsForUser(db, actor.tenantId, actor.userId, user.role)
    if (!permissions.some((permission) => granted.includes(permission)))
      fail(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.')
  }
  const audit = (actor, action, entityId, details) =>
    run(
      'INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at) VALUES(?,?,?,?,?,?,?)',
      newId(),
      actor.tenantId,
      actor.userId,
      action,
      entityId,
      json(details, 'Thông tin audit', 50000),
      stamp(),
    )
  return {
    get,
    stamp,
    all,
    getCategoryScope,
    isProductInScope,
    conversationIsInScope,
    requirePermission,
    visibleOrderIds,
    ticketIsInScope,
    newId,
    run,
    audit,
    hasAiInboxClaims,
    insertInboxMessage,
    customerIsInScope,
    canAssignToUser,
    requireAnyPermission,
    inferConversationCategory,
  }
}
