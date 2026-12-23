// Only page before hydration if all orders are visible and no derived return status
// needs to be evaluated first. Search uses the same folding as the scoped path.
async function orderPage(repo, tenantId, { view, status, warehouse, search, page = 1 }, normalize) {
  if (
    view !== 'overview' &&
    (view !== 'orders' ||
      (search && !normalize) ||
      (['fulfilled', 'returned'].includes(status) &&
        ((await repo.get(
          'SELECT 1 AS linked FROM stock_document_returns WHERE tenant_id=? LIMIT 1',
          tenantId,
        )) ||
          (await repo.get(
            'SELECT 1 AS linked FROM sales_order_returns WHERE tenant_id=? LIMIT 1',
            tenantId,
          )))))
  )
    return
  const counts = await repo.get(
    `SELECT count(*) AS "all",
    count(CASE WHEN status='draft' THEN 1 END) AS draft,
    count(CASE WHEN status='confirmed' THEN 1 END) AS confirmed,
    count(CASE WHEN status IN ('fulfilled','returned') THEN 1 END) AS shipped
    FROM sales_orders WHERE tenant_id=?`,
    tenantId,
  )
  if (view === 'overview') return { orders: [], meta: { counts } }
  let source = ' FROM sales_orders WHERE tenant_id=?'
  const params = [tenantId]
  if (warehouse) {
    source += ' AND warehouse_id=?'
    params.push(warehouse)
  }
  if (status) {
    source += ' AND status=?'
    params.push(status)
  }
  if (search) {
    const term = normalize(search)
    const matching = (
      await repo.all(
        `SELECT o.id,o.number,o.customer_reference,o.reference,
        string_agg(l.sku_snapshot || ' ' || l.name_snapshot,' ' ORDER BY l.id) AS items
        FROM (SELECT tenant_id,id,number,customer_reference,reference${source}) o
        LEFT JOIN sales_order_lines l ON l.tenant_id=o.tenant_id AND l.sales_order_id=o.id
        GROUP BY o.id,o.number,o.customer_reference,o.reference`,
        ...params,
      )
    ).filter((row) =>
      normalize([row.number, row.customer_reference, row.reference, row.items].join(' ')).includes(
        term,
      ),
    )
    source += ' AND id IN (SELECT value FROM json_each(?))'
    params.push(JSON.stringify(matching.map((row) => row.id)))
  }
  const total =
    params.length === 1
      ? counts.all
      : (await repo.get('SELECT count(*) AS total' + source, ...params)).total
  const pages = Math.max(1, Math.ceil(total / 20))
  const current = Math.min(page, pages)
  const orders = await repo.all(
    'SELECT *' + source + ' ORDER BY created_at DESC,id DESC LIMIT 20 OFFSET ?',
    ...params,
    (current - 1) * 20,
  )
  return { orders, meta: { counts, page: current, pages, total } }
}

export function createSalesSnapshot({ repo, businessDataScope, authorize, tenant }) {
  return async function snapshot(actor, options, normalize) {
    const authorized = await authorize(actor)
    const tenantId = tenant(authorized)
    const scope = await businessDataScope.getCategoryScope(authorized)
    const page =
      options && scope.isTenantWide ? await orderPage(repo, tenantId, options, normalize) : null
    if (page && !page.orders.length) return { salesOrders: [], orderMeta: page.meta }
    // A team may see its own orders or orders linked to a customer/conversation.
    // Apply the full product, shop and ownership checks below before returning them.
    const scoped = !scope.isTenantWide && options?.view === 'orders'
    const orders =
      page?.orders ??
      (scoped
        ? await repo.all(
            `SELECT * FROM sales_orders WHERE tenant_id=? AND
         (created_by IN (SELECT value FROM json_each(?)) OR
         id IN (SELECT sales_order_id FROM sales_order_contexts WHERE tenant_id=?))
         ORDER BY created_at DESC,id DESC`,
            tenantId,
            JSON.stringify([...scope.userIds]),
            tenantId,
          )
        : await repo.all(
            'SELECT * FROM sales_orders WHERE tenant_id=? ORDER BY created_at DESC,id DESC',
            tenantId,
          ))
    if (!orders.length) return { salesOrders: [] }
    const lines =
      page || scoped
        ? await repo.all(
            'SELECT * FROM sales_order_lines WHERE tenant_id=? AND sales_order_id IN (SELECT value FROM json_each(?)) ORDER BY id',
            tenantId,
            JSON.stringify(orders.map((row) => row.id)),
          )
        : await repo.all('SELECT * FROM sales_order_lines WHERE tenant_id=? ORDER BY id', tenantId)
    const { byLine, quantities } = await repo.returnData(
      tenantId,
      orders,
      lines,
      undefined,
      Boolean(page || scoped),
    )
    const contexts = scope.isTenantWide
      ? new Map()
      : new Map(
          (
            await repo.all(
              'SELECT sales_order_id,customer_id,conversation_id FROM sales_order_contexts WHERE tenant_id=?',
              tenantId,
            )
          ).map((row) => [row.sales_order_id, row]),
        )
    const shopSources = scope.isTenantWide
      ? new Map()
      : new Map(
          (
            await repo.all(
              'SELECT sales_order_id,shop_id FROM sales_order_shop_sources WHERE tenant_id=?',
              tenantId,
            )
          ).map((row) => [row.sales_order_id, row.shop_id]),
        )
    const linesByOrder = new Map()
    for (const line of lines) {
      const orderLines = linesByOrder.get(line.sales_order_id) ?? []
      orderLines.push(line)
      linesByOrder.set(line.sales_order_id, orderLines)
    }
    const visibleOrderIds = await businessDataScope.visibleOrderIds(
      authorized,
      orders.map((row) => {
        const context = contexts.get(row.id)
        return {
          id: row.id,
          createdBy: row.created_by,
          customerId: context?.customer_id ?? null,
          conversationId: context?.conversation_id ?? null,
          sourceShopId: shopSources.get(row.id) ?? null,
          items: (linesByOrder.get(row.id) ?? []).map((line) => ({ productId: line.sku_id })),
        }
      }),
      scope,
    )
    return {
      ...(page ? { orderMeta: page.meta } : {}),
      salesOrders: orders
        .filter((row) => visibleOrderIds.has(row.id))
        .map((row) => ({
          id: row.id,
          number: row.number,
          warehouseId: row.warehouse_id,
          customerReference: row.customer_reference,
          reference: row.reference,
          note: row.note,
          status:
            row.status === 'fulfilled' &&
            (linesByOrder.get(row.id) ?? []).every(
              (line) => (quantities.get(line.id) ?? 0) === line.quantity,
            )
              ? 'returned'
              : row.status,
          fulfillmentDocumentId: row.fulfillment_document_id,
          createdBy: row.created_by,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
          confirmedAt: row.confirmed_at,
          fulfilledAt: row.fulfilled_at,
          cancelledAt: row.cancelled_at,
          returnedAt: row.returned_at,
          lines: (linesByOrder.get(row.id) ?? []).map((line) => {
            const lineReservations = byLine.get(line.id) ?? []
            const returnedQuantity = quantities.get(line.id) ?? 0
            return {
              id: line.id,
              skuId: line.sku_id,
              sku: line.sku_snapshot,
              name: line.name_snapshot,
              quantity: line.quantity,
              unitPrice: line.unit_price,
              locationId: line.location_id,
              reservationId: lineReservations[0]?.reservation_id ?? null,
              reservationIds: lineReservations.map((item) => item.reservation_id),
              shortageQuantity: line.shortage_quantity,
              customerWarrantyMonths: line.customer_warranty_months,
              customerWarrantyStartedAt: line.customer_warranty_started_at,
              customerWarrantyEndsAt: line.customer_warranty_ends_at,
              customerWarrantyStatus: line.customer_warranty_status,
              returnedQuantity,
              returnableQuantity: line.quantity - returnedQuantity,
            }
          }),
        })),
    }
  }
}
