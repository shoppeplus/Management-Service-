import { describe, expect, it } from 'vitest'
import { CARRIERS, createDemoCarrierAdapter, getCarrier, trackingDescription } from './service'

describe('logistics carrier adapter', () => {
  it('quotes integer VND shipping fees and describes shipment statuses', async () => {
    const express = getCarrier('demo-express')
    expect(express).toBeDefined()
    const adapter = createDemoCarrierAdapter(express!)
    const quote = await adapter.quoteFee({
      fromProvince: 'Hà Nội',
      toProvince: 'TP.HCM',
      weightGrams: 1200,
      codAmountVnd: 250000,
    })
    expect(Number.isInteger(quote.feeVnd)).toBe(true)
    expect(quote.feeVnd).toBe(45000)
    expect(quote.estimatedDays).toBe(1)
    expect(adapter.describeStatus('in_transit')).toBe(trackingDescription('in_transit'))
    expect(CARRIERS).toHaveLength(2)
  })
})
