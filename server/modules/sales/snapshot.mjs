export function createSalesSnapshot({ repo, businessDataScope, authorize, tenant }) {
  return function snapshot(actor) {
    const authorized = authorize(actor)
    const tenantId = tenant(authorized)
    const orders = repo.all(
      'SELECT * FROM sales_orders WHERE tenant_id=? ORDER BY created_at DESC,id DESC',
      tenantId,
    )
    const lines = repo.all(
      'SELECT * FROM sales_order_lines WHERE tenant_id=? ORDER BY id',
      tenantId,
    )
    const reservations = repo.all(
      'SELECT * FROM sales_order_line_reservations WHERE tenant_id=?',
      tenantId,
    )
    const contexts = new Map(
      repo
        .all(
          'SELECT sales_order_id,customer_id,conversation_id FROM sales_order_contexts WHERE tenant_id=?',
          tenantId,
        )
        .map((row) => [row.sales_order_id, row]),
    )
    const shopSources = new Map(
      repo
        .all(
          'SELECT sales_order_id,shop_id FROM sales_order_shop_sources WHERE tenant_id=?',
          tenantId,
        )
        .map((row) => [row.sales_order_id, row.shop_id]),
    )
    const linesByOrder = new Map()
    for (const line of lines) {
      const orderLines = linesByOrder.get(line.sales_order_id) ?? []
      orderLines.push(line)
      linesByOrder.set(line.sales_order_id, orderLines)
    }
    const visibleOrderIds = businessDataScope.visibleOrderIds(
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
    )
    return {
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
            lines
              .filter((line) => line.sales_order_id === row.id)
              .every((line) => repo.returnedLineQuantity(tenantId, line.id) === line.quantity)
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
          lines: lines
            .filter((line) => line.sales_order_id === row.id)
            .map((line) => {
              const lineReservations = reservations.filter(
                (item) => item.sales_order_line_id === line.id,
              )
              const returnedQuantity = repo.returnedLineQuantity(tenantId, line.id)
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
