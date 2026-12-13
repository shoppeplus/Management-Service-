import { safeAmount } from './helpers.mjs'

export function createSalesRepository(db) {
  const get = (sql, ...values) => db.prepare(sql).get(...values)
  const all = (sql, ...values) => db.prepare(sql).all(...values)
  const run = (sql, ...values) => db.prepare(sql).run(...values)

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
    postedReturns(tenantId, sourceDocumentId, skuId) {
      if (!sourceDocumentId) return { quantity: 0, value: 0 }
      const rows = all(
        `SELECT l.quantity,l.inventory_value FROM stock_document_returns r
          JOIN stock_documents d ON d.tenant_id=r.tenant_id AND d.id=r.document_id AND d.status='posted'
          JOIN stock_document_lines l ON l.tenant_id=d.tenant_id AND l.document_id=d.id
          WHERE r.tenant_id=? AND r.source_document_id=? AND l.sku_id=?`,
        tenantId,
        sourceDocumentId,
        skuId,
      )
      return rows.reduce(
        (total, row) => ({
          quantity: safeAmount(BigInt(total.quantity) + BigInt(row.quantity)),
          value: safeAmount(BigInt(total.value) + BigInt(row.inventory_value)),
        }),
        { quantity: 0, value: 0 },
      )
    },
    returnedLineQuantity(tenantId, salesOrderLineId) {
      const recorded = get(
        `SELECT COALESCE(SUM(l.quantity),0) AS quantity FROM sales_order_return_lines l
          JOIN sales_order_returns r ON r.tenant_id=l.tenant_id AND r.document_id=l.return_document_id
          JOIN stock_documents d ON d.tenant_id=r.tenant_id AND d.id=r.document_id AND d.status='posted'
          WHERE l.tenant_id=? AND l.sales_order_line_id=?`,
        tenantId,
        salesOrderLineId,
      ).quantity
      const line = get(
        `SELECT l.sku_id,l.quantity,o.fulfillment_document_id FROM sales_order_lines l
          JOIN sales_orders o ON o.tenant_id=l.tenant_id AND o.id=l.sales_order_id
          WHERE l.tenant_id=? AND l.id=?`,
        tenantId,
        salesOrderLineId,
      )
      if (!line?.fulfillment_document_id) return recorded
      const components = all(
        `SELECT r.sku_id,SUM(r.quantity) AS quantity FROM sales_order_line_reservations l
          JOIN reservations r ON r.tenant_id=l.tenant_id AND r.id=l.reservation_id
          WHERE l.tenant_id=? AND l.sales_order_line_id=? GROUP BY r.sku_id`,
        tenantId,
        salesOrderLineId,
      )
      const returned = all(
        `SELECT l.sku_id,SUM(l.quantity) AS quantity FROM stock_document_returns r
          JOIN stock_documents d ON d.tenant_id=r.tenant_id AND d.id=r.document_id AND d.status='posted'
          JOIN stock_document_lines l ON l.tenant_id=d.tenant_id AND l.document_id=d.id
          WHERE r.tenant_id=? AND r.source_document_id=? AND NOT EXISTS (
            SELECT 1 FROM sales_order_returns sr
            WHERE sr.tenant_id=r.tenant_id AND sr.document_id=r.document_id
          ) GROUP BY l.sku_id`,
        tenantId,
        line.fulfillment_document_id,
      )
      const returnedBySku = new Map(returned.map((item) => [item.sku_id, item.quantity]))
      const units = components.length
        ? components.map((item) =>
            Math.floor((returnedBySku.get(item.sku_id) ?? 0) / (item.quantity / line.quantity)),
          )
        : [returnedBySku.get(line.sku_id) ?? 0]
      const manualQuantity = Math.min(line.quantity, ...units)
      return Math.min(line.quantity, recorded + manualQuantity)
    },
  }
}
