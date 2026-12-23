import { canReviewImport } from '../../access-control.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { recipientsAsync } from './audience.mjs'
import { notifyUsersAsync } from './repository.mjs'

const importPayload = (tenantId, userIds, batch, pending, approved) => ({
  tenantId,
  userIds,
  category: 'import_approval',
  priority: 'important',
  title: batch.fileName,
  body: pending
    ? 'Lô nhập Excel đang chờ duyệt.'
    : approved
      ? 'Lô nhập Excel đã được duyệt.'
      : 'Lô nhập Excel bị từ chối. Xem lý do trong kho.',
  bodyEn: pending
    ? 'Excel import awaiting review.'
    : approved
      ? 'Excel import approved.'
      : 'Excel import rejected. See the reason in Inventory.',
  entityType: 'import.' + batch.status,
  entityId: batch.id,
  targetUrl: '/inventory/stock',
})

const matchImportRecipient =
  (batch) =>
  ({ admin, manager, team, product, permissions }) => {
    if (!canReviewImport(permissions)) return false
    if (admin) return true
    if (!manager) return true
    return team(batch.createdBy) || batch.rows.some((row) => product(row.payload))
  }

export async function notifyImportAsync(db, tenantId, batch) {
  const asyncDb = createAsyncDatabase(db)
  const pending = batch.status === 'pending_review'
  const approved = batch.status === 'approved'
  const userIds = pending
    ? await recipientsAsync(asyncDb, tenantId, matchImportRecipient(batch))
    : [batch.createdBy]
  if (!pending)
    await asyncDb
      .prepare(
        "UPDATE user_notifications SET is_hidden=1 WHERE tenant_id=? AND category='import_approval' AND entity_type='import.pending_review' AND entity_id=?",
      )
      .run(tenantId, batch.id)
  await notifyUsersAsync(asyncDb, importPayload(tenantId, userIds, batch, pending, approved))
  return batch
}

const orderPayload = (tenantId, userIds, id, number) => ({
  tenantId,
  userIds,
  category: 'order_new',
  priority: 'normal',
  title: number,
  body: 'Đơn hàng mới được tạo.',
  bodyEn: 'New order created.',
  entityType: 'order',
  entityId: id,
  targetUrl: '/orders',
})

const matchOrderRecipient =
  (actor, lines) =>
  ({ admin, team, product, permissions }) =>
    admin ||
    (permissions.includes('orders.manage') &&
      (team(actor.userId) || lines.some((line) => product(line.product))))

export async function notifyOrderAsync(db, actor, id, number, lines) {
  const asyncDb = createAsyncDatabase(db)
  const { tenantId } = actor
  const userIds = await recipientsAsync(
    asyncDb,
    tenantId,
    matchOrderRecipient(actor, lines),
    actor.userId,
  )
  await notifyUsersAsync(asyncDb, orderPayload(tenantId, userIds, id, number))
}

export async function trackSync(db, actor, provider, shopId, work) {
  let result
  try {
    result = await work()
  } catch (error) {
    if (!error.status || error.status >= 500 || error.status === 401)
      await notifySyncAsync(db, actor.tenantId, provider, shopId, true)
    throw error
  }
  await notifySyncAsync(db, actor.tenantId, provider, shopId, false, result?.skippedCount)
  return result
}

async function notifySyncAsync(db, tenantId, provider, shopId, failed, skipped = 0) {
  if (!db) return
  const asyncDb = createAsyncDatabase(db)
  const userIds = (
    await asyncDb
      .prepare(
        "SELECT id FROM users WHERE tenant_id=? AND role IN ('owner','admin') AND active=1 AND status='active'",
      )
      .all(tenantId)
  ).map((row) => row.id)
  const minute = new Date().toISOString().slice(0, failed ? 13 : 16)
  await notifyUsersAsync(asyncDb, {
    tenantId,
    userIds,
    category: failed || skipped ? 'channel_sync_error' : 'inventory_activity',
    priority: failed || skipped ? 'important' : 'normal',
    title: provider + ' · ' + shopId,
    body: failed
      ? 'Đồng bộ thất bại. Kiểm tra kết nối.'
      : skipped
        ? `Có ${skipped} đơn bị bỏ qua khi đồng bộ. Vui lòng kiểm tra lại.`
        : 'Đã hoàn tất đồng bộ.',
    bodyEn: failed
      ? 'Sync failed. Check your shop connection.'
      : skipped
        ? `${skipped} orders skipped during sync. Please review.`
        : 'Shop sync completed.',
    entityType: provider + '.sync',
    entityId: shopId + ':' + minute,
    targetUrl: provider === 'Facebook' ? '/inbox' : '/inventory/channels',
  })
}
