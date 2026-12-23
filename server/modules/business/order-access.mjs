import { fail } from './helpers.mjs'

export function fulfillmentStatus(row) {
  let status = row.fulfillment_status
  if (row.inventory_status === 'cancelled') status = 'cancelled'
  else if (row.inventory_status === 'returned') status = 'returned'
  else if (row.inventory_status === 'confirmed' && status === 'draft') status = 'confirmed'
  else if (
    row.inventory_status === 'fulfilled' &&
    ['draft', 'confirmed', 'packing'].includes(status)
  )
    status = 'shipped'
  return status
}

export function createOrderAccess({
  get,
  all,
  visibleOrderIds,
  getCategoryScope,
  conversationIsInScope,
  ticketIsInScope,
}) {
  const requireOrder = async (actor, id, ops = { get, all }) => {
    const row = await ops.get(
      `SELECT c.*,s.status AS inventory_status,s.fulfillment_document_id,s.number,
          s.created_by,
          source.shop_id AS source_shop_id
       FROM sales_order_contexts c JOIN sales_orders s
         ON s.tenant_id=c.tenant_id AND s.id=c.sales_order_id
       LEFT JOIN sales_order_shop_sources source
         ON source.tenant_id=c.tenant_id AND source.sales_order_id=c.sales_order_id
       WHERE c.tenant_id=? AND c.sales_order_id=?`,
      actor.tenantId,
      id,
    )
    if (!row) fail(404, 'NOT_FOUND', 'Không tìm thấy đơn hàng.')
    const items = await ops.all(
      'SELECT sku_id AS productId FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?',
      actor.tenantId,
      id,
    )
    const visibleOrders = await visibleOrderIds(
      actor,
      [
        {
          id: row.sales_order_id,
          createdBy: row.created_by,
          customerId: row.customer_id,
          conversationId: row.conversation_id,
          sourceShopId: row.source_shop_id,
          items,
        },
      ],
      await getCategoryScope(actor),
    )
    if (!visibleOrders.has(id)) fail(404, 'NOT_FOUND', 'Không tìm thấy đơn hàng.')
    return { ...row, fulfillment_status: fulfillmentStatus(row) }
  }
  const isOrderInScope = async (actor, orderId, scope) => {
    const row = await get(
      `SELECT s.id,s.created_by AS createdBy,c.customer_id AS customerId,
          c.conversation_id AS conversationId,source.shop_id AS sourceShopId
       FROM sales_orders s
       LEFT JOIN sales_order_contexts c
         ON c.tenant_id=s.tenant_id AND c.sales_order_id=s.id
       LEFT JOIN sales_order_shop_sources source
         ON source.tenant_id=c.tenant_id AND source.sales_order_id=c.sales_order_id
       WHERE s.tenant_id=? AND s.id=?`,
      actor.tenantId,
      orderId,
    )
    if (!row) return false
    const items = await all(
      'SELECT sku_id AS productId FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?',
      actor.tenantId,
      orderId,
    )
    return (await visibleOrderIds(actor, [{ ...row, items }], scope)).has(orderId)
  }
  const requireTicketScope = async (actor, ticket) => {
    const scope = await getCategoryScope(actor)
    const orderIds = new Set()
    if (ticket.sales_order_id && (await isOrderInScope(actor, ticket.sales_order_id, scope)))
      orderIds.add(ticket.sales_order_id)
    const conversationIds = new Set()
    if (ticket.conversation_id) {
      const conversation = await get(
        'SELECT * FROM conversations WHERE tenant_id=? AND id=?',
        actor.tenantId,
        ticket.conversation_id,
      )
      if (conversation && (await conversationIsInScope(scope, conversation, actor.tenantId)))
        conversationIds.add(ticket.conversation_id)
    }
    if (
      !ticketIsInScope(
        scope,
        {
          assigneeId: ticket.assignee_id,
          orderId: ticket.sales_order_id,
          conversationId: ticket.conversation_id,
        },
        orderIds,
        conversationIds,
      )
    )
      fail(404, 'NOT_FOUND', 'Không tìm thấy yêu cầu chăm sóc.')
  }
  return { requireOrder, requireTicketScope }
}
