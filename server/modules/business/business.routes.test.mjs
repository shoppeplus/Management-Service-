import { describe, expect, it, vi } from 'vitest'
import { DomainError } from '../../database.mjs'
import { handleRoute } from './business.routes.mjs'

describe('business API routes', () => {
  it('returns an unchanged inbox cursor without loading the snapshot', async () => {
    const send = vi.fn()
    const inbox = vi.fn()
    const cursor = 'watermark-1'

    await handleRoute({
      request: { method: 'GET' },
      url: new URL(`http://localhost/api/v1/inbox?knownCursor=${cursor}`),
      actor: { tenantId: 'tenant-1', userId: 'user-1', role: 'owner' },
      business: { inboxCursor: () => cursor, inbox },
      readJson: async () => ({}),
      send,
      pathId: (value) => value,
    })

    expect(send).toHaveBeenCalledWith(200, { unchanged: true, cursor })
    expect(inbox).not.toHaveBeenCalled()
  })

  it('includes a cursor with the complete inbox snapshot', async () => {
    const send = vi.fn()
    const snapshot = { conversations: [] }

    await handleRoute({
      request: { method: 'GET' },
      url: new URL('http://localhost/api/v1/inbox'),
      actor: { tenantId: 'tenant-1', userId: 'user-1', role: 'owner' },
      business: { inboxCursor: () => 'watermark-1', inbox: () => snapshot },
      readJson: async () => ({}),
      send,
      pathId: (value) => value,
    })

    expect(send).toHaveBeenCalledWith(200, { ...snapshot, cursor: 'watermark-1' })
  })

  it('rejects unknown fields on customer creation before calling the service', async () => {
    const createCustomerCalls = []

    await expect(
      handleRoute({
        request: { method: 'POST' },
        url: new URL('http://localhost/api/v1/customers'),
        actor: { tenantId: 'tenant-1', userId: 'user-1', role: 'owner' },
        business: {
          createCustomer: (actor, input) => {
            createCustomerCalls.push({ actor, input })
            return input
          },
        },
        readJson: async () => ({ name: 'Customer One', tenantId: 'tenant-2' }),
        send: () => {},
        pathId: (value) => value,
      }),
    ).rejects.toBeInstanceOf(DomainError)

    expect(createCustomerCalls).toEqual([])
  })

  it.each([['2026-12-20'], ['2026-12-20T03:00:00.000Z'], [null]])(
    'forwards the actual delivery date %s to the shipment service',
    async (actualDeliveredAt) => {
      const advanceShipment = vi.fn(() => ({}))
      const body = { status: 'delivered', description: 'Đã giao', actualDeliveredAt }

      await handleRoute({
        request: { method: 'POST' },
        url: new URL('http://localhost/api/v1/operations/shipments/shipment-1/events'),
        actor: { tenantId: 'tenant-1', userId: 'user-1', role: 'owner' },
        business: { advanceShipment },
        readJson: async () => body,
        send: vi.fn(),
        pathId: (value) => value,
      })

      expect(advanceShipment.mock.calls[0]).toContainEqual(body)
    },
  )

  it.each([
    ['/api/v1/customers/customer-1', 'PATCH', { name: 1 }],
    ['/api/v1/conversations/conversation-1', 'PATCH', { status: 'invalid' }],
    ['/api/v1/conversations/conversation-1/messages', 'POST', { type: 'outgoing' }],
    ['/api/v1/integrations/channels/connection-1/sync', 'POST', { requestId: 1 }],
    ['/api/v1/operations/customers/customer-1/profile', 'PATCH', { status: 'invalid' }],
    ['/api/v1/operations/customers/customer-1/notes', 'POST', { text: '' }],
    ['/api/v1/operations/orders', 'POST', {}],
    ['/api/v1/operations/orders/order-1/status', 'POST', { status: 'invalid' }],
    ['/api/v1/operations/orders/order-1/payment', 'POST', { status: 'invalid' }],
    ['/api/v1/operations/shipments', 'POST', {}],
    ['/api/v1/operations/shipments/shipment-1/events', 'POST', { status: 'invalid' }],
    [
      '/api/v1/operations/shipments/shipment-1/events',
      'POST',
      { status: 'delivered', actualDeliveredAt: 20261220 },
    ],
    ['/api/v1/operations/tickets', 'POST', {}],
    ['/api/v1/operations/tickets/ticket-1', 'PATCH', { priority: 'invalid' }],
    ['/api/v1/operations/tickets/ticket-1/comments', 'POST', { text: '' }],
  ])('rejects invalid JSON body before service invocation for %s', async (path, method, body) => {
    const operation = vi.fn()
    const business = new Proxy(
      {},
      {
        get: () => operation,
      },
    )

    await expect(
      handleRoute({
        request: { method },
        url: new URL(`http://localhost${path}`),
        actor: { tenantId: 'tenant-1', userId: 'user-1', role: 'owner' },
        business,
        readJson: async () => body,
        send: vi.fn(),
        pathId: (value) => value,
      }),
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_INPUT' })

    expect(operation).not.toHaveBeenCalled()
  })
})
