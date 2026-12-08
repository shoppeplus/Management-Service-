import { transaction } from '../../database.mjs'
import { allowed, orderTransitions, fail, text, shipmentTransitions } from './helpers.mjs'

export function createOrderFulfillment({
  requirePermission,
  run,
  stamp,
  audit,
  newId,
  get,
  requireOrder,
  db,
  inventory,
  operationsSnapshot,
}) {
  const changeOrderStatus = (actor, orderId, input) => {
    requirePermission(actor, 'orders.manage')
    allowed(input, ['status'])
    const nextStatus = input.status
    const current = requireOrder(actor, orderId)
    if (!orderTransitions[current.fulfillment_status]?.includes(nextStatus))
      fail(409, 'INVALID_TRANSITION', 'Không thể chuyển trạng thái đơn hàng theo thứ tự này.')
    if (['shipped', 'delivered', 'returned'].includes(nextStatus))
      fail(
        409,
        'SHIPMENT_REQUIRED',
        'Cập nhật trạng thái qua sự kiện vận chuyển hoặc nghiệp vụ trả hàng.',
      )
    transaction(db, () => {
      if (nextStatus === 'confirmed' || nextStatus === 'cancelled') {
        if (current.inventory_status !== nextStatus)
          inventory.executeInTransaction(
            actor,
            nextStatus === 'confirmed' ? 'salesOrder.confirm' : 'salesOrder.cancel',
            { id: orderId },
          )
      }
      run(
        'UPDATE sales_order_contexts SET fulfillment_status=?,updated_at=? WHERE tenant_id=? AND sales_order_id=?',
        nextStatus,
        stamp(),
        actor.tenantId,
        orderId,
      )
      audit(actor, `order.${nextStatus}`, orderId, {
        description: `${current.number}: ${current.fulfillment_status} → ${nextStatus}.`,
      })
    })
    return operationsSnapshot(actor)
  }
  const changePaymentStatus = (actor, orderId, input) => {
    requirePermission(actor, 'orders.manage')
    allowed(input, ['status'])
    const current = requireOrder(actor, orderId)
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
    transaction(db, () => {
      run(
        'UPDATE sales_order_contexts SET payment_status=?,updated_at=? WHERE tenant_id=? AND sales_order_id=?',
        status,
        stamp(),
        actor.tenantId,
        orderId,
      )
      audit(actor, `order.payment.${status}`, orderId, {
        description: `${current.number}: nhân viên ghi nhận ${status}; chưa có xác nhận từ cổng thanh toán.`,
      })
    })
    return operationsSnapshot(actor)
  }
  const createShipment = (actor, input) => {
    requirePermission(actor, 'logistics.manage')
    allowed(input, ['orderId', 'carrierId'])
    const orderId = text(input.orderId, 'ID đơn hàng', 1, 200)
    const order = requireOrder(actor, orderId)
    if (order.fulfillment_status !== 'packing')
      fail(409, 'INVALID_TRANSITION', 'Chỉ tạo vận đơn cho đơn đang đóng gói.')
    if (input.carrierId !== 'manual')
      fail(503, 'CARRIER_NOT_CONNECTED', 'Chưa cấu hình hãng vận chuyển thật; không đặt lấy hàng.')
    const id = newId()
    const timestamp = stamp()
    transaction(db, () => {
      run(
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
      run(
        "INSERT INTO shipment_events(id,tenant_id,shipment_id,status,description,created_at) VALUES(?,?,?,'ready',?,?)",
        newId(),
        actor.tenantId,
        id,
        'Tạo phiếu vận chuyển nội bộ; chưa đặt dịch vụ hãng vận chuyển.',
        timestamp,
      )
      audit(actor, 'shipment.created', id, {
        description: `Tạo phiếu vận chuyển nội bộ cho ${order.number}.`,
      })
    })
    return operationsSnapshot(actor)
  }
  const advanceShipment = (actor, shipmentId, input) => {
    requirePermission(actor, 'logistics.manage')
    allowed(input, ['status', 'description'])
    const current = get(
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
    const order = requireOrder(actor, current.sales_order_id)
    transaction(db, () => {
      if (status === 'in_transit' && order.inventory_status === 'confirmed')
        inventory.executeInTransaction(actor, 'salesOrder.fulfill', { id: order.sales_order_id })
      run(
        'UPDATE shipments SET status=?,updated_at=? WHERE tenant_id=? AND id=?',
        status,
        stamp(),
        actor.tenantId,
        shipmentId,
      )
      run(
        'INSERT INTO shipment_events(id,tenant_id,shipment_id,status,description,created_at) VALUES(?,?,?,?,?,?)',
        newId(),
        actor.tenantId,
        shipmentId,
        status,
        description,
        stamp(),
      )
      const mappedStatus =
        status === 'in_transit'
          ? 'shipped'
          : status === 'delivered'
            ? 'delivered'
            : status === 'returned'
              ? 'returned'
              : null
      if (mappedStatus)
        run(
          'UPDATE sales_order_contexts SET fulfillment_status=?,updated_at=? WHERE tenant_id=? AND sales_order_id=?',
          mappedStatus,
          stamp(),
          actor.tenantId,
          order.sales_order_id,
        )
      audit(actor, `shipment.${status}`, shipmentId, { description })
    })
    return operationsSnapshot(actor)
  }
  return { changeOrderStatus, changePaymentStatus, createShipment, advanceShipment }
}
