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
  }
}
