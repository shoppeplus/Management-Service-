// Khách F1/F2 được xem ngoài hội thoại: khách do nhóm phụ trách và khách của các đơn trong phạm vi.
export function createRelatedCustomers({ all, visibleOrderIds }) {
  return async (actor, scope) => {
    const [profiles, orderRows, lineRows] = await Promise.all([
      all(
        'SELECT customer_id,owner_id FROM customer_profiles WHERE tenant_id=? AND owner_id IS NOT NULL',
        actor.tenantId,
      ),
      all(
        `SELECT s.id,s.created_by AS createdBy,c.customer_id AS customerId,
            c.conversation_id AS conversationId,source.shop_id AS sourceShopId
         FROM sales_order_contexts c
         JOIN sales_orders s ON s.tenant_id=c.tenant_id AND s.id=c.sales_order_id
         LEFT JOIN sales_order_shop_sources source
           ON source.tenant_id=c.tenant_id AND source.sales_order_id=c.sales_order_id
         WHERE c.tenant_id=?`,
        actor.tenantId,
      ),
      all(
        'SELECT sales_order_id AS orderId,sku_id AS productId FROM sales_order_lines WHERE tenant_id=?',
        actor.tenantId,
      ),
    ])
    const itemsByOrder = new Map(orderRows.map((order) => [order.id, []]))
    for (const { orderId, productId } of lineRows) itemsByOrder.get(orderId)?.push({ productId })
    const orders = orderRows.map((order) => ({ ...order, items: itemsByOrder.get(order.id) }))
    const visibleOrders = await visibleOrderIds(actor, orders, scope)
    return new Set([
      ...profiles
        .filter((profile) => scope.userIds.has(profile.owner_id))
        .map((profile) => profile.customer_id),
      ...orders.filter((order) => visibleOrders.has(order.id)).map((order) => order.customerId),
    ])
  }
}
