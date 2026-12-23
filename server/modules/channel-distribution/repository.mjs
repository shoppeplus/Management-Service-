export {
  getDistributionCursorAsync as getDistributionCursor,
  listCurrentOpenCountsAsync as listCurrentOpenCounts,
  pickNextAssigneeForConnectionAsync as pickNextAssigneeForConnection,
  previewDistributionAsync as previewDistribution,
  setDistributionCursorAsync as setDistributionCursor,
} from '../../lib/channel-distribution.mjs'

export const DISTRIBUTABLE_CHANNELS = ['messenger', 'tiktok', 'shopee', 'lazada']

export async function findActiveUser(db, tenantId, userId) {
  return db
    .prepare('SELECT id,name,role FROM users WHERE tenant_id=? AND id=? AND active=1')
    .get(tenantId, userId)
}

export async function findConnectedChannel(db, tenantId, connectionId) {
  return db
    .prepare(
      `SELECT id,channel,account_name AS accountName,status
       FROM channel_connections
       WHERE tenant_id=? AND id=? AND status='connected'
         AND channel IN (${DISTRIBUTABLE_CHANNELS.map(() => '?').join(',')})`,
    )
    .get(tenantId, connectionId, ...DISTRIBUTABLE_CHANNELS)
}

export async function listConnectedChannels(db, tenantId) {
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

export async function listCategoryOptions(db, tenantId) {
  const rows = await db
    .prepare(
      `SELECT DISTINCT category FROM inventory_skus
       WHERE tenant_id=? AND active=1 AND trim(category)<>''
       ORDER BY LOWER(category)`,
    )
    .all(tenantId)
  return rows.map((row) => row.category)
}

export async function listActiveLeads(db, tenantId) {
  return db
    .prepare(
      `SELECT id,name FROM users
       WHERE tenant_id=? AND active=1 AND role='manager'
       ORDER BY LOWER(name),id`,
    )
    .all(tenantId)
}

export async function listTeamSales(db, tenantId, leaderId) {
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

export async function listConnectionCategories(db, tenantId, connectionId) {
  const rows = await db
    .prepare(
      `SELECT category FROM channel_connection_categories
       WHERE tenant_id=? AND connection_id=? ORDER BY LOWER(category)`,
    )
    .all(tenantId, connectionId)
  return rows.map((row) => row.category)
}

export async function listConnectionLeads(db, tenantId, connectionId) {
  const rows = await db
    .prepare(
      `SELECT leader_id AS id FROM channel_lead_allocations
       WHERE tenant_id=? AND connection_id=? ORDER BY leader_id`,
    )
    .all(tenantId, connectionId)
  return rows.map((row) => row.id)
}

export async function listLeaderConnections(db, tenantId, leaderId) {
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

export async function listLeaderSaleIds(db, tenantId, connectionId, leaderId) {
  const rows = await db
    .prepare(
      `SELECT sale_id AS id FROM channel_sale_assignments
       WHERE tenant_id=? AND connection_id=? AND leader_id=?
       ORDER BY round_robin_order,sale_id`,
    )
    .all(tenantId, connectionId, leaderId)
  return rows.map((row) => row.id)
}

export async function countOpenUnassigned(db, tenantId, connectionId) {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS total FROM conversations
       WHERE tenant_id=? AND connection_id=? AND status='open' AND assignee_id IS NULL`,
    )
    .get(tenantId, connectionId)
  return Number(row?.total ?? 0)
}

export async function upsertCategories(
  db,
  { tenantId, connectionId, categories, actorId, createdAt },
) {
  await db
    .prepare('DELETE FROM channel_connection_categories WHERE tenant_id=? AND connection_id=?')
    .run(tenantId, connectionId)
  const insert = db.prepare(
    `INSERT INTO channel_connection_categories(
      tenant_id,connection_id,category,assigned_by,created_at
    ) VALUES(?,?,?,?,?)`,
  )
  for (const category of categories) {
    await insert.run(tenantId, connectionId, category, actorId, createdAt)
  }
}

export async function addLeadAllocation(
  db,
  { tenantId, connectionId, leaderId, actorId, createdAt },
) {
  await db
    .prepare(
      `INSERT INTO channel_lead_allocations(
        tenant_id,connection_id,leader_id,assigned_by,created_at
      ) VALUES(?,?,?,?,?) ON CONFLICT(tenant_id,connection_id,leader_id) DO NOTHING`,
    )
    .run(tenantId, connectionId, leaderId, actorId, createdAt)
}

export async function listRemovalCounts(db, tenantId, connectionId) {
  const rows = await db
    .prepare(
      `SELECT s.connection_id, s.leader_id, s.sale_id, c.status, COUNT(c.id) AS total
       FROM channel_sale_assignments s
       LEFT JOIN conversations c ON c.tenant_id=s.tenant_id AND c.connection_id=s.connection_id
         AND c.assignee_id=s.sale_id
       WHERE s.tenant_id=? ${connectionId ? 'AND s.connection_id=?' : ''}
       GROUP BY s.connection_id,s.leader_id,s.sale_id,c.status
       ORDER BY s.connection_id,s.leader_id,s.sale_id,c.status`,
    )
    .all(tenantId, ...(connectionId ? [connectionId] : []))
  const byChannel = new Map()
  for (const row of rows) {
    const sales = byChannel.get(row.connection_id) ?? []
    let sale = sales.at(-1)
    if (sale?.leaderId !== row.leader_id || sale.saleId !== row.sale_id) {
      sale = {
        leaderId: row.leader_id,
        saleId: row.sale_id,
        open: 0,
        pending: 0,
        resolved: 0,
        closed: 0,
      }
      sales.push(sale)
      byChannel.set(row.connection_id, sales)
    }
    if (row.status) sale[row.status] = Number(row.total)
  }
  return byChannel
}

export async function removeLeadAllocation(db, tenantId, connectionId, leaderId, updatedAt) {
  const sales = await listLeaderSaleIds(db, tenantId, connectionId, leaderId)
  let previousAssignments = []
  if (sales.length) {
    previousAssignments = await db
      .prepare(
        `SELECT id AS conversationId,assignee_id AS saleId,status FROM conversations
       WHERE tenant_id=? AND connection_id=? AND assignee_id IN (${sales.map(() => '?').join(',')})`,
      )
      .all(tenantId, connectionId, ...sales)
    await db
      .prepare(
        `UPDATE conversations SET assignee_id=NULL,updated_at=?
         WHERE tenant_id=? AND connection_id=? AND assignee_id IN (${sales.map(() => '?').join(',')})`,
      )
      .run(updatedAt, tenantId, connectionId, ...sales)
    await db
      .prepare(
        'DELETE FROM channel_sale_assignments WHERE tenant_id=? AND connection_id=? AND leader_id=?',
      )
      .run(tenantId, connectionId, leaderId)
  }
  await db
    .prepare(
      'DELETE FROM channel_lead_allocations WHERE tenant_id=? AND connection_id=? AND leader_id=?',
    )
    .run(tenantId, connectionId, leaderId)
  return { removedSaleIds: sales, previousAssignments }
}

export async function listOpenUnassignedConversationIds(db, tenantId, connectionId) {
  const rows = await db
    .prepare(
      `SELECT id FROM conversations
       WHERE tenant_id=? AND connection_id=? AND status='open' AND assignee_id IS NULL
       ORDER BY created_at,id`,
    )
    .all(tenantId, connectionId)
  return rows.map((row) => row.id)
}

export async function replaceLeaderSales(
  db,
  { tenantId, connectionId, leaderId, saleIds, actorId, createdAt },
) {
  const existing = await listLeaderSaleIds(db, tenantId, connectionId, leaderId)
  const removed = existing.filter((id) => !saleIds.includes(id))
  if (removed.length) {
    await db
      .prepare(
        `UPDATE conversations SET assignee_id=NULL,updated_at=?
         WHERE tenant_id=? AND connection_id=? AND assignee_id IN (${removed.map(() => '?').join(',')})`,
      )
      .run(createdAt, tenantId, connectionId, ...removed)
  }
  await db
    .prepare(
      'DELETE FROM channel_sale_assignments WHERE tenant_id=? AND connection_id=? AND leader_id=?',
    )
    .run(tenantId, connectionId, leaderId)
  const insert = db.prepare(
    `INSERT INTO channel_sale_assignments(
      tenant_id,connection_id,leader_id,sale_id,round_robin_order,assigned_by,created_at
    ) VALUES(?,?,?,?,?,?,?)`,
  )
  for (let index = 0; index < saleIds.length; index += 1) {
    await insert.run(tenantId, connectionId, leaderId, saleIds[index], index, actorId, createdAt)
  }
  return removed
}

export async function assignConversation(db, tenantId, conversationId, saleId, updatedAt) {
  const result = await db
    .prepare(
      `UPDATE conversations SET assignee_id=?,updated_at=?
     WHERE tenant_id=? AND id=? AND status='open' AND assignee_id IS NULL`,
    )
    .run(saleId, updatedAt, tenantId, conversationId)
  return result.changes === 1
}

export async function insertAudit(
  db,
  { id, tenantId, actorId, action, entityId, details, createdAt },
) {
  await db
    .prepare(
      `INSERT INTO audit_events(
        id,tenant_id,actor_id,action,entity_id,details_json,created_at
      ) VALUES(?,?,?,?,?,?,?)`,
    )
    .run(id, tenantId, actorId, action, entityId, JSON.stringify(details), createdAt)
}
