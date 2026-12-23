import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { safeAmount } from './helpers.mjs'

export function createSalesRepository(db) {
  const asyncDb = createAsyncDatabase(db)
  const get = (sql, ...values) => asyncDb.prepare(sql).get(...values)
  const all = (sql, ...values) => asyncDb.prepare(sql).all(...values)
  const run = (sql, ...values) => asyncDb.prepare(sql).run(...values)

  return {
    get,
    all,
    run,
    userRole: (tenantId, userId) =>
      get('SELECT role FROM users WHERE tenant_id=? AND id=? AND active=1', tenantId, userId),
    tenantConfig: (tenantId) => get('SELECT config_json FROM tenants WHERE id=?', tenantId),
    order: (tenantId, id) =>
      get('SELECT * FROM sales_orders WHERE tenant_id=? AND id=?', tenantId, id),
    warehouse: (tenantId, id) =>
      get('SELECT * FROM warehouses WHERE tenant_id=? AND id=? AND active=1', tenantId, id),

    async postedReturns(tenantId, sourceDocumentId) {
      const rows = await all(
        `SELECT l.sku_id,l.quantity,l.inventory_value FROM stock_document_returns r
          JOIN stock_documents d ON d.tenant_id=r.tenant_id AND d.id=r.document_id AND d.status='posted'
          JOIN stock_document_lines l ON l.tenant_id=d.tenant_id AND l.document_id=d.id
          WHERE r.tenant_id=? AND r.source_document_id=?`,
        tenantId,
        sourceDocumentId,
      )
      const totals = new Map()
      for (const row of rows) {
        const total = totals.get(row.sku_id) ?? { quantity: 0, value: 0 }
        totals.set(row.sku_id, {
          quantity: safeAmount(BigInt(total.quantity) + BigInt(row.quantity)),
          value: safeAmount(BigInt(total.value) + BigInt(row.inventory_value)),
        })
      }
      return totals
    },
    async returnData(tenantId, orders, lines, current, paged = false) {
      // Snapshots cover a tenant. A return command only needs its own order and issue.
      const scope = current ? [current.id] : []
      const lineIds = paged ? [JSON.stringify(lines.map((line) => line.id))] : []
      const lineFilter = paged
        ? ' AND l.sales_order_line_id IN (SELECT value FROM json_each(?))'
        : ''
      const components = await all(
        `SELECT l.sales_order_line_id,l.reservation_id,r.sku_id,r.location_id,r.quantity,s.serial_tracked,s.sku
          FROM sales_order_line_reservations l
          JOIN reservations r ON r.tenant_id=l.tenant_id AND r.id=l.reservation_id
          JOIN inventory_skus s ON s.tenant_id=r.tenant_id AND s.id=r.sku_id
          WHERE l.tenant_id=?` +
          lineFilter +
          (current
            ? ` AND EXISTS (SELECT 1 FROM sales_order_lines x
            WHERE x.tenant_id=l.tenant_id AND x.id=l.sales_order_line_id AND x.sales_order_id=?)
            ORDER BY r.sku_id,r.id`
            : ''),
        tenantId,
        ...lineIds,
        ...scope,
      )
      const byLine = Map.groupBy(components, (row) => row.sales_order_line_id)
      const recorded = await all(
        `SELECT l.sales_order_line_id,SUM(l.quantity) AS quantity FROM sales_order_return_lines l
          JOIN sales_order_returns r ON r.tenant_id=l.tenant_id AND r.document_id=l.return_document_id
          JOIN stock_documents d ON d.tenant_id=r.tenant_id AND d.id=r.document_id AND d.status='posted'
          WHERE l.tenant_id=?` +
          lineFilter +
          (current ? ' AND r.sales_order_id=?' : '') +
          ' GROUP BY l.sales_order_line_id',
        tenantId,
        ...lineIds,
        ...scope,
      )
      const quantities = new Map(recorded.map((row) => [row.sales_order_line_id, row.quantity]))
      const manual = await all(
        `SELECT r.source_document_id,l.sku_id,SUM(l.quantity) AS quantity FROM stock_document_returns r
          JOIN stock_documents d ON d.tenant_id=r.tenant_id AND d.id=r.document_id AND d.status='posted'
          JOIN stock_document_lines l ON l.tenant_id=d.tenant_id AND l.document_id=d.id
          WHERE r.tenant_id=? AND NOT EXISTS (
            SELECT 1 FROM sales_order_returns sr
            WHERE sr.tenant_id=r.tenant_id AND sr.document_id=r.document_id
          )` +
          (paged
            ? ' AND r.source_document_id IN (SELECT value FROM json_each(?))'
            : current
              ? ' AND r.source_document_id=?'
              : '') +
          ' GROUP BY r.source_document_id,l.sku_id',
        tenantId,
        ...(paged
          ? [JSON.stringify(orders.map((row) => row.fulfillment_document_id).filter(Boolean))]
          : current
            ? [current.fulfillment_document_id]
            : []),
      )
      const byDocument = new Map()
      for (const row of manual) {
        const skus = byDocument.get(row.source_document_id) ?? new Map()
        skus.set(row.sku_id, row.quantity)
        byDocument.set(row.source_document_id, skus)
      }
      const issues = new Map(orders.map((order) => [order.id, order.fulfillment_document_id]))
      for (const line of lines) {
        const issue = issues.get(line.sales_order_id)
        if (!issue) continue
        const returned = byDocument.get(issue)
        let units = 0
        if (returned) {
          const parts = new Map()
          for (const part of byLine.get(line.id) ?? [])
            parts.set(part.sku_id, (parts.get(part.sku_id) ?? 0) + part.quantity)
          // A manual receipt only restores complete kits, including split reservations.
          units = parts.size ? line.quantity : (returned.get(line.sku_id) ?? 0)
          for (const [sku, quantity] of parts)
            units = Math.min(
              units,
              Math.floor((returned.get(sku) ?? 0) / (quantity / line.quantity)),
            )
        }
        quantities.set(line.id, Math.min(line.quantity, (quantities.get(line.id) ?? 0) + units))
      }
      return { byLine, quantities }
    },
  }
}
