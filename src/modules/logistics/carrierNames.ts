import { CARRIERS } from './service'
import type { CarrierId } from '../operations/types'

export const carrierNames = Object.fromEntries(
  CARRIERS.map((carrier) => [carrier.id, carrier.name]),
) as Partial<Record<CarrierId, string>>
carrierNames.manual = 'Vận chuyển thủ công'
