import { describe, expect, it } from 'vitest'
import {
  changePasswordSchema,
  createUserSchema,
  parseAccountPayload,
  registerOwnerSchema,
  resetUserPasswordSchema,
  updateUserPermissionsSchema,
  updateUserSchema,
} from './accounts/schema.mjs'
import {
  connectionSyncSchema,
  conversationPatchSchema,
  createOrderSchema,
  createShipmentSchema,
  createTicketSchema,
  customerInputSchema,
  customerNoteSchema,
  customerPatchSchema,
  customerProfilePatchSchema,
  messageInputSchema,
  orderStatusSchema,
  parseBusinessPayload,
  paymentStatusSchema,
  shipmentEventSchema,
  ticketNoteSchema,
  ticketPatchSchema,
} from './business/schema.mjs'
import { parseProviderName } from './integrations/schema.mjs'
import { parseInventoryCommand, parseInventoryConfig } from './inventory/schema.mjs'
import { parseSalesPayload, createSalesOrderSchema } from './sales/schema.mjs'

describe('backend module Zod schemas', () => {
  it('validates accounts, business, integrations, inventory, and sales payloads', () => {
    const owner = parseAccountPayload(registerOwnerSchema, {
      companyName: 'SmartSales Co',
      name: 'Nguyen Van A',
      email: 'OWNER@Example.com',
      password: 'strong-password-123',
    })
    expect(owner.email).toBe('owner@example.com')

    const customer = parseBusinessPayload(customerInputSchema, { name: 'Tran Thi B' })
    expect(customer.membership).toBe('Standard')

    expect(parseProviderName('tiktokshop')).toBe('tiktokshop')
    expect(() => parseProviderName('unknown')).toThrow()

    const cmd = parseInventoryCommand({ action: 'sku.create', input: { sku: 'A-1', name: 'Item' } })
    expect(cmd.action).toBe('sku.create')

    const order = parseSalesPayload(createSalesOrderSchema, {
      warehouseId: 'wh-1',
      customerReference: 'cust-1',
      lines: [{ skuId: 'sku-1', quantity: 2 }],
    })
    expect(order.lines).toHaveLength(1)
  })

  it('validates business operation payloads at the API boundary', () => {
    expect(parseBusinessPayload(customerPatchSchema, { phone: '0901234567' }).phone).toBe(
      '0901234567',
    )
    expect(parseBusinessPayload(conversationPatchSchema, { status: 'pending' }).status).toBe(
      'pending',
    )
    expect(
      parseBusinessPayload(messageInputSchema, { type: 'note', text: 'Internal note' }).text,
    ).toBe('Internal note')
    expect(parseBusinessPayload(connectionSyncSchema, {})).toEqual({})
    expect(parseBusinessPayload(customerProfilePatchSchema, { source: 'manual' }).source).toBe(
      'manual',
    )
    expect(parseBusinessPayload(customerNoteSchema, { text: 'CRM note' }).text).toBe('CRM note')
    expect(
      parseBusinessPayload(createOrderSchema, {
        customerId: 'customer-1',
        items: [{ productId: 'sku-1', quantity: 1 }],
        discount: 0,
        shippingFee: 0,
        paymentMethod: 'cod',
        shippingAddress: '123 Example Street',
        recipientName: 'Customer One',
        recipientPhone: '0901234567',
        warehouseId: 'warehouse-1',
      }).items,
    ).toHaveLength(1)
    expect(parseBusinessPayload(orderStatusSchema, { status: 'confirmed' }).status).toBe(
      'confirmed',
    )
    expect(parseBusinessPayload(paymentStatusSchema, { status: 'paid' }).status).toBe('paid')
    expect(
      parseBusinessPayload(createShipmentSchema, { orderId: 'order-1', carrierId: 'manual' })
        .carrierId,
    ).toBe('manual')
    expect(parseBusinessPayload(shipmentEventSchema, { status: 'in_transit' }).status).toBe(
      'in_transit',
    )
    expect(
      parseBusinessPayload(createTicketSchema, {
        customerId: 'customer-1',
        subject: 'Delivery question',
        description: 'Customer asked about delivery.',
        category: 'delivery',
        priority: 'normal',
      }).category,
    ).toBe('delivery')
    expect(parseBusinessPayload(ticketPatchSchema, { priority: 'high' }).priority).toBe('high')
    expect(parseBusinessPayload(ticketNoteSchema, { text: 'n'.repeat(5000) }).text).toHaveLength(
      5000,
    )
  })

  it('validates account management payloads while retaining password error contracts', () => {
    expect(
      parseAccountPayload(createUserSchema, {
        name: 'Employee One',
        email: 'employee@example.com',
        password: 'strong-password-123',
        role: 'staff',
      }).role,
    ).toBe('staff')
    expect(parseAccountPayload(updateUserSchema, { active: false }).active).toBe(false)
    expect(
      parseAccountPayload(updateUserPermissionsSchema, {
        overrides: [{ permission: 'inbox.read', granted: false }],
      }).overrides,
    ).toHaveLength(1)
    expect(
      parseAccountPayload(resetUserPasswordSchema, { password: 'strong-password-123' }).password,
    ).toBe('strong-password-123')
    expect(
      parseAccountPayload(changePasswordSchema, {
        currentPassword: 'strong-password-123',
        newPassword: 'different-password-456',
      }).newPassword,
    ).toBe('different-password-456')
    expect(() => parseAccountPayload(resetUserPasswordSchema, { password: 'short' })).toThrow(
      expect.objectContaining({ status: 422, code: 'INVALID_PASSWORD' }),
    )
  })

  it('validates complete inventory configuration and command input frames', () => {
    expect(
      parseInventoryConfig({
        inventoryEnabled: true,
        multiWarehouseEnabled: true,
        staleDays: 90,
        allowNegativeAvailable: false,
        reservationExpiryHours: 24,
        valuationMethod: 'weighted_average',
      }),
    ).toEqual({
      inventoryEnabled: true,
      multiWarehouseEnabled: true,
      staleDays: 90,
      allowNegativeAvailable: false,
      reservationExpiryHours: 24,
      valuationMethod: 'weighted_average',
    })
    expect(() =>
      parseInventoryCommand({
        action: 'warehouse.create',
        input: { code: 'MAIN', name: 'Main', tenantId: 'tenant-2' },
      }),
    ).toThrow(expect.objectContaining({ status: 422, code: 'INVALID_INPUT' }))
    expect(() => parseInventoryConfig({ staleDays: 0 })).toThrow(
      expect.objectContaining({ status: 422, code: 'INVALID_INPUT' }),
    )
  })
})
