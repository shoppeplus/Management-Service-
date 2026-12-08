export function listCurrentOpenCounts(db, tenantId, connectionId, saleIds) {
  if (!saleIds.length) return new Map()
  return new Map(
    db
      .prepare(
        `SELECT assignee_id AS saleId,COUNT(*) AS total
         FROM conversations
         WHERE tenant_id=? AND connection_id=? AND status='open'
           AND assignee_id IN (${saleIds.map(() => '?').join(',')})
         GROUP BY assignee_id`,
      )
      .all(tenantId, connectionId, ...saleIds)
      .map((row) => [row.saleId, row.total]),
  )
}

export function previewDistribution(
  db,
  tenantId,
  connectionId,
  saleIds,
  unassignedCount,
  lastSaleId,
) {
  const counts = listCurrentOpenCounts(db, tenantId, connectionId, saleIds)
  let cursor = lastSaleId
  for (let index = 0; index < unassignedCount; index += 1) {
    const minCount = Math.min(...saleIds.map((saleId) => counts.get(saleId) ?? 0))
    const cursorIndex = saleIds.indexOf(cursor)
    const start = cursorIndex < 0 ? 0 : (cursorIndex + 1) % saleIds.length
    const selected = Array.from({ length: saleIds.length }, (_, offset) => {
      return saleIds[(start + offset) % saleIds.length]
    }).find((saleId) => (counts.get(saleId) ?? 0) === minCount)
    if (!selected) break
    counts.set(selected, minCount + 1)
    cursor = selected
  }
  return counts
}

export function getDistributionCursor(db, tenantId, connectionId) {
  return (
    db
      .prepare(
        `SELECT last_sale_id AS lastSaleId FROM channel_distribution_cursors
         WHERE tenant_id=? AND connection_id=?`,
      )
      .get(tenantId, connectionId)?.lastSaleId ?? null
  )
}

export function setDistributionCursor(db, tenantId, connectionId, saleId, updatedAt) {
  db.prepare(
    `INSERT INTO channel_distribution_cursors(tenant_id,connection_id,last_sale_id,updated_at)
     VALUES(?,?,?,?) ON CONFLICT(tenant_id,connection_id) DO UPDATE SET
       last_sale_id=excluded.last_sale_id,updated_at=excluded.updated_at`,
  ).run(tenantId, connectionId, saleId, updatedAt)
}

export function pickNextAssigneeForConnection(
  db,
  tenantId,
  connectionId,
  updatedAt,
  eligibleSaleIds = null,
) {
  const allowedIds = Array.isArray(eligibleSaleIds) ? [...new Set(eligibleSaleIds)] : null
  if (allowedIds && !allowedIds.length) return null
  const filters = allowedIds ? `AND a.sale_id IN (${allowedIds.map(() => '?').join(',')})` : ''
  const candidates = db
    .prepare(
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
       ORDER BY a.round_robin_order,a.sale_id`,
    )
    .all(tenantId, connectionId, ...(allowedIds ?? []))
  if (!candidates.length) return null

  const loads = listCurrentOpenCounts(
    db,
    tenantId,
    connectionId,
    candidates.map((candidate) => candidate.saleId),
  )
  const lowestLoad = Math.min(...candidates.map((candidate) => loads.get(candidate.saleId) ?? 0))
  const cursor = getDistributionCursor(db, tenantId, connectionId)
  const cursorIndex = candidates.findIndex((candidate) => candidate.saleId === cursor)
  const start = cursorIndex < 0 ? 0 : (cursorIndex + 1) % candidates.length
  const selected = Array.from({ length: candidates.length }, (_, offset) => {
    return candidates[(start + offset) % candidates.length]
  }).find((candidate) => (loads.get(candidate.saleId) ?? 0) === lowestLoad)
  if (!selected) return null
  setDistributionCursor(db, tenantId, connectionId, selected.saleId, updatedAt)
  return selected.saleId
}
