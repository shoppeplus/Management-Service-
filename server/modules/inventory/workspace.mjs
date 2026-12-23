// Keep the full snapshot contract for exports and older clients. Workspace reads
// select their tables before querying and page only rows visible to this actor.
const sources = {
  balances: ['overview', 'stock', 'lots', 'purchasing'],
  reservation_allocations: [],
  stock_lots: ['stock', 'lots'],
  suppliers: ['documents', 'purchasing', 'settings', 'lots'],
  reservations: ['reservations', 'overview'],
  stock_counts: ['counts'],
  stock_count_lines: ['counts'],
  serials: ['serials'],
  serial_issues: ['serials'],
  warranties: ['serials'],
  sales_order_lines: ['serials'],
  audit_events: ['history'],
  stock_documents: ['overview', 'documents', 'lots', 'purchasing', 'returns'],
  stock_document_lines: ['documents', 'lots', 'purchasing', 'returns'],
  stock_document_returns: ['documents', 'returns'],
  purchase_orders: ['overview', 'documents', 'lots', 'purchasing'],
  purchase_order_lines: ['documents', 'lots', 'purchasing'],
  purchase_order_receipts: ['documents', 'lots', 'purchasing'],
  purchase_receipt_lines: ['documents', 'lots', 'purchasing'],
  stock_restock_requests: ['purchasing'],
  stock_restock_request_lines: ['purchasing'],
}
export const needsTable = (view, table) => !view || !sources[table] || sources[table].includes(view)

export const normalize = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replaceAll('đ', 'd')
export function offset(total, requested, size, meta) {
  meta.total = total
  meta.pages = Math.max(1, Math.ceil(total / size))
  meta.page = Math.min(requested ?? 1, meta.pages)
  return (meta.page - 1) * size
}

export async function documentPage({ all, get, record }, tenantId, options, visibleIds) {
  const where = ['d.tenant_id=?']
  const args = [tenantId]
  const { warehouse, from, to, order } = options
  if (warehouse) {
    where.push('(d.warehouse_id=? OR d.target_warehouse_id=?)')
    args.push(warehouse, warehouse)
  }
  if (from) {
    where.push('d.created_at>=?')
    args.push(from)
  }
  if (to) {
    where.push('substr(d.created_at,1,10)<=?')
    args.push(to)
  }
  if (order) {
    where.push(
      'EXISTS (SELECT 1 FROM purchase_order_receipts p WHERE p.tenant_id=d.tenant_id AND p.document_id=d.id AND p.purchase_order_id=?)',
    )
    args.push(order)
  }
  where.push(`EXISTS (SELECT 1 FROM stock_document_lines l WHERE l.tenant_id=d.tenant_id AND l.document_id=d.id
    ${visibleIds ? 'AND l.sku_id IN (SELECT value FROM json_each(?))' : ''})`)
  if (visibleIds) args.push(JSON.stringify([...visibleIds]))
  const source = ' FROM stock_documents d WHERE ' + where.join(' AND ')
  const { total } = await get('SELECT COUNT(*) AS total' + source, ...args)
  const meta = {}
  const start = offset(total, options.page, 10, meta)
  const headers = (
    await all(
      'SELECT d.*' + source + ' ORDER BY d.created_at DESC,d.id DESC LIMIT 10 OFFSET ?',
      ...args,
      start,
    )
  ).map(record)
  const ids = JSON.stringify(headers.map((d) => d.id))
  const lines = (
    await all(
      'SELECT * FROM stock_document_lines WHERE tenant_id=? AND document_id IN (SELECT value FROM json_each(?))',
      tenantId,
      ids,
    )
  ).map(record)
  return { headers, lines, meta }
}
export const compactSku = (s) => ({
  id: s.id,
  sku: s.sku,
  name: s.name,
  category: s.category,
  subCategory: s.subCategory,
  unit: s.unit,
  active: s.active,
  serialTracked: s.serialTracked,
  reorderPoint: s.reorderPoint,
  maxStock: s.maxStock,
  leadTimeDays: s.leadTimeDays,
  cost: s.cost,
})
export function workspace(data, options, documentMeta, orderMeta) {
  const { view, warehouse, order, status, search } = options
  const meta = { view, ...documentMeta, ...orderMeta }
  data.workspace = meta
  const orders = data.salesOrders
  if (view === 'overview' || view === 'orders') {
    meta.counts = {
      all: orders.length,
      draft: orders.filter((o) => o.status === 'draft').length,
      confirmed: orders.filter((o) => o.status === 'confirmed').length,
      shipped: orders.filter((o) => ['fulfilled', 'returned'].includes(o.status)).length,
      ...orderMeta?.counts,
      documents: data.documents.filter((d) => d.status === 'draft').length,
      purchases: data.purchaseOrders.filter((o) =>
        ['draft', 'approved', 'partial'].includes(o.status),
      ).length,
      expired: data.reservations.filter(
        (r) => ['active', 'partial'].includes(r.status) && Date.parse(r.expiresAt) <= Date.now(),
      ).length,
    }
  }
  if (view === 'overview') {
    data.salesOrders = []
    data.purchaseOrders = []
    data.documents = []
    data.reservations = []
  }
  if (!orderMeta && (view === 'orders' || view === 'fulfillment')) {
    const query = normalize(search ?? '')
    const matching = orders.filter((o) => {
      if (view === 'fulfillment')
        return (
          (o.status === 'confirmed' && data.permissions.includes('salesOrder.fulfill')) ||
          (['fulfilled', 'returned'].includes(o.status) &&
            data.permissions.includes('salesOrder.return') &&
            o.lines.some((l) => l.returnableQuantity > 0))
        )
      return (
        (!warehouse || o.warehouseId === warehouse) &&
        (!status || o.status === status) &&
        (!query ||
          normalize(
            [
              o.number,
              o.customerReference,
              o.reference,
              ...o.lines.flatMap((l) => [l.sku, l.name]),
            ].join(' '),
          ).includes(query))
      )
    })
    const start = offset(matching.length, options.page, 20, meta)
    data.salesOrders = matching.slice(start, start + 20)
    const issues = new Set(data.salesOrders.map((o) => o.fulfillmentDocumentId))
    data.documents = data.documents.filter((d) => issues.has(d.id))
  }
  if (view === 'documents') {
    data.purchaseOrders = data.purchaseOrders.filter((p) => p.id === order)
  }
  if (view === 'purchasing')
    data.documents = data.documents.filter(
      (d) => d.purchaseOrderId && ['draft', 'approved'].includes(d.status),
    )
  if (view === 'lots') {
    data.balances = data.balances.filter(
      (b) =>
        b.skuId === options.sku &&
        b.warehouseId === warehouse &&
        (b.locationId ?? '') === options.location,
    )
    data.skus = data.skus.filter((s) => s.id === options.sku)
    const ids = new Set(data.balances.flatMap((b) => b.lots.map((l) => l.sourceDocumentId)))
    data.documents = data.documents.filter((d) => ids.has(d.id))
    data.purchaseOrders = data.purchaseOrders.filter((p) =>
      data.documents.some((d) => d.purchaseOrderId === p.id),
    )
  }
  if (view === 'returns') {
    const posted = data.documents.filter((d) => d.status === 'posted' && d.lines.length)
    data.documents = options.source
      ? posted.filter((d) => d.id === options.source || d.sourceDocumentId === options.source)
      : []
  }
  if (view === 'serials') {
    const warrantyIds = new Set(data.warranties.map((w) => w.salesOrderLineId))
    data.salesOrders = orders.filter((o) => o.lines.some((line) => warrantyIds.has(line.id)))
  }
  if (view !== 'lots')
    data.balances = data.balances.map((b) => ({
      warehouseId: b.warehouseId,
      locationId: b.locationId,
      skuId: b.skuId,
      onHand: b.onHand,
      reserved: b.reserved,
      available: b.available,
      inventoryValue: b.inventoryValue,
      updatedAt: b.updatedAt,
      damaged: b.damaged,
      warranty: b.warranty,
      ...(view === 'stock'
        ? { lotCount: b.lots.length, nearestWarrantyEndsAt: b.nearestWarrantyEndsAt }
        : {}),
    }))
  if (['channels', 'fulfillment', 'returns'].includes(view)) data.skus = []
  if (!['settings', 'purchasing'].includes(view)) data.skus = data.skus.map(compactSku)
  if (view === 'history')
    data.auditEvents = data.auditEvents.map(({ id, action, entityId, actorId, createdAt }) => ({
      id,
      action,
      entityId,
      actorId,
      createdAt,
    }))
  return data
}
