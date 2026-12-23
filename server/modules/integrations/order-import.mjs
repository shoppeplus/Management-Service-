import { createHash } from 'node:crypto'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

const isAllowedId = (value) =>
  (typeof value === 'string' || typeof value === 'number') &&
  /^[A-Za-z0-9._-]{1,128}$/.test(String(value))

const normalizePhone = (value) => String(value ?? '').replace(/\D/g, '')

export async function importTikTokShopOrders({ repository, business, actor, synced, warehouseId }) {
  const warehouse = await repository.findActiveWarehouse(actor.tenantId, warehouseId)
  if (!warehouse) fail(422, 'INVALID_WAREHOUSE', 'Kho đã chọn không tồn tại hoặc đã ngừng.')

  const imported = []
  const skipped = []
  let importedCount = 0
  let skippedCount = 0
  let alreadyImportedCount = 0
  let ignoredStatusCount = 0
  const addSkipped = (orderId, reason) => {
    skippedCount += 1
    if (skipped.length < 100) skipped.push({ orderId, reason })
  }
  const activeStatuses = new Set(['UNPAID', 'ON_HOLD', 'AWAITING_SHIPMENT'])
  for (const order of synced.orders) {
    if (!order || typeof order !== 'object' || Array.isArray(order))
      fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'Chi tiết đơn TikTok Shop không hợp lệ.')
    const externalOrderId = String(order.order_id ?? '')
    if (!isAllowedId(externalOrderId))
      fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về mã đơn không hợp lệ.')
    const existing = await repository.findImportedTikTokShopOrder(
      actor.tenantId,
      synced.shopId,
      externalOrderId,
    )
    if (existing) {
      alreadyImportedCount += 1
      continue
    }

    const status = typeof order.order_status === 'string' ? order.order_status.toUpperCase() : ''
    if (!activeStatuses.has(status)) {
      ignoredStatusCount += 1
      continue
    }
    if (
      !Array.isArray(order.line_items) ||
      order.line_items.length < 1 ||
      order.line_items.length > 50
    ) {
      addSkipped(externalOrderId, 'INVALID_ORDER_LINES')
      continue
    }

    const quantities = new Map()
    let mappingMissing = false
    for (const line of order.line_items) {
      const externalProductId = String(line?.product_id ?? '')
      const externalSkuId = String(line?.sku_id ?? '')
      if (!isAllowedId(externalProductId) || !isAllowedId(externalSkuId)) {
        mappingMissing = true
        break
      }
      const mapping = await repository.findTikTokShopSkuMapping(
        actor.tenantId,
        synced.shopId,
        externalProductId,
        externalSkuId,
      )
      const quantity = Number(line.quantity)
      if (
        !mapping?.internal_sku_id ||
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        quantity > 999
      ) {
        mappingMissing = true
        break
      }
      const combined = (quantities.get(mapping.internal_sku_id) ?? 0) + quantity
      if (combined > 999) {
        mappingMissing = true
        break
      }
      quantities.set(mapping.internal_sku_id, combined)
    }
    if (mappingMissing || quantities.size === 0) {
      addSkipped(externalOrderId, 'PRODUCT_MAPPING_REQUIRED')
      continue
    }

    const recipient = order.recipient_address
    const recipientName =
      typeof recipient?.name === 'string' && recipient.name.trim()
        ? recipient.name.trim().slice(0, 200)
        : ''
    const recipientPhone = String(recipient?.phone_number ?? recipient?.phone ?? '').trim()
    const addressParts = [
      recipient?.full_address,
      recipient?.address_detail,
      recipient?.detail_address,
      recipient?.address_line,
      recipient?.town,
      recipient?.city,
      recipient?.province,
      recipient?.region,
      recipient?.zip_code,
    ].filter((part) => typeof part === 'string' && part.trim())
    const shippingAddress = [...new Set(addressParts.map((part) => part.trim()))]
      .join(', ')
      .slice(0, 500)
    const normalizedPhone = normalizePhone(recipientPhone)
    if (
      recipientName.length < 2 ||
      normalizedPhone.length < 8 ||
      !/^\+?[\d\s().-]{8,24}$/.test(recipientPhone) ||
      shippingAddress.length < 5
    ) {
      addSkipped(externalOrderId, 'RECIPIENT_DETAILS_REQUIRED')
      continue
    }

    const requestId = `ttshop-${createHash('sha256')
      .update(`${actor.tenantId}:${synced.shopId}:${externalOrderId}`)
      .digest('hex')}`
    const existingOrder = await repository.findSalesOrderByRequest(actor.tenantId, requestId)
    if (existingOrder) {
      await repository.recordTikTokShopOrderImport({
        tenantId: actor.tenantId,
        shopId: synced.shopId,
        externalOrderId,
        salesOrderId: existingOrder.sales_order_id,
        importedAt: new Date().toISOString(),
      })
      alreadyImportedCount += 1
      continue
    }

    try {
      const customer =
        (await repository.findCustomerByPhone(actor.tenantId, normalizedPhone)) ??
        (await business.createCustomer(actor, {
          name: recipientName,
          phone: recipientPhone,
          email: '',
          company: '',
          location: '',
        }))
      if (typeof customer?.id !== 'string')
        fail(500, 'TIKTOK_SHOP_CUSTOMER_CREATE_FAILED', 'Không thể tạo hồ sơ khách hàng.')
      const paymentDetails = [
        order.payment_method,
        order.payment_method_name,
        order.payment_info?.payment_method,
      ]
        .filter((value) => typeof value === 'string')
        .join(' ')
      const paymentMethod =
        /(?:\bcod\b|cash[_\s-]*on[_\s-]*delivery|collect[_\s-]*on[_\s-]*delivery)/i.test(
          paymentDetails,
        )
          ? 'cod'
          : 'bank_transfer'
      await business.createOrder(actor, {
        customerId: customer.id,
        sourceShopId: synced.shopId,
        clientRequestId: requestId,
        items: [...quantities].map(([productId, quantity]) => ({ productId, quantity })),
        discount: 0,
        shippingFee: 0,
        paymentMethod,
        shippingAddress,
        recipientName,
        recipientPhone,
        note: `Đơn TikTok Shop ${externalOrderId} · ${status}. Đơn được nhập ở trạng thái nháp; phương thức nội bộ ${paymentMethod} chỉ là gợi ý, cần đối chiếu giá, phí và thanh toán trên sàn trước khi xác nhận.`,
        warehouseId,
      })
      const createdOrder = await repository.findSalesOrderByRequest(actor.tenantId, requestId)
      if (!createdOrder)
        fail(
          500,
          'TIKTOK_SHOP_ORDER_IMPORT_FAILED',
          'Không tìm thấy đơn nháp sau khi nhập TikTok Shop.',
        )
      await repository.recordTikTokShopOrderImport({
        tenantId: actor.tenantId,
        shopId: synced.shopId,
        externalOrderId,
        salesOrderId: createdOrder.sales_order_id,
        importedAt: new Date().toISOString(),
      })
      importedCount += 1
      if (imported.length < 100)
        imported.push({ orderId: externalOrderId, salesOrderId: createdOrder.sales_order_id })
    } catch (error) {
      if (!Number.isInteger(error?.status) || error.status >= 500) throw error
      addSkipped(
        externalOrderId,
        typeof error.code === 'string' ? error.code : 'ORDER_IMPORT_FAILED',
      )
    }
  }

  return {
    shopId: synced.shopId,
    fromTime: synced.fromTime,
    lastSyncedAt: synced.lastSyncedAt,
    imported,
    importedCount,
    alreadyImportedCount,
    ignoredStatusCount,
    skipped,
    skippedCount,
  }
}
