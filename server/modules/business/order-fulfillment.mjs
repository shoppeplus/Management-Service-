import { allowed, orderTransitions, fail, text, shipmentTransitions } from './helpers.mjs'
import { addWarrantyMonths } from '../../lib/warranty-dates.mjs'

export function createOrderFulfillment({
  requirePermission,
  stamp,
  newId,
  requireOrder,
  runTransaction,
  inventory,
  operationsSnapshot,
}) {
  const normalizeDeliveredAt = (value) => {
    if (value === undefined || value === null || value === '') return null
    if (
      typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z)?$/.test(value)
    )
      fail(422, 'INVALID_INPUT', 'Ngày giao thực tế phải là ngày ISO hợp lệ.')
    const parsed = new Date(value)
    if (
      !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== value.slice(0, 10) ||
      parsed.getTime() > Date.now()
    )
      fail(422, 'INVALID_INPUT', 'Ngày giao thực tế phải hợp lệ và không ở tương lai.')
    return parsed.toISOString()
  }
  const updateCustomerWarranty = async (tx, actor, orderId, actualDeliveredAt) => {
    const lines = await tx.all(
      'SELECT id,customer_warranty_months FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?',
      actor.tenantId,
      orderId,
    )
    const salesOrder = await tx.get(
      'SELECT fulfillment_document_id FROM sales_orders WHERE tenant_id=? AND id=?',
      actor.tenantId,
      orderId,
    )
    for (const line of lines) {
      if (!line.customer_warranty_months) {
        await tx.run(
          `UPDATE sales_order_lines SET customer_warranty_started_at=NULL,
            customer_warranty_ends_at=NULL,customer_warranty_status='not_applicable'
            WHERE tenant_id=? AND id=?`,
          actor.tenantId,
          line.id,
        )
        continue
      }
      if (!actualDeliveredAt) {
        await tx.run(
          `UPDATE sales_order_lines SET customer_warranty_started_at=NULL,
            customer_warranty_ends_at=NULL,customer_warranty_status='reconciliation_required'
            WHERE tenant_id=? AND id=?`,
          actor.tenantId,
          line.id,
        )
        continue
      }
      const lotWarranty = (
        await tx.get(
          `SELECT MAX(lot.supplier_warranty_ends_at) AS ends_at
           FROM stock_lot_movements movement
           JOIN ledger entry ON entry.tenant_id=movement.tenant_id AND entry.id=movement.ledger_id
           JOIN stock_document_lines document_line
             ON document_line.tenant_id=movement.tenant_id
             AND document_line.document_id=movement.document_id
             AND document_line.sku_id=entry.sku_id
             AND document_line.location_id=entry.location_id
           JOIN reservation_allocations allocation
             ON allocation.tenant_id=document_line.tenant_id
             AND allocation.document_line_id=document_line.id
           JOIN sales_order_line_reservations order_reservation
             ON order_reservation.tenant_id=allocation.tenant_id
             AND order_reservation.reservation_id=allocation.reservation_id
           JOIN stock_lots lot ON lot.tenant_id=movement.tenant_id AND lot.id=movement.lot_id
           WHERE movement.tenant_id=? AND movement.document_id=? AND movement.kind='issue'
             AND order_reservation.sales_order_line_id=?`,
          actor.tenantId,
          salesOrder?.fulfillment_document_id,
          line.id,
        )
      )?.ends_at
      const serialWarranty = (
        await tx.get(
          `SELECT MAX(serial.supplier_warranty_ends_at) AS ends_at
           FROM serial_issues issue
           JOIN serials serial ON serial.tenant_id=issue.tenant_id AND serial.id=issue.serial_id
           WHERE issue.tenant_id=? AND issue.sales_order_line_id=?`,
          actor.tenantId,
          line.id,
        )
      )?.ends_at
      const supplierWarrantyEndsAt = [lotWarranty, serialWarranty]
        .filter((date) => date !== null && date !== undefined)
        .sort()
        .at(-1)
      const calculatedEnd = addWarrantyMonths(actualDeliveredAt, line.customer_warranty_months)
      const endAt =
        supplierWarrantyEndsAt && supplierWarrantyEndsAt > calculatedEnd
          ? supplierWarrantyEndsAt
          : calculatedEnd
      await tx.run(
        `UPDATE sales_order_lines SET customer_warranty_started_at=?,
          customer_warranty_ends_at=?,customer_warranty_status='active'
          WHERE tenant_id=? AND id=?`,
        actualDeliveredAt,
        endAt,
        actor.tenantId,
        line.id,
      )
      await tx.run(
        `UPDATE serial_issues SET warranty_months=?,warranty_ends_at=?
         WHERE tenant_id=? AND sales_order_line_id=?`,
        line.customer_warranty_months,
        endAt,
        actor.tenantId,
        line.id,
      )
    }
  }
  const changeOrderStatus = async (actor, orderId, input) => {
    await requirePermission(actor, 'orders.manage')
    allowed(input, ['status'])
    const nextStatus = input.status
    await runTransaction(async (tx) => {
      const current = await requireOrder(actor, orderId, tx)
      if (!orderTransitions[current.fulfillment_status]?.includes(nextStatus))
        fail(409, 'INVALID_TRANSITION', 'Không thể chuyển trạng thái đơn hàng theo thứ tự này.')
      if (['shipped', 'delivered', 'returned'].includes(nextStatus))
        fail(
          409,
          'SHIPMENT_REQUIRED',
          'Cập nhật trạng thái qua sự kiện vận chuyển hoặc nghiệp vụ trả hàng.',
        )
      if (nextStatus === 'confirmed' || nextStatus === 'cancelled') {
        if (current.inventory_status !== nextStatus)
          await inventory.executeInTransaction(
            actor,
            nextStatus === 'confirmed' ? 'salesOrder.confirm' : 'salesOrder.cancel',
            nextStatus === 'confirmed'
              ? { id: orderId }
              : { id: orderId, reason: 'Hủy đơn từ quản lý đơn hàng' },
          )
      }
      await tx.run(
        'UPDATE sales_order_contexts SET fulfillment_status=?,updated_at=? WHERE tenant_id=? AND sales_order_id=?',
        nextStatus,
        stamp(),
        actor.tenantId,
        orderId,
      )
      await tx.audit(actor, `order.${nextStatus}`, orderId, {
        description: `${current.number}: ${current.fulfillment_status} → ${nextStatus}.`,
      })
    }, actor.tenantId)
    return operationsSnapshot(actor)
  }
  const changePaymentStatus = async (actor, orderId, input) => {
    await requirePermission(actor, 'orders.manage')
    allowed(input, ['status'])
    const current = await requireOrder(actor, orderId)
    const status = input.status
    if (!(
      (status === 'paid' &&
        current.payment_status === 'unpaid' &&
        !['draft', 'cancelled', 'returned'].includes(current.fulfillment_status)) ||
      (status === 'refunded' &&
        current.payment_status === 'paid' &&
        ['cancelled', 'returned'].includes(current.fulfillment_status))
    ))
      fail(409, 'INVALID_TRANSITION', 'Thay đổi trạng thái thanh toán không hợp lệ.')
    await runTransaction(async (tx) => {
      await tx.run(
        'UPDATE sales_order_contexts SET payment_status=?,updated_at=? WHERE tenant_id=? AND sales_order_id=?',
        status,
        stamp(),
        actor.tenantId,
        orderId,
      )
      await tx.audit(actor, `order.payment.${status}`, orderId, {
        description: `${current.number}: nhân viên ghi nhận ${status}; chưa có xác nhận từ cổng thanh toán.`,
      })
    }, actor.tenantId)
    return operationsSnapshot(actor)
  }
  const createShipment = async (actor, input) => {
    await requirePermission(actor, 'logistics.manage')
    allowed(input, ['orderId', 'carrierId'])
    const orderId = text(input.orderId, 'ID đơn hàng', 1, 200)
    await runTransaction(async (tx) => {
      const order = await requireOrder(actor, orderId, tx)
      if (order.fulfillment_status !== 'packing')
        fail(409, 'INVALID_TRANSITION', 'Chỉ tạo vận đơn cho đơn đang đóng gói.')
      if (input.carrierId !== 'manual')
        fail(
          503,
          'CARRIER_NOT_CONNECTED',
          'Chưa cấu hình hãng vận chuyển thật; không đặt lấy hàng.',
        )
      const id = newId()
      const timestamp = stamp()
      await tx.run(
        `INSERT INTO shipments(
          id,tenant_id,sales_order_id,carrier_id,carrier_name,tracking_number,status,
          created_at,updated_at
        ) VALUES(?,?,?,'manual','Vận chuyển thủ công',?,'ready',?,?)`,
        id,
        actor.tenantId,
        orderId,
        `SHIP-${id.slice(0, 8).toUpperCase()}`,
        timestamp,
        timestamp,
      )
      await tx.run(
        "INSERT INTO shipment_events(id,tenant_id,shipment_id,status,description,created_at) VALUES(?,?,?,'ready',?,?)",
        newId(),
        actor.tenantId,
        id,
        'Tạo phiếu vận chuyển nội bộ; chưa đặt dịch vụ hãng vận chuyển.',
        timestamp,
      )
      await tx.audit(actor, 'shipment.created', id, {
        description: `Tạo phiếu vận chuyển nội bộ cho ${order.number}.`,
      })
    }, actor.tenantId)
    return operationsSnapshot(actor)
  }
  const advanceShipment = async (actor, shipmentId, input) => {
    await requirePermission(actor, 'logistics.manage')
    allowed(input, ['status', 'description', 'actualDeliveredAt'])
    await runTransaction(async (tx) => {
      const current = await tx.get(
        'SELECT * FROM shipments WHERE tenant_id=? AND id=?',
        actor.tenantId,
        shipmentId,
      )
      if (!current) fail(404, 'NOT_FOUND', 'Không tìm thấy vận đơn.')
      const status = input.status
      if (!shipmentTransitions[current.status]?.includes(status))
        fail(409, 'INVALID_TRANSITION', 'Không thể chuyển trạng thái vận đơn theo thứ tự này.')
      const description = text(
        input.description ?? `Cập nhật vận chuyển nội bộ: ${status}.`,
        'Diễn giải',
        1,
        2000,
      )
      const actualDeliveredAt = normalizeDeliveredAt(input.actualDeliveredAt)
      if (actualDeliveredAt && status !== 'delivered')
        fail(422, 'INVALID_INPUT', 'Chỉ sự kiện Đã giao mới nhận ngày giao thực tế.')
      const order = await requireOrder(actor, current.sales_order_id, tx)
      await tx.run(
        'UPDATE shipments SET status=?,updated_at=? WHERE tenant_id=? AND id=?',
        status,
        stamp(),
        actor.tenantId,
        shipmentId,
      )
      await tx.run(
        'INSERT INTO shipment_events(id,tenant_id,shipment_id,status,description,created_at,actual_delivered_at) VALUES(?,?,?,?,?,?,?)',
        newId(),
        actor.tenantId,
        shipmentId,
        status,
        description,
        stamp(),
        status === 'delivered' ? actualDeliveredAt : null,
      )
      if (status === 'in_transit' && order.inventory_status === 'confirmed')
        await inventory.executeInTransaction(actor, 'salesOrder.fulfill', {
          id: order.sales_order_id,
        })
      const mappedStatus =
        status === 'in_transit'
          ? 'shipped'
          : status === 'delivered'
            ? 'delivered'
            : status === 'returned'
              ? 'returned'
              : null
      if (mappedStatus)
        await tx.run(
          'UPDATE sales_order_contexts SET fulfillment_status=?,updated_at=? WHERE tenant_id=? AND sales_order_id=?',
          mappedStatus,
          stamp(),
          actor.tenantId,
          order.sales_order_id,
        )
      if (status === 'delivered')
        await updateCustomerWarranty(tx, actor, order.sales_order_id, actualDeliveredAt)
      await tx.audit(actor, `shipment.${status}`, shipmentId, { description })
    }, actor.tenantId)
    return operationsSnapshot(actor)
  }
  return { changeOrderStatus, changePaymentStatus, createShipment, advanceShipment }
}
