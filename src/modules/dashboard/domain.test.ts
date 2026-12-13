import { describe, expect, it } from 'vitest'
import type { OperationsData, Order } from '../operations/types'
import { filterDashboardOperations } from './domain'

const order = (id: string, productIds: string[]): Order => ({
  id,
  number: `SO-${id}`,
  customerId: `customer-${id}`,
  items: productIds.map((productId) => ({
    productId,
    sku: `SKU-${productId}`,
    name: productId,
    quantity: 1,
    unitPrice: 100,
  })),
  status: 'draft',
  paymentStatus: 'unpaid',
  paymentMethod: 'cod',
  subtotal: 100,
  discount: 0,
  shippingFee: 0,
  total: 100,
  shippingAddress: '',
  recipientName: '',
  recipientPhone: '',
  note: '',
  createdAt: '2026-11-28T10:00:00.000Z',
  updatedAt: '2026-11-28T10:00:00.000Z',
})

const operations = (): OperationsData => ({
  schemaVersion: 1,
  newCustomerWindowDays: 14,
  customerProfiles: [
    {
      customerId: 'customer-in',
      firstInboundAt: null,
      tenure: 'unknown',
      daysSinceFirstInbound: null,
      potentialStatus: 'unrated',
      potentialUpdatedBy: null,
      potentialUpdatedAt: null,
      status: 'active',
      ownerId: null,
      source: 'manual',
      tags: [],
      notes: [],
      createdAt: '',
      updatedAt: '',
    },
    {
      customerId: 'customer-out',
      firstInboundAt: null,
      tenure: 'unknown',
      daysSinceFirstInbound: null,
      potentialStatus: 'unrated',
      potentialUpdatedBy: null,
      potentialUpdatedAt: null,
      status: 'active',
      ownerId: null,
      source: 'manual',
      tags: [],
      notes: [],
      createdAt: '',
      updatedAt: '',
    },
  ],
  products: [
    {
      id: 'camera',
      sku: 'CAM',
      name: 'Camera',
      price: 100,
      stock: 2,
      category: 'Camera & An ninh',
    },
    { id: 'beauty', sku: 'BEA', name: 'Serum', price: 200, stock: 3, category: 'Mỹ phẩm' },
    { id: 'uncategorized', sku: 'UNK', name: 'Unknown', price: 300, stock: 1 },
  ],
  orders: [order('in', ['camera']), order('out', ['beauty']), order('mixed', ['camera', 'beauty'])],
  shipments: [
    {
      id: 'shipment-in',
      trackingNumber: 'IN',
      orderId: 'in',
      carrierId: 'manual',
      status: 'exception',
      shippingFee: 0,
      codAmount: 100,
      estimatedDeliveryAt: '',
      events: [],
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'shipment-out',
      trackingNumber: 'OUT',
      orderId: 'out',
      carrierId: 'manual',
      status: 'exception',
      shippingFee: 0,
      codAmount: 100,
      estimatedDeliveryAt: '',
      events: [],
      createdAt: '',
      updatedAt: '',
    },
  ],
  tickets: [
    {
      id: 'ticket-conversation',
      number: 'TK-C',
      customerId: 'customer-conversation',
      orderId: null,
      conversationId: 'conversation-in',
      subject: '',
      description: '',
      category: 'other',
      status: 'open',
      priority: 'normal',
      assigneeId: null,
      dueAt: '',
      resolution: '',
      comments: [],
      createdAt: '',
      updatedAt: '',
      resolvedAt: null,
    },
    {
      id: 'ticket-order',
      number: 'TK-O',
      customerId: 'customer-in',
      orderId: 'in',
      conversationId: null,
      subject: '',
      description: '',
      category: 'other',
      status: 'open',
      priority: 'normal',
      assigneeId: null,
      dueAt: '',
      resolution: '',
      comments: [],
      createdAt: '',
      updatedAt: '',
      resolvedAt: null,
    },
    {
      id: 'ticket-out',
      number: 'TK-X',
      customerId: 'customer-out',
      orderId: 'out',
      conversationId: null,
      subject: '',
      description: '',
      category: 'other',
      status: 'open',
      priority: 'normal',
      assigneeId: null,
      dueAt: '',
      resolution: '',
      comments: [],
      createdAt: '',
      updatedAt: '',
      resolvedAt: null,
    },
  ],
  auditEvents: [
    {
      id: 'audit-in',
      entity: 'order',
      entityId: 'in',
      action: 'created',
      description: '',
      createdAt: '',
      actorId: '',
    },
    {
      id: 'audit-out',
      entity: 'order',
      entityId: 'out',
      action: 'created',
      description: '',
      createdAt: '',
      actorId: '',
    },
    {
      id: 'audit-ticket',
      entity: 'ticket',
      entityId: 'ticket-conversation',
      action: 'created',
      description: '',
      createdAt: '',
      actorId: '',
    },
  ],
})

describe('Dashboard account data scope', () => {
  it('matches Vietnamese category scope labels without accent-sensitive mismatches', () => {
    const filtered = filterDashboardOperations(operations(), {
      isTenantWide: false,
      categories: ['ĐIỆN TỬ'],
      conversationIds: [],
      customerIds: [],
    })

    expect(filtered.products.map((product) => product.id)).toEqual(['camera'])
  })

  it('filters products under dynamically loaded child categories', () => {
    const source = operations()
    source.products[0].category = 'Đồ chơi'
    const categoryTree = [
      {
        id: 'toys',
        name: 'Giải trí',
        englishName: 'Toys',
        code: 'TOYS',
        children: [
          {
            id: 'toys-child',
            name: 'Đồ chơi',
            englishName: 'Playthings',
            parentName: 'Giải trí',
            products: [],
          },
        ],
        products: [],
      },
    ]

    const filtered = filterDashboardOperations(source, {
      isTenantWide: false,
      categories: ['Giải trí'],
      categoryTree,
      conversationIds: [],
      customerIds: [],
    })

    expect(filtered.products.map((product) => product.id)).toEqual(['camera'])
  })

  it('filters categorized products and keeps only related in-scope orders, tickets, shipments and audit events', () => {
    const source = operations()
    const filtered = filterDashboardOperations(source, {
      isTenantWide: false,
      categories: ['Electronics'],
      conversationIds: ['conversation-in'],
      customerIds: ['customer-conversation'],
    })

    expect(filtered.products.map((product) => product.id)).toEqual(['camera'])
    expect(filtered.orders.map((item) => item.id)).toEqual(['in'])
    expect(filtered.tickets.map((item) => item.id)).toEqual(['ticket-conversation', 'ticket-order'])
    expect(filtered.shipments.map((item) => item.id)).toEqual(['shipment-in'])
    expect(filtered.customerProfiles.map((item) => item.customerId)).toEqual(['customer-in'])
    expect(filtered.auditEvents.map((item) => item.id)).toEqual(['audit-in', 'audit-ticket'])
    expect(source.orders).toHaveLength(3)
  })

  it('returns no scoped operational data when the account has no assigned categories', () => {
    const filtered = filterDashboardOperations(operations(), {
      isTenantWide: false,
      categories: [],
      conversationIds: [],
      customerIds: [],
    })

    expect(filtered.products).toEqual([])
    expect(filtered.orders).toEqual([])
    expect(filtered.tickets).toEqual([])
    expect(filtered.shipments).toEqual([])
  })

  it('limits orders, customer profiles, and tickets to the selected account or team', () => {
    const source = operations()
    source.orders[0].createdBy = 'staff-1'
    source.customerProfiles[1].ownerId = 'staff-1'
    source.tickets[2].assigneeId = 'staff-1'

    const filtered = filterDashboardOperations(source, {
      isTenantWide: false,
      categories: ['Electronics'],
      userIds: ['manager-1', 'staff-1'],
      conversationIds: [],
      customerIds: [],
    })

    expect(filtered.orders.map((item) => item.id)).toEqual(['in'])
    expect(filtered.customerProfiles.map((item) => item.customerId)).toEqual([
      'customer-in',
      'customer-out',
    ])
    expect(filtered.tickets.map((item) => item.id)).toEqual(['ticket-order', 'ticket-out'])
  })

  it('preserves the full tenant snapshot for tenant-wide accounts', () => {
    const source = operations()
    expect(
      filterDashboardOperations(source, {
        isTenantWide: true,
        categories: [],
        conversationIds: [],
        customerIds: [],
      }),
    ).toBe(source)
  })
})
