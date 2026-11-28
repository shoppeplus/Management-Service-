import { describe, expect, it } from 'vitest'
import { parseAccountPayload, registerOwnerSchema } from './accounts/schema.mjs'
import { parseBusinessPayload, customerInputSchema } from './business/schema.mjs'
import { parseProviderName } from './integrations/schema.mjs'
import { parseInventoryCommand } from './inventory/schema.mjs'
import { parseSalesPayload, createSalesOrderSchema } from './sales/schema.mjs'

describe('backend module Zod schemas', () => {
  it('validates accounts, business, integrations, inventory, and sales payloads', () => {
    const owner = parseAccountPayload(registerOwnerSchema, {
      companyName: 'SmartSales Co',
      ownerName: 'Nguyen Van A',
      email: 'OWNER@Example.com',
      password: 'strong-password-123',
    })
    expect(owner.email).toBe('owner@example.com')

    const customer = parseBusinessPayload(customerInputSchema, { name: 'Tran Thi B' })
    expect(customer.membership).toBe('Standard')

    expect(parseProviderName('tiktokshop')).toBe('tiktokshop')
    expect(() => parseProviderName('unknown')).toThrow()

    const cmd = parseInventoryCommand({ action: 'sku.create', input: { sku: 'A-1' } })
    expect(cmd.action).toBe('sku.create')

    const order = parseSalesPayload(createSalesOrderSchema, {
      warehouseId: 'wh-1',
      customerReference: 'cust-1',
      lines: [{ skuId: 'sku-1', quantity: 2 }],
    })
    expect(order.lines).toHaveLength(1)
  })
})
