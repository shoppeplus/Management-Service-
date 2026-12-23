export type ShipmentStatus =
  'ready' | 'in_transit' | 'delivered' | 'exception' | 'returned' | 'cancelled'

export type CarrierId = 'manual' | 'demo-express' | 'demo-economy'

export interface LogisticsFeeQuoteInput {
  fromProvince: string
  toProvince: string
  weightGrams: number
  codAmountVnd: number
}

export interface LogisticsFeeQuote {
  carrierId: CarrierId
  feeVnd: number
  estimatedDays: number
}

export interface LogisticsCarrierAdapter {
  readonly id: CarrierId
  readonly name: string
  readonly deliveryDays: number
  readonly mode: 'demo' | 'live'
  quoteFee(input: LogisticsFeeQuoteInput): Promise<LogisticsFeeQuote>
  describeStatus(status: ShipmentStatus): string
}

export interface MockCarrier {
  id: CarrierId
  name: string
  deliveryDays: number
  mode: 'demo'
}
