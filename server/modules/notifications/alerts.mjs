import { audienceAsync } from './audience.mjs'
import {
  getCategoryScopeAsync,
  isConversationInScopeAsync,
} from '../../lib/business-data-scope-async.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { createAsyncWriter } from './repository.mjs'
import { inventorySignals } from './inventory-signals.mjs'
import { channelSignals } from './channel-signals.mjs'

const key = (type, id) => JSON.stringify([type, id])
const normal = new Set(['order_new', 'inbox_message', 'inventory_activity', 'team_task'])

// Reconcile only the current user's active conditions. Hidden and read alerts stay
// suppressed until the condition clears, then a new incident can be reported.
export async function refreshAlerts(db, actor) {
  const asyncDb = createAsyncDatabase(db)
  const { tenantId, userId } = actor
  const scope = await audienceAsync(asyncDb, actor)
  const all = (sql, ...params) => asyncDb.prepare(sql).all(tenantId, ...params)
  const pending = new Map(
    (
      await all(
        `SELECT id,entity_type,entity_id FROM user_notifications
 WHERE tenant_id=? AND user_id=? AND entity_type LIKE 'watch.%' AND resolved_at IS NULL`,
        userId,
      )
    ).map((row) => [key(row.entity_type, row.entity_id), row.id]),
  )
  const write = createAsyncWriter(asyncDb)
  async function emit(
    category,
    type,
    entityId,
    title,
    body,
    bodyEn,
    targetUrl,
    createdAt,
    thumbnailUrl,
  ) {
    const entityType = 'watch.' + type
    if (pending.delete(key(entityType, entityId))) return
    await write(
      {
        tenantId,
        userIds: [userId],
        category,
        priority: normal.has(category) ? 'normal' : 'important',
        title,
        body,
        bodyEn,
        targetUrl,
        entityType,
        entityId,
        thumbnailUrl,
      },
      Number.isFinite(Date.parse(createdAt)) ? new Date(createdAt).toISOString() : undefined,
    )
  }
  const context = { db: asyncDb, actor, scope, all, emit }
  const { admin, manager, team, permissions } = scope
  if (admin || manager) {
    await inventorySignals(context)
    await channelSignals(context)
  }
  if (admin || permissions.includes('orders.manage')) {
    const orders = await all(
      `SELECT * FROM (SELECT o.id,o.number,o.created_by,o.status,o.created_at,c.assignee_id,p.category,p.sub_category,
    EXISTS(SELECT 1 FROM shipments s WHERE s.tenant_id=o.tenant_id AND s.sales_order_id=o.id AND s.status IN ('exception','returned')) AS failed
    FROM (SELECT * FROM sales_orders WHERE tenant_id=?) o LEFT JOIN sales_order_contexts x ON x.tenant_id=o.tenant_id AND x.sales_order_id=o.id
    LEFT JOIN conversations c ON c.tenant_id=x.tenant_id AND c.id=x.conversation_id
    LEFT JOIN sales_order_lines l ON l.tenant_id=o.tenant_id AND l.sales_order_id=o.id AND ?=1
    LEFT JOIN inventory_skus p ON p.tenant_id=l.tenant_id AND p.id=l.sku_id
    ) orders WHERE ((status='draft' AND datetime(created_at)<=datetime('now','-24 hours'))
     OR status='returned' OR failed)`,
      Number(manager),
    )
    const seen = new Set()
    for (const row of orders) {
      if (
        seen.has(row.id) ||
        (!scope.product(row) && !team(row.created_by) && !team(row.assignee_id))
      )
        continue
      seen.add(row.id)
      const late = row.status === 'draft' && !row.failed
      await emit(
        'order_urgent',
        late ? 'pending' : 'delivery',
        row.id,
        row.number,
        late ? 'Đơn hàng chờ xác nhận quá 24 giờ.' : 'Đơn giao thất bại hoặc đã hoàn về.',
        late
          ? 'Order awaiting confirmation for over 24 hours.'
          : 'Delivery failed or order returned.',
        '/orders',
      )
    }
  }
  if (permissions.includes('inbox.read')) {
    let inboxScope
    for (const row of await all(
      `SELECT c.id,c.subject,c.channel,c.assignee_id,c.connection_id,c.shop_id,c.tags_json,
       m.id AS message_id,m.sent_at,m.author_name FROM conversations c
   JOIN messages m ON m.tenant_id=c.tenant_id AND m.id=(
    SELECT i.id FROM messages i WHERE i.tenant_id=c.tenant_id AND i.conversation_id=c.id AND i.type='incoming'
    ORDER BY i.sent_at DESC,i.rowid DESC LIMIT 1
   )
   WHERE c.tenant_id=? AND (c.assignee_id=? OR (?=1 AND c.assignee_id IS NULL))
   AND c.unread>0 AND c.status IN ('open','pending')`,
      userId,
      Number(admin),
    )) {
      if (!admin) {
        inboxScope ??= await getCategoryScopeAsync(asyncDb, actor)
        if (!(await isConversationInScopeAsync(asyncDb, inboxScope, row, tenantId))) continue
      }
      await emit(
        'inbox_message',
        row.channel,
        row.message_id,
        row.author_name || row.subject,
        row.assignee_id
          ? 'Có tin nhắn mới trong hội thoại được giao.'
          : 'Tin nhắn mới chưa có người phụ trách.',
        row.assignee_id
          ? 'New customer message in your assigned conversation.'
          : 'New message in an unassigned conversation.',
        '/inbox?conversation=' + encodeURIComponent(row.id),
        row.sent_at,
      )
    }
  }
  if (permissions.includes('jobs.read')) {
    for (const row of await all(
      `SELECT id,title,created_at FROM work_jobs WHERE tenant_id=? AND assignee_id=? AND status IN ('pending','in_progress')`,
      userId,
    )) {
      await emit(
        'team_task',
        'job',
        row.id,
        row.title,
        'Bạn được giao công việc mới.',
        'A new task was assigned to you.',
        '/team-jobs',
        row.created_at,
      )
    }
  }
  const resolve = asyncDb.prepare(
    'UPDATE user_notifications SET is_hidden=1,resolved_at=? WHERE tenant_id=? AND user_id=? AND id=?',
  )
  for (const id of pending.values())
    await resolve.run(new Date().toISOString(), tenantId, userId, id)
}
