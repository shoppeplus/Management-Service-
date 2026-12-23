import { randomUUID } from 'node:crypto'
import { permissionsForUserAsync } from '../../access-control.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { createBusinessDataScopeAsync } from '../../lib/business-data-scope-async.mjs'
import { fail, json } from './helpers.mjs'

export function createDependencies({ inventory, db, now }) {
  if (!inventory) throw new TypeError('createBusiness requires the inventory service')
  const asyncDb = createAsyncDatabase(db)
  const hasAiInboxClaims = true
  const stamp = () => now().toISOString()
  const newId = () => randomUUID()
  const opsFor = (executor) => {
    const get = (sql, ...values) => executor.prepare(sql).get(...values)
    const all = (sql, ...values) => executor.prepare(sql).all(...values)
    const run = (sql, ...values) => executor.prepare(sql).run(...values)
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
    }) =>
      run(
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
    return { db: executor, get, all, run, insertInboxMessage, audit }
  }
  const { get, all, run, insertInboxMessage, audit } = opsFor(asyncDb)
  const runTransaction = (work, tenantId = null) =>
    (tenantId ? asyncDb.tenantWriter(tenantId) : asyncDb).transaction((tx) => work(opsFor(tx)))
  const dataScope = createBusinessDataScopeAsync(asyncDb)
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

  const requirePermission = async (actor, permission) => {
    const user = await get(
      'SELECT id,role FROM users WHERE tenant_id=? AND id=? AND active=1',
      actor.tenantId,
      actor.userId,
    )
    if (!user || actor.role !== user.role)
      fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    const granted = await permissionsForUserAsync(asyncDb, actor.tenantId, actor.userId, user.role)
    if (!granted.includes(permission))
      fail(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.')
  }
  const requireAnyPermission = async (actor, permissions) => {
    const user = await get(
      'SELECT id,role FROM users WHERE tenant_id=? AND id=? AND active=1',
      actor.tenantId,
      actor.userId,
    )
    if (!user || actor.role !== user.role)
      fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    const granted = await permissionsForUserAsync(asyncDb, actor.tenantId, actor.userId, user.role)
    if (!permissions.some((permission) => granted.includes(permission)))
      fail(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.')
  }

  return {
    asyncDb,
    runTransaction,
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
