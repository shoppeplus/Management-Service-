import { getCarrier, trackingDescription, createDemoCarrierAdapter } from '../../lib/demoCarriers'
import { SHIPMENT_TRANSITIONS } from '../../lib/operationDomain'
import { assertKeys, cleanText } from './validation'
import { reject } from '../../lib/operationErrors'
import type { OperationsService } from './types'
import type { DemoContext } from './demoContext'

export function demoShipments({
  id,
  stamp,
  now,
  mutate,
  audit,
  requireOrder,
  shipmentEvent,
  restock,
}: DemoContext): Pick<OperationsService, 'createShipment' | 'advanceShipment'> {
  return {
    createShipment(input) {
      return mutate((data, references) => {
        assertKeys(input, ['orderId', 'carrierId'])
        const order = requireOrder(data, input.orderId)
        if (order.status !== 'packing')
          reject(
            'Chỉ tạo vận đơn cho đơn đang đóng gói.',
            'Shipments can only be created for orders being packed.',
          )
        if (
          data.shipments.some(
            (shipment) => shipment.orderId === order.id && shipment.status !== 'cancelled',
          )
        )
          reject(
            'Đơn hàng đã có vận đơn chưa hủy.',
            'This order already has a shipment that is not cancelled.',
          )
        const carrierConfig =
          getCarrier(input.carrierId) ??
          reject('Đơn vị vận chuyển không hợp lệ.', 'Invalid carrier.')
        const carrier = createDemoCarrierAdapter(carrierConfig)
        const shipmentId = id('shipment')
        data.shipments.push({
          id: shipmentId,
          orderId: order.id,
          trackingNumber: `DEMO-${order.number}-${data.shipments.length + 1}`,
          carrierId: carrier.id,
          status: 'ready',
          shippingFee: order.shippingFee,
          codAmount:
            order.paymentMethod === 'cod' && order.paymentStatus === 'unpaid' ? order.total : 0,
          estimatedDeliveryAt: new Date(
            now().getTime() + carrier.deliveryDays * 86400000,
          ).toISOString(),
          events: [
            {
              id: id('tracking'),
              status: 'ready',
              description: carrier.describeStatus('ready'),
              createdAt: stamp(),
            },
          ],
          createdAt: stamp(),
          updatedAt: stamp(),
        })
        audit(
          data,
          references,
          'shipment',
          shipmentId,
          'shipment.created',
          `Tạo vận đơn mô phỏng cho ${order.number} qua ${carrier.name}.`,
        )
      })
    },
    advanceShipment(shipmentId, status, description, actualDeliveredAt) {
      return mutate((data, references) => {
        const shipment =
          data.shipments.find((item) => item.id === shipmentId) ??
          reject('Không tìm thấy vận đơn.', 'Shipment not found.')
        if (!SHIPMENT_TRANSITIONS[shipment.status]?.includes(status))
          reject(
            'Không thể chuyển trạng thái vận đơn theo thứ tự này.',
            'This shipment status transition is not allowed.',
          )
        if (description !== undefined && typeof description !== 'string')
          reject('Diễn giải vận chuyển không hợp lệ.', 'Invalid shipment description.')
        const text =
          description === undefined || description.trim() === ''
            ? ['exception', 'returned'].includes(status)
              ? reject(
                  'Nhập lý do sự cố hoặc hoàn hàng.',
                  'Enter a reason for the delivery exception or return.',
                )
              : trackingDescription(status)
            : cleanText(description, 1, 2000, 'Diễn giải / Description')
        if (actualDeliveredAt !== undefined && status !== 'delivered')
          reject(
            'Ngày giao thực tế chỉ được nhập cho sự kiện đã giao.',
            'Actual delivery date is only valid for delivered events.',
          )
        const order = requireOrder(data, shipment.orderId)
        shipmentEvent(data, shipment.id, status, text, actualDeliveredAt)
        if (status === 'in_transit') order.status = 'shipped'
        if (status === 'delivered') {
          order.status = 'delivered'
          if (order.paymentMethod === 'cod' && order.paymentStatus === 'unpaid')
            order.paymentStatus = 'paid'
        }
        if (status === 'returned') {
          order.status = 'returned'
          restock(data, order)
        }
        order.updatedAt = stamp()
        audit(
          data,
          references,
          'shipment',
          shipment.id,
          `shipment.${status}`,
          `${shipment.trackingNumber}: ${text}`,
        )
        if (status !== 'cancelled' && status !== 'exception')
          audit(
            data,
            references,
            'order',
            order.id,
            `order.${order.status}`,
            `${order.number}: đồng bộ trạng thái từ vận đơn Demo.`,
          )
      })
    },
  }
}
