import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { productShopLinksAsync } from '../../lib/product-shop-links.mjs'
import { fulfillmentStatus } from './order-access.mjs'
import { parse } from './helpers.mjs'

export function createOperationsSnapshot({
  asyncDb,
  db,
  requirePermission,
  getCategoryScope,
  stamp,
  all,
  isProductInScope,
  visibleOrderIds,
  ticketIsInScope,
  inboxSnapshot,
  tenantClassificationSettings,
  customerClassificationView,
  inventory,
}) {
  const dbHandle = asyncDb ?? createAsyncDatabase(db)
  const operationsSnapshot = async (actor) => {
    await requirePermission(actor, 'operations.read')
    const scope = await getCategoryScope(actor)
    const [
      inbox,
      { newCustomerWindowDays },
      warehouse,
      referencedRows,
      linkedProducts,
      profileRows,
      details,
      shipmentRows,
      ticketCustomerRows,
      ticketRows,
      auditRows,
    ] = await Promise.all([
      inboxSnapshot(actor, null, scope, true),
      tenantClassificationSettings(actor.tenantId),
      inventory.snapshot(actor),
      all(
        'SELECT DISTINCT l.sku_id FROM sales_order_lines l JOIN sales_order_contexts c ON c.tenant_id=l.tenant_id AND c.sales_order_id=l.sales_order_id WHERE l.tenant_id=?',
        actor.tenantId,
      ),
      productShopLinksAsync(dbHandle, actor.tenantId),
      all(
        `SELECT p.*,c.name FROM customer_profiles p
         JOIN customers c ON c.tenant_id=p.tenant_id AND c.id=p.customer_id
         WHERE p.tenant_id=? ORDER BY c.name,c.id`,
        actor.tenantId,
      ),
      all(
        `SELECT c.*,s.number,s.warehouse_id,s.customer_reference,s.reference,s.note,
            s.status AS inventory_status,s.created_by,s.created_at AS order_created_at,
            s.updated_at AS order_updated_at,source.shop_id AS source_shop_id
         FROM sales_order_contexts c
         JOIN sales_orders s ON s.tenant_id=c.tenant_id AND s.id=c.sales_order_id
         LEFT JOIN sales_order_shop_sources source
           ON source.tenant_id=c.tenant_id AND source.sales_order_id=c.sales_order_id
         WHERE c.tenant_id=? ORDER BY s.created_at DESC,s.id DESC`,
        actor.tenantId,
      ),
      all(
        'SELECT * FROM shipments WHERE tenant_id=? ORDER BY created_at DESC,id DESC',
        actor.tenantId,
      ),
      all(
        `SELECT DISTINCT c.id,c.name,c.phone FROM customers c
         JOIN tickets t ON t.tenant_id=c.tenant_id AND t.customer_id=c.id
         WHERE c.tenant_id=?`,
        actor.tenantId,
      ),
      all(
        'SELECT * FROM tickets WHERE tenant_id=? ORDER BY created_at DESC,id DESC',
        actor.tenantId,
      ),
      all(
        `SELECT id,entity_id AS entityId,action,details_json,created_at AS createdAt,actor_id AS actorId
         FROM audit_events WHERE tenant_id=? AND action GLOB 'customer.*'
            OR tenant_id=? AND action GLOB 'order.*'
            OR tenant_id=? AND action GLOB 'shipment.*'
            OR tenant_id=? AND action GLOB 'ticket.*'
         ORDER BY created_at DESC,id DESC LIMIT 1000`,
        actor.tenantId,
        actor.tenantId,
        actor.tenantId,
        actor.tenantId,
      ),
    ])
    const snapshotAt = stamp()
    const referencedSkuIds = new Set(referencedRows.map((row) => row.sku_id))
    const products = warehouse.skus
      .filter((sku) => (sku.priceKnown || referencedSkuIds.has(sku.id)) && sku.price !== undefined)
      .map((sku) => {
        const availableStock = warehouse.balances
          .filter((balance) => balance.skuId === sku.id)
          .reduce((sum, balance) => sum + balance.available, 0)
        const wholeStock = Number.isFinite(availableStock) ? Math.trunc(availableStock) : 0
        return {
          id: sku.id,
          sku: sku.sku,
          name: sku.name,
          price: sku.price ?? 0,
          active: Boolean(sku.active),
          stock: Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, wholeStock)),
          ...(sku.metadata?.imageUrl ? { imageUrl: sku.metadata.imageUrl } : {}),
          ...(sku.metadata?.description ? { description: sku.metadata.description } : {}),
          ...(sku.unit ? { unit: sku.unit } : {}),
          ...(sku.category ? { category: sku.category } : {}),
          ...(sku.subCategory ? { subCategory: sku.subCategory } : {}),
        }
      })
    const profiles = await Promise.all(
      profileRows.map(async (row) => ({
        customerId: row.customer_id,
        ...customerClassificationView(row, newCustomerWindowDays, snapshotAt),
        status: row.status,
        ownerId: row.owner_id,
        source: row.source === 'facebook_messenger' ? 'messenger' : row.source,
        tags: parse(row.tags_json),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        notes: await all(
          'SELECT id,text,author_id AS authorId,created_at AS createdAt FROM customer_notes WHERE tenant_id=? AND customer_id=? ORDER BY created_at,id',
          actor.tenantId,
          row.customer_id,
        ),
      })),
    )
    const orders = await Promise.all(
      details.map(async (row) => {
        const lines = await all(
          'SELECT id,sku_id AS productId,sku_snapshot AS sku,name_snapshot AS name,quantity,unit_price AS unitPrice FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=? ORDER BY id',
          actor.tenantId,
          row.sales_order_id,
        )
        const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0)
        const status = fulfillmentStatus(row)
        return {
          id: row.sales_order_id,
          number: row.number,
          customerId: row.customer_id,
          ...(row.source_shop_id ? { sourceShopId: row.source_shop_id } : {}),
          ...(row.conversation_id ? { conversationId: row.conversation_id } : {}),
          createdBy: row.created_by,
          ...(row.client_request_id ? { clientRequestId: row.client_request_id } : {}),
          items: lines,
          status,
          paymentStatus: row.payment_status,
          paymentMethod: row.payment_method,
          subtotal,
          discount: row.discount,
          shippingFee: row.shipping_fee,
          total: subtotal - row.discount + row.shipping_fee,
          shippingAddress: row.shipping_address,
          recipientName: row.recipient_name,
          recipientPhone: row.recipient_phone,
          note: row.note,
          createdAt: row.order_created_at,
          updatedAt: row.order_updated_at,
        }
      }),
    )
    const shipments = await Promise.all(
      shipmentRows.map(async (row) => ({
        id: row.id,
        trackingNumber: row.tracking_number,
        orderId: row.sales_order_id,
        carrierId: row.carrier_id,
        status: row.status,
        shippingFee: orders.find((order) => order.id === row.sales_order_id)?.shippingFee ?? 0,
        codAmount: (() => {
          const order = orders.find((item) => item.id === row.sales_order_id)
          return order?.paymentMethod === 'cod' && order.paymentStatus === 'unpaid'
            ? order.total
            : 0
        })(),
        estimatedDeliveryAt: row.estimated_delivery_at ?? row.created_at,
        events: await all(
          'SELECT id,status,description,created_at AS createdAt,actual_delivered_at AS actualDeliveredAt FROM shipment_events WHERE tenant_id=? AND shipment_id=? ORDER BY created_at,id',
          actor.tenantId,
          row.id,
        ),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    )
    const ticketCustomers = new Map(
      ticketCustomerRows.map((customer) => [
        customer.id,
        { id: customer.id, name: customer.name, phone: customer.phone },
      ]),
    )
    const tickets = await Promise.all(
      ticketRows.map(async (row) => ({
        id: row.id,
        number: row.number,
        customerId: row.customer_id,
        ...(ticketCustomers.has(row.customer_id)
          ? { customer: ticketCustomers.get(row.customer_id) }
          : {}),
        orderId: row.sales_order_id,
        conversationId: row.conversation_id,
        subject: row.subject,
        description: row.description,
        category: row.category,
        status: row.status,
        priority: row.priority,
        assigneeId: row.assignee_id,
        dueAt: row.due_at,
        resolution: row.resolution,
        comments: await all(
          'SELECT id,text,author_id AS authorId,created_at AS createdAt FROM ticket_comments WHERE tenant_id=? AND ticket_id=? ORDER BY created_at,id',
          actor.tenantId,
          row.id,
        ),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        resolvedAt: row.resolved_at,
      })),
    )
    const auditEvents = auditRows.map((row) => ({
      id: row.id,
      entity: row.action.split('.')[0],
      entityId: row.entityId,
      action: row.action,
      description: parse(row.details_json, {}).description ?? row.action,
      createdAt: row.createdAt,
      actorId: row.actorId,
    }))
    if (scope.isTenantWide) {
      const tenantEntities = {
        customer: new Set([
          ...inbox.customers.map((customer) => customer.id),
          ...profiles.map((profile) => profile.customerId),
        ]),
        order: new Set(orders.map((order) => order.id)),
        shipment: new Set(shipments.map((shipment) => shipment.id)),
        ticket: new Set(tickets.map((ticket) => ticket.id)),
      }
      return {
        schemaVersion: 1,
        newCustomerWindowDays,
        customerProfiles: profiles,
        products,
        orders,
        shipments,
        tickets,
        auditEvents: auditEvents.filter((event) =>
          tenantEntities[event.entity]?.has(event.entityId),
        ),
      }
    }
    const scopedProducts = products.filter((product) =>
      isProductInScope(scope, product, linkedProducts.get(product.id) ?? new Set()),
    )
    const conversationIds = new Set(inbox.conversations.map((conversation) => conversation.id))
    const visibleOrders = await visibleOrderIds(actor, orders, scope)
    const scopedOrders = orders
      .filter((order) => visibleOrders.has(order.id))
      .map(({ conversationId, ...order }) =>
        conversationIds.has(conversationId) ? { ...order, conversationId } : order,
      )
    const orderIds = new Set(scopedOrders.map((order) => order.id))
    // Client từ chối toàn bộ snapshot nếu có khách nằm ngoài inbox, nên chỉ dùng một tập khách.
    const customerIds = new Set(inbox.customers.map((customer) => customer.id))
    const scopedTickets = tickets
      .filter((ticket) => ticketIsInScope(scope, ticket, orderIds, conversationIds))
      .map((ticket) => ({
        ...ticket,
        orderId: orderIds.has(ticket.orderId) ? ticket.orderId : null,
        conversationId: conversationIds.has(ticket.conversationId) ? ticket.conversationId : null,
      }))
    const scopedShipments = shipments.filter((shipment) => orderIds.has(shipment.orderId))
    const shipmentIds = new Set(scopedShipments.map((shipment) => shipment.id))
    const scopedTicketIds = new Set(scopedTickets.map((ticket) => ticket.id))
    return {
      schemaVersion: 1,
      newCustomerWindowDays,
      customerProfiles: profiles.filter((profile) => customerIds.has(profile.customerId)),
      products: scopedProducts,
      orders: scopedOrders,
      shipments: scopedShipments,
      tickets: scopedTickets,
      auditEvents: auditEvents.filter((event) => {
        if (event.entity === 'order') return orderIds.has(event.entityId)
        if (event.entity === 'ticket') return scopedTicketIds.has(event.entityId)
        if (event.entity === 'shipment') return shipmentIds.has(event.entityId)
        return customerIds.has(event.entityId)
      }),
    }
  }
  return { operationsSnapshot }
}
