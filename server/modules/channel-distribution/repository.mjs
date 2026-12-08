export {
  getDistributionCursor,
  listCurrentOpenCounts,
  pickNextAssigneeForConnection,
  previewDistribution,
  setDistributionCursor,
} from '../../lib/channel-distribution.mjs'

export const DISTRIBUTABLE_CHANNELS = ['messenger', 'telegram', 'tiktok', 'shopee', 'lazada']

export function findActiveUser(db, tenantId, userId) {
  return db
    .prepare('SELECT id,name,role FROM users WHERE tenant_id=? AND id=? AND active=1')
    .get(tenantId, userId)
}

export function findConnectedChannel(db, tenantId, connectionId) {
  return db
    .prepare(
      `SELECT id,channel,account_name AS accountName,status
       FROM channel_connections
       WHERE tenant_id=? AND id=? AND status='connected'
         AND channel IN (${DISTRIBUTABLE_CHANNELS.map(() => '?').join(',')})`,
    )
    .get(tenantId, connectionId, ...DISTRIBUTABLE_CHANNELS)
}

export function listConnectedChannels(db, tenantId) {
  return db
    .prepare(
      `SELECT id,channel,account_name AS accountName
       FROM channel_connections
       WHERE tenant_id=? AND status='connected'
         AND channel IN (${DISTRIBUTABLE_CHANNELS.map(() => '?').join(',')})
       ORDER BY channel,LOWER(account_name),id`,
    )
    .all(tenantId, ...DISTRIBUTABLE_CHANNELS)
}

export function listCategoryOptions(db, tenantId) {
  return db
    .prepare(
      `SELECT DISTINCT category FROM inventory_skus
       WHERE tenant_id=? AND active=1 AND trim(category)<>''
       ORDER BY LOWER(category)`,
    )
    .all(tenantId)
    .map((row) => row.category)
}

export function listActiveLeads(db, tenantId) {
  return db
    .prepare(
      `SELECT id,name FROM users
       WHERE tenant_id=? AND active=1 AND role='manager'
       ORDER BY LOWER(name),id`,
    )
    .all(tenantId)
}

export function listTeamSales(db, tenantId, leaderId) {
  return db
    .prepare(
      `SELECT u.id,u.name FROM user_assignments a
       JOIN users u ON u.tenant_id=a.tenant_id AND u.id=a.user_id
       WHERE a.tenant_id=? AND a.leader_id=? AND u.active=1
         AND u.role NOT IN ('owner','admin','manager')
       ORDER BY LOWER(u.name),u.id`,
    )
    .all(tenantId, leaderId)
}

export function listConnectionCategories(db, tenantId, connectionId) {
  return db
    .prepare(
      `SELECT category FROM channel_connection_categories
       WHERE tenant_id=? AND connection_id=? ORDER BY LOWER(category)`,
    )
    .all(tenantId, connectionId)
    .map((row) => row.category)
}

export function listConnectionLeads(db, tenantId, connectionId) {
  return db
    .prepare(
      `SELECT leader_id AS id FROM channel_lead_allocations
       WHERE tenant_id=? AND connection_id=? ORDER BY leader_id`,
    )
    .all(tenantId, connectionId)
    .map((row) => row.id)
}

export function listLeaderConnections(db, tenantId, leaderId) {
  return db
    .prepare(
      `SELECT c.id,c.channel,c.account_name AS accountName
       FROM channel_lead_allocations a
       JOIN channel_connections c ON c.tenant_id=a.tenant_id AND c.id=a.connection_id
       WHERE a.tenant_id=? AND a.leader_id=? AND c.status='connected'
         AND c.channel IN (${DISTRIBUTABLE_CHANNELS.map(() => '?').join(',')})
       ORDER BY c.channel,LOWER(c.account_name),c.id`,
    )
    .all(tenantId, leaderId, ...DISTRIBUTABLE_CHANNELS)
}

export function listLeaderSaleIds(db, tenantId, connectionId, leaderId) {
  return db
    .prepare(
      `SELECT sale_id AS id FROM channel_sale_assignments
       WHERE tenant_id=? AND connection_id=? AND leader_id=?
       ORDER BY round_robin_order,sale_id`,
    )
    .all(tenantId, connectionId, leaderId)
    .map((row) => row.id)
}

export function countOpenUnassigned(db, tenantId, connectionId) {
  return db
    .prepare(
      `SELECT COUNT(*) AS total FROM conversations
       WHERE tenant_id=? AND connection_id=? AND status='open' AND assignee_id IS NULL`,
    )
    .get(tenantId, connectionId).total
}

export function upsertCategories(db, { tenantId, connectionId, categories, actorId, createdAt }) {
  db.prepare('DELETE FROM channel_connection_categories WHERE tenant_id=? AND connection_id=?').run(
    tenantId,
    connectionId,
  )
  const insert = db.prepare(
    `INSERT INTO channel_connection_categories(
      tenant_id,connection_id,category,assigned_by,created_at
    ) VALUES(?,?,?,?,?)`,
  )
  for (const category of categories)
    insert.run(tenantId, connectionId, category, actorId, createdAt)
}

export function addLeadAllocation(db, { tenantId, connectionId, leaderId, actorId, createdAt }) {
  db.prepare(
    `INSERT INTO channel_lead_allocations(
      tenant_id,connection_id,leader_id,assigned_by,created_at
    ) VALUES(?,?,?,?,?) ON CONFLICT(tenant_id,connection_id,leader_id) DO NOTHING`,
  ).run(tenantId, connectionId, leaderId, actorId, createdAt)
}

export function removeLeadAllocation(db, tenantId, connectionId, leaderId, updatedAt) {
  const sales = listLeaderSaleIds(db, tenantId, connectionId, leaderId)
  if (sales.length) {
    db.prepare(
      `UPDATE conversations SET assignee_id=NULL,updated_at=?
       WHERE tenant_id=? AND connection_id=? AND assignee_id IN (${sales.map(() => '?').join(',')})`,
    ).run(updatedAt, tenantId, connectionId, ...sales)
    db.prepare(
      'DELETE FROM channel_sale_assignments WHERE tenant_id=? AND connection_id=? AND leader_id=?',
    ).run(tenantId, connectionId, leaderId)
  }
  db.prepare(
    'DELETE FROM channel_lead_allocations WHERE tenant_id=? AND connection_id=? AND leader_id=?',
  ).run(tenantId, connectionId, leaderId)
  return sales
}

export function listOpenUnassignedConversationIds(db, tenantId, connectionId) {
  return db
    .prepare(
      `SELECT id FROM conversations
       WHERE tenant_id=? AND connection_id=? AND status='open' AND assignee_id IS NULL
       ORDER BY created_at,id`,
    )
    .all(tenantId, connectionId)
    .map((row) => row.id)
}

export function replaceLeaderSales(
  db,
  { tenantId, connectionId, leaderId, saleIds, actorId, createdAt },
) {
  const existing = listLeaderSaleIds(db, tenantId, connectionId, leaderId)
  const removed = existing.filter((id) => !saleIds.includes(id))
  if (removed.length) {
    db.prepare(
      `UPDATE conversations SET assignee_id=NULL,updated_at=?
       WHERE tenant_id=? AND connection_id=? AND assignee_id IN (${removed.map(() => '?').join(',')})`,
    ).run(createdAt, tenantId, connectionId, ...removed)
  }
  db.prepare(
    'DELETE FROM channel_sale_assignments WHERE tenant_id=? AND connection_id=? AND leader_id=?',
  ).run(tenantId, connectionId, leaderId)
  const insert = db.prepare(
    `INSERT INTO channel_sale_assignments(
      tenant_id,connection_id,leader_id,sale_id,round_robin_order,assigned_by,created_at
    ) VALUES(?,?,?,?,?,?,?)`,
  )
  saleIds.forEach((saleId, index) =>
    insert.run(tenantId, connectionId, leaderId, saleId, index, actorId, createdAt),
  )
  return removed
}

export function assignConversation(db, tenantId, conversationId, saleId, updatedAt) {
  return (
    db
      .prepare(
        `UPDATE conversations SET assignee_id=?,updated_at=?
     WHERE tenant_id=? AND id=? AND status='open' AND assignee_id IS NULL`,
      )
      .run(saleId, updatedAt, tenantId, conversationId).changes === 1
  )
}

export function insertAudit(db, { id, tenantId, actorId, action, entityId, details, createdAt }) {
  db.prepare(
    `INSERT INTO audit_events(
      id,tenant_id,actor_id,action,entity_id,details_json,created_at
    ) VALUES(?,?,?,?,?,?,?)`,
  ).run(id, tenantId, actorId, action, entityId, JSON.stringify(details), createdAt)
}
