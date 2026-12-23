import { offset } from './workspace.mjs'

export async function reservationPage({ get, all, record }, tenantId, page, visibleIds) {
  const args = [tenantId]
  let source = ' FROM reservations WHERE tenant_id=?'
  if (visibleIds) {
    source += ' AND sku_id IN (SELECT value FROM json_each(?))'
    args.push(JSON.stringify([...visibleIds]))
  }
  const { total } = await get('SELECT count(*) AS total' + source, ...args)
  const activeRows = await all(
    'SELECT expires_at' + source + " AND status IN ('active','partial')",
    ...args,
  )
  const meta = {
    expired: activeRows.filter((r) => Date.parse(r.expires_at) <= Date.now()).length,
  }
  const start = offset(total, page, 100, meta)
  return {
    meta,
    rows: (
      await all(
        'SELECT *' + source + ' ORDER BY created_at DESC,id DESC LIMIT 100 OFFSET ?',
        ...args,
        start,
      )
    ).map(record),
  }
}

export async function returnPage({ all, get, record }, tenantId, options, visibleIds) {
  if (options.source) {
    const headers = (
      await all(
        `SELECT d.* FROM stock_documents d WHERE d.tenant_id=? AND d.status='posted'
      AND (d.id=? OR d.id IN (SELECT r.document_id FROM stock_document_returns r WHERE r.tenant_id=d.tenant_id AND r.source_document_id=?))
      ORDER BY d.created_at DESC,d.id DESC`,
        tenantId,
        options.source,
        options.source,
      )
    ).map(record)
    const lines = (
      await all(
        'SELECT * FROM stock_document_lines WHERE tenant_id=? AND document_id IN (SELECT value FROM json_each(?))',
        tenantId,
        JSON.stringify(headers.map((h) => h.id)),
      )
    ).map(record)
    return { headers, lines }
  }
  const args = [tenantId]
  let source = ` FROM stock_documents d WHERE d.tenant_id=? AND d.type='issue' AND d.status='posted'
    AND EXISTS (SELECT 1 FROM stock_document_lines l WHERE l.tenant_id=d.tenant_id AND l.document_id=d.id
      ${visibleIds ? 'AND l.sku_id IN (SELECT value FROM json_each(?))' : ''})`
  if (visibleIds) args.push(JSON.stringify([...visibleIds]))
  if (options.search) {
    source += ' AND (lower(d.number) LIKE lower(?) OR lower(d.reference) LIKE lower(?))'
    const pattern = '%' + options.search + '%'
    args.push(pattern, pattern)
  }
  const meta = {}
  const { total } = await get('SELECT count(*) AS total' + source, ...args)
  const start = offset(total, options.page, 100, meta)
  meta.issues = await all(
    'SELECT d.id,d.number,d.reference' +
      source +
      ' ORDER BY d.created_at DESC,d.id DESC LIMIT 100 OFFSET ?',
    ...args,
    start,
  )
  return { headers: [], lines: [], meta }
}

export function summarizeStock(data, warehouse, add) {
  const available = new Map()
  const summary = { onHand: 0, reserved: 0, available: 0 }
  for (const row of data.balances) {
    if (warehouse && row.warehouseId !== warehouse) continue
    for (const field of Object.keys(summary)) summary[field] = add(summary[field], row[field])
    available.set(row.skuId, add(available.get(row.skuId) ?? 0, row.available))
  }
  summary.low = data.skus.filter(
    (s) => s.active && (available.get(s.id) ?? 0) <= s.reorderPoint,
  ).length
  data.workspace.summary = summary
  data.skus = []
  data.balances = []
}
