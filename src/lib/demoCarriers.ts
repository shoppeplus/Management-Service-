import type { CarrierId, ShipmentStatus } from '../types/logistics'
import type { LogisticsCarrierAdapter, MockCarrier } from '../types/logistics'

export const CARRIERS: MockCarrier[] = [
  { id: 'demo-express', name: 'Demo Express', deliveryDays: 1, mode: 'demo' },
  { id: 'demo-economy', name: 'Demo Economy', deliveryDays: 3, mode: 'demo' },
]

export const getCarrier = (id: CarrierId) => CARRIERS.find((carrier) => carrier.id === id)

export const trackingDescription = (status: ShipmentStatus) =>
  ({
    ready: 'Vận đơn Demo đã tạo, chờ đơn vị vận chuyển mô phỏng lấy hàng.',
    in_transit: 'Đơn vị vận chuyển mô phỏng đã nhận hàng và đang giao.',
    delivered: 'Mô phỏng giao hàng thành công.',
    exception: 'Mô phỏng sự cố giao hàng, cần liên hệ khách hàng.',
    returned: 'Mô phỏng hoàn hàng về kho.',
    cancelled: 'Vận đơn Demo đã hủy trước khi lấy hàng.',
  })[status]

export const createDemoCarrierAdapter = (carrier: MockCarrier): LogisticsCarrierAdapter => ({
  id: carrier.id,
  name: carrier.name,
  deliveryDays: carrier.deliveryDays,
  mode: carrier.mode,
  async quoteFee({ weightGrams }) {
    const baseFee = carrier.id === 'demo-express' ? 35000 : 22000
    const extraKg = Math.max(0, Math.ceil((weightGrams - 500) / 500))
    return {
      carrierId: carrier.id,
      feeVnd: baseFee + extraKg * 5000,
      estimatedDays: carrier.deliveryDays,
    }
  },
  describeStatus: trackingDescription,
})
