function selectBalancedSale(saleIds, counts, cursor) {
  const minCount = Math.min(...saleIds.map((saleId) => counts.get(saleId) ?? 0))
  const cursorIndex = saleIds.indexOf(cursor)
  const start = cursorIndex < 0 ? 0 : (cursorIndex + 1) % saleIds.length
  return Array.from({ length: saleIds.length }, (_, offset) => {
    return saleIds[(start + offset) % saleIds.length]
  }).find((saleId) => (counts.get(saleId) ?? 0) === minCount)
}

function projectCounts(counts, saleIds, unassignedCount, lastSaleId) {
  let cursor = lastSaleId
  for (let index = 0; index < unassignedCount; index += 1) {
    const selected = selectBalancedSale(saleIds, counts, cursor)
    if (!selected) break
    counts.set(selected, (counts.get(selected) ?? 0) + 1)
    cursor = selected
  }
  return counts
}

const openCountsSql = (count) =>
  `SELECT assignee_id AS saleId,COUNT(*) AS total
   FROM conversations
   WHERE tenant_id=? AND connection_id=? AND status='open'
     AND assignee_id IN (${Array.from({ length: count }, () => '?').join(',')})
   GROUP BY assignee_id`

const candidatesSql = (filters) =>
  `SELECT a.sale_id AS saleId,a.round_robin_order AS roundRobinOrder
   FROM channel_sale_assignments a
   JOIN channel_lead_allocations l
     ON l.tenant_id=a.tenant_id AND l.connection_id=a.connection_id AND l.leader_id=a.leader_id
   JOIN users leader
     ON leader.tenant_id=a.tenant_id AND leader.id=a.leader_id
       AND leader.active=1 AND leader.role='manager'
   JOIN user_assignments team
     ON team.tenant_id=a.tenant_id AND team.user_id=a.sale_id AND team.leader_id=a.leader_id
   JOIN users sale
     ON sale.tenant_id=a.tenant_id AND sale.id=a.sale_id AND sale.active=1
   JOIN channel_connections c
     ON c.tenant_id=a.tenant_id AND c.id=a.connection_id AND c.status='connected'
   WHERE a.tenant_id=? AND a.connection_id=? ${filters}
   ORDER BY a.round_robin_order,a.sale_id`

export async function listCurrentOpenCountsAsync(db, tenantId, connectionId, saleIds) {
  if (!saleIds.length) return new Map()
  const rows = await db
    .prepare(openCountsSql(saleIds.length))
    .all(tenantId, connectionId, ...saleIds)
  return new Map(rows.map((row) => [row.saleId, Number(row.total)]))
}

export async function previewDistributionAsync(
  db,
  tenantId,
  connectionId,
  saleIds,
  unassignedCount,
  lastSaleId,
) {
  const counts = await listCurrentOpenCountsAsync(db, tenantId, connectionId, saleIds)
  return projectCounts(counts, saleIds, unassignedCount, lastSaleId)
}

export async function getDistributionCursorAsync(db, tenantId, connectionId) {
  const row = await db
    .prepare(
      `SELECT last_sale_id AS lastSaleId FROM channel_distribution_cursors
       WHERE tenant_id=? AND connection_id=?`,
    )
    .get(tenantId, connectionId)
  return row?.lastSaleId ?? null
}

export async function setDistributionCursorAsync(db, tenantId, connectionId, saleId, updatedAt) {
  await db
    .prepare(
      `INSERT INTO channel_distribution_cursors(tenant_id,connection_id,last_sale_id,updated_at)
       VALUES(?,?,?,?) ON CONFLICT(tenant_id,connection_id) DO UPDATE SET
         last_sale_id=excluded.last_sale_id,updated_at=excluded.updated_at`,
    )
    .run(tenantId, connectionId, saleId, updatedAt)
}

export async function pickNextAssigneeForConnectionAsync(
  db,
  tenantId,
  connectionId,
  updatedAt,
  eligibleSaleIds = null,
) {
  const allowedIds = Array.isArray(eligibleSaleIds) ? [...new Set(eligibleSaleIds)] : null
  if (allowedIds && !allowedIds.length) return null
  const filters = allowedIds ? `AND a.sale_id IN (${allowedIds.map(() => '?').join(',')})` : ''
  const candidates = await db
    .prepare(candidatesSql(filters))
    .all(tenantId, connectionId, ...(allowedIds ?? []))
  if (!candidates.length) return null

  const candidateIds = candidates.map((candidate) => candidate.saleId)
  const [loads, cursor] = await Promise.all([
    listCurrentOpenCountsAsync(db, tenantId, connectionId, candidateIds),
    getDistributionCursorAsync(db, tenantId, connectionId),
  ])
  const selected = selectBalancedSale(candidateIds, loads, cursor)
  if (!selected) return null
  await setDistributionCursorAsync(db, tenantId, connectionId, selected, updatedAt)
  return selected
}
