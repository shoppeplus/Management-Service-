import { createHash } from 'node:crypto'
import { transaction } from '../../database.mjs'
import { allowed, text, fail, integer } from './helpers.mjs'

export function createOrderCreate({
  requirePermission,
  get,
  getCategoryScope,
  run,
  stamp,
  audit,
  customerById,
  requireConversationScope,
  requireProductScope,
  operationsSnapshot,
  db,
  inventory,
}) {
  const createOrder = (actor, input) => {
    requirePermission(actor, 'orders.manage')
    allowed(input, [
      'customerId',
      'conversationId',
      'sourceShopId',
      'clientRequestId',
      'items',
      'discount',
      'shippingFee',
      'paymentMethod',
      'shippingAddress',
      'recipientName',
      'recipientPhone',
      'note',
      'warehouseId',
    ])
    const customer = customerById(actor, text(input.customerId, 'ID khách hàng', 1, 200))
    const conversationId =
      input.conversationId === undefined || input.conversationId === null
        ? null
        : text(input.conversationId, 'ID hội thoại', 1, 200)
    const conversation = conversationId
      ? get(
          'SELECT * FROM conversations WHERE tenant_id=? AND id=? AND customer_id=?',
          actor.tenantId,
          conversationId,
          customer.id,
        )
      : null
    if (conversationId && !conversation)
      fail(422, 'INVALID_INPUT', 'Hội thoại không thuộc khách hàng đã chọn.')
    if (conversation) requireConversationScope(actor, conversation)
    const sourceShopId =
      input.sourceShopId === undefined || input.sourceShopId === null
        ? conversation?.channel === 'tiktok'
          ? conversation.shop_id
          : null
        : text(input.sourceShopId, 'TikTok Shop ID', 1, 200)
    const orderScope = getCategoryScope(actor)
    if (conversation?.channel === 'tiktok' && !sourceShopId)
      fail(404, 'NOT_FOUND', 'Hội thoại TikTok chưa được liên kết với Shop.')
    if (sourceShopId) {
      if (
        !get(
          'SELECT shop_id FROM tiktokshop_shop_registry WHERE tenant_id=? AND shop_id=?',
          actor.tenantId,
          sourceShopId,
        )
      )
        fail(404, 'NOT_FOUND', 'Không tìm thấy TikTok Shop nguồn của đơn hàng.')
      if (
        !get(
          'SELECT shop_id FROM tiktokshop_accounts WHERE tenant_id=? AND shop_id=?',
          actor.tenantId,
          sourceShopId,
        )
      )
        fail(404, 'NOT_FOUND', 'TikTok Shop nguồn của đơn hàng đã ngắt kết nối.')
      if (!orderScope.isTenantWide && !orderScope.shopIds.has(sourceShopId))
        fail(404, 'NOT_FOUND', 'Đơn hàng không thuộc Shop được giao.')
      if (conversation?.channel === 'tiktok' && sourceShopId !== conversation.shop_id)
        fail(422, 'INVALID_INPUT', 'TikTok Shop nguồn không khớp với hội thoại.')
    }
    const clientRequestId =
      input.clientRequestId === undefined ? null : text(input.clientRequestId, 'Mã yêu cầu', 1, 100)
    const requestHash = createHash('sha256').update(JSON.stringify(input)).digest('hex')
    if (clientRequestId) {
      const existing = get(
        'SELECT client_request_hash FROM sales_order_contexts WHERE tenant_id=? AND client_request_id=?',
        actor.tenantId,
        clientRequestId,
      )
      if (existing) {
        if (existing.client_request_hash !== requestHash)
          fail(409, 'IDEMPOTENCY_CONFLICT', 'Mã yêu cầu đã dùng cho đơn hàng khác.')
        return operationsSnapshot(actor)
      }
    }
    if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 50)
      fail(422, 'INVALID_INPUT', 'Đơn hàng cần từ 1 đến 50 dòng sản phẩm.')
    const seen = new Set()
    let subtotal = 0n
    const items = input.items.map((line) => {
      allowed(line, ['productId', 'quantity', 'customerWarrantyMonths'])
      const productId = text(line.productId, 'SKU', 1, 200)
      if (seen.has(productId)) fail(422, 'DUPLICATE_LINE', 'SKU bị lặp trong đơn hàng.')
      seen.add(productId)
      const sku = get(
        'SELECT id,price,warranty_months FROM inventory_skus WHERE tenant_id=? AND id=? AND active=1 AND price_known=1',
        actor.tenantId,
        productId,
      )
      if (!sku) fail(404, 'NOT_FOUND', 'Sản phẩm không tồn tại hoặc chưa có giá bán.')
      requireProductScope(actor, productId, sourceShopId, orderScope)
      const quantity = integer(line.quantity, 'Số lượng', 1, 999)
      const customerWarrantyMonths =
        line.customerWarrantyMonths === undefined
          ? sku.warranty_months
          : line.customerWarrantyMonths === null
            ? null
            : integer(line.customerWarrantyMonths, 'Tháng bảo hành khách hàng', 0, 1200)
      subtotal += BigInt(quantity) * BigInt(integer(sku.price, 'Giá bán'))
      if (subtotal > BigInt(Number.MAX_SAFE_INTEGER))
        fail(422, 'AMOUNT_OVERFLOW', 'Tiền hàng vượt giới hạn số nguyên an toàn.')
      return { skuId: productId, quantity, customerWarrantyMonths }
    })
    const discount = integer(input.discount, 'Giảm giá')
    const shippingFee = integer(input.shippingFee, 'Phí giao hàng')
    if (BigInt(discount) > subtotal)
      fail(422, 'INVALID_INPUT', 'Giảm giá không được vượt quá tiền hàng.')
    if (subtotal - BigInt(discount) + BigInt(shippingFee) > BigInt(Number.MAX_SAFE_INTEGER))
      fail(422, 'AMOUNT_OVERFLOW', 'Tổng đơn hàng vượt giới hạn số nguyên an toàn.')
    if (!['cod', 'bank_transfer'].includes(input.paymentMethod))
      fail(422, 'INVALID_INPUT', 'Phương thức thanh toán không hợp lệ.')
    const recipientName = text(input.recipientName, 'Tên người nhận', 2, 200)
    const recipientPhone = text(input.recipientPhone, 'Số điện thoại', 8, 24)
    if (
      !/^\+?[\d\s().-]{8,24}$/.test(recipientPhone) ||
      recipientPhone.replace(/\D/g, '').length < 8
    )
      fail(422, 'INVALID_INPUT', 'Số điện thoại người nhận không hợp lệ.')
    const shippingAddress = text(input.shippingAddress, 'Địa chỉ giao hàng', 5, 500)
    const note = text(input.note ?? '', 'Ghi chú', 0, 5000)
    const warehouseId = text(input.warehouseId, 'Kho xuất', 1, 200)
    const warehouse = get(
      'SELECT id FROM warehouses WHERE tenant_id=? AND id=? AND active=1',
      actor.tenantId,
      warehouseId,
    )
    if (!warehouse) fail(404, 'NOT_FOUND', 'Kho không tồn tại hoặc đã ngừng hoạt động.')
    transaction(db, () => {
      const result = inventory.executeInTransaction(actor, 'salesOrder.create', {
        warehouseId,
        customerReference: `${customer.name} (${customer.id})`,
        reference: conversationId ? `conversation:${conversationId}` : '',
        note,
        lines: items,
      })
      const id = result.id
      run(
        `INSERT INTO sales_order_contexts(
          tenant_id,sales_order_id,customer_id,conversation_id,client_request_id,
          client_request_hash,payment_method,payment_status,fulfillment_status,discount,
          shipping_fee,recipient_name,recipient_phone,shipping_address,created_at,updated_at
        ) VALUES(?,?,?,?,?,?,?,'unpaid','draft',?,?,?,?,?,?,?)`,
        actor.tenantId,
        id,
        customer.id,
        conversationId,
        clientRequestId,
        clientRequestId ? requestHash : null,
        input.paymentMethod,
        discount,
        shippingFee,
        recipientName,
        recipientPhone,
        shippingAddress,
        stamp(),
        stamp(),
      )
      if (sourceShopId)
        run(
          `INSERT INTO sales_order_shop_sources(tenant_id,sales_order_id,shop_id,created_at)
           VALUES(?,?,?,?)`,
          actor.tenantId,
          id,
          sourceShopId,
          stamp(),
        )
      audit(actor, 'order.created', id, { description: `Tạo bản nháp ${result.number}.` })
    })
    return operationsSnapshot(actor)
  }
  return { createOrder }
}
