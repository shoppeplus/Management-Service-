import { ORDER_TRANSITIONS } from '../../lib/operationDomain'
import { assertKeys, cleanText, nonNegativeInteger } from './validation'
import { reject } from '../../lib/operationErrors'
import type { OperationsService, Order } from './types'
import type { DemoContext } from './demoContext'

const orderRequestHash = async (input: unknown) => {
  const bytes = new TextEncoder().encode(JSON.stringify(input))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, '0')).join('')
}
export function demoOrders({
  id,
  stamp,
  mutate,
  audit,
  requireOrder,
  requireCustomer,
  shipmentEvent,
  restock,
}: DemoContext): Pick<
  OperationsService,
  'createOrder' | 'changeOrderStatus' | 'changePaymentStatus'
> {
  return {
    async createOrder(input) {
      const requestHash = input.clientRequestId ? await orderRequestHash(input) : undefined
      return mutate((data, references) => {
        assertKeys(input, [
          'customerId',
          'items',
          'discount',
          'shippingFee',
          'paymentMethod',
          'shippingAddress',
          'recipientName',
          'recipientPhone',
          'note',
          'conversationId',
          'clientRequestId',
        ])
        requireCustomer(references, input.customerId)
        if (
          input.conversationId !== undefined &&
          !references.conversations.some(
            (conversation) =>
              conversation.id === input.conversationId &&
              conversation.customerId === input.customerId,
          )
        )
          reject(
            'Hội thoại không thuộc khách hàng này.',
            'The conversation does not belong to this customer.',
          )
        if (input.clientRequestId !== undefined) {
          cleanText(input.clientRequestId, 1, 100, 'Mã yêu cầu / Request ID')
          const existing = data.orders.find(
            (order) => order.clientRequestId === input.clientRequestId,
          )
          if (existing) {
            if (existing.clientRequestHash !== requestHash)
              reject(
                'Mã yêu cầu đã được sử dụng cho thông tin đơn hàng khác.',
                'Request ID was already used for a different order.',
              )
            return
          }
        }
        if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > 50)
          reject('Chọn từ 1 đến 50 sản phẩm cho đơn hàng.', 'Choose 1–50 products for the order.')
        const selected = new Set<string>()
        const items = input.items.map((line) => {
          assertKeys(line, ['productId', 'quantity'])
          if (selected.has(line.productId))
            reject(
              'Sản phẩm bị trùng trong đơn hàng.',
              'Each product may appear only once in an order.',
            )
          selected.add(line.productId)
          const product =
            data.products.find((item) => item.id === line.productId) ??
            reject('Sản phẩm không tồn tại.', 'Product not found.')
          const quantity = nonNegativeInteger(line.quantity, 'Số lượng / Quantity')
          if (quantity < 1 || quantity > 999)
            reject('Số lượng phải từ 1 đến 999.', 'Quantity must be between 1 and 999.')
          return {
            productId: product.id,
            sku: product.sku,
            name: product.name,
            quantity,
            unitPrice: product.price,
          }
        })
        const subtotal = items.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0)
        const discount = nonNegativeInteger(input.discount, 'Giảm giá / Discount')
        const shippingFee = nonNegativeInteger(input.shippingFee, 'Phí giao hàng / Shipping fee')
        if (discount > subtotal)
          reject(
            'Giảm giá không được vượt quá tiền hàng.',
            'Discount cannot exceed the merchandise subtotal.',
          )
        if (!['cod', 'bank_transfer'].includes(input.paymentMethod))
          reject('Phương thức thanh toán không hợp lệ.', 'Invalid payment method.')
        const recipientPhone = cleanText(input.recipientPhone, 8, 24, 'Số điện thoại / Phone')
        if (
          !/^\+?[\d\s().-]{8,24}$/.test(recipientPhone) ||
          recipientPhone.replace(/\D/g, '').length < 8
        )
          reject('Số điện thoại người nhận không hợp lệ.', 'Invalid recipient phone number.')
        const number =
          Math.max(
            2047,
            ...data.orders.map((order) => Number(order.number.replace(/^SS-/, '')) || 0),
          ) + 1
        const order: Order = {
          id: id('order'),
          number: `SS-${number}`,
          customerId: input.customerId,
          ...(input.conversationId ? { conversationId: input.conversationId } : {}),
          ...(input.clientRequestId ? { clientRequestId: input.clientRequestId } : {}),
          ...(requestHash ? { clientRequestHash: requestHash } : {}),
          items,
          status: 'draft',
          paymentStatus: 'unpaid',
          paymentMethod: input.paymentMethod,
          subtotal,
          discount,
          shippingFee,
          total: subtotal - discount + shippingFee,
          recipientName: cleanText(input.recipientName, 2, 200, 'Tên người nhận / Recipient'),
          recipientPhone,
          shippingAddress: cleanText(input.shippingAddress, 5, 500, 'Địa chỉ / Address'),
          note: cleanText(input.note, 0, 5000, 'Ghi chú / Note'),
          createdAt: stamp(),
          updatedAt: stamp(),
        }
        data.orders.push(order)
        audit(data, references, 'order', order.id, 'order.created', `Tạo bản nháp ${order.number}.`)
      })
    },
    changeOrderStatus(orderId, status) {
      return mutate((data, references) => {
        const order = requireOrder(data, orderId)
        if (!ORDER_TRANSITIONS[order.status]?.includes(status))
          reject(
            'Không thể chuyển trạng thái đơn hàng theo thứ tự này.',
            'This order status transition is not allowed.',
          )
        const previous = order.status
        if (status === 'confirmed') {
          for (const line of order.items) {
            const product = data.products.find((item) => item.id === line.productId)!
            if (product.stock < line.quantity)
              reject(
                `Không đủ tồn kho cho ${product.name}.`,
                `Insufficient stock for ${product.name}.`,
              )
          }
          for (const line of order.items)
            data.products.find((product) => product.id === line.productId)!.stock -= line.quantity
        }
        if (status === 'cancelled' && (previous === 'confirmed' || previous === 'packing')) {
          restock(data, order)
          for (const shipment of data.shipments.filter(
            (item) => item.orderId === order.id && item.status === 'ready',
          )) {
            shipmentEvent(data, shipment.id, 'cancelled', 'Hủy vận đơn Demo do đơn hàng bị hủy.')
            audit(
              data,
              references,
              'shipment',
              shipment.id,
              'shipment.cancelled',
              'Hủy vận đơn trước khi lấy hàng do đơn hàng bị hủy.',
            )
          }
        }
        order.status = status
        order.updatedAt = stamp()
        audit(
          data,
          references,
          'order',
          order.id,
          `order.${status}`,
          `${order.number}: ${previous} → ${status}.`,
        )
      })
    },
    changePaymentStatus(orderId, status) {
      return mutate((data, references) => {
        const order = requireOrder(data, orderId)
        if (
          status === 'paid' &&
          order.paymentStatus === 'unpaid' &&
          !['draft', 'cancelled', 'returned'].includes(order.status)
        )
          order.paymentStatus = 'paid'
        else if (
          status === 'refunded' &&
          order.paymentStatus === 'paid' &&
          ['cancelled', 'returned'].includes(order.status)
        )
          order.paymentStatus = 'refunded'
        else
          reject(
            'Thay đổi thanh toán không hợp lệ. Chỉ hoàn tiền đơn đã trả tiền và đã hủy/hoàn hàng.',
            'Invalid payment transition. Refunds require a paid order that is cancelled or returned.',
          )
        if (status === 'paid') {
          for (const shipment of data.shipments.filter(
            (item) =>
              item.orderId === order.id &&
              ['ready', 'in_transit', 'exception'].includes(item.status),
          ))
            shipment.codAmount = 0
        }
        order.updatedAt = stamp()
        audit(
          data,
          references,
          'order',
          order.id,
          `payment.${status}`,
          `${order.number}: ghi nhận trạng thái thanh toán ${status} trong Demo.`,
        )
      })
    },
  }
}
