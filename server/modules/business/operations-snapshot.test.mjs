import { describe, expect, it } from 'vitest'
import { createOperationsSnapshot } from './operations-snapshot.mjs'
import { createTeamSnapshot } from './team-snapshot.mjs'

describe('operations snapshot tenant-wide references', () => {
  it('omits audit events outside the returned entities and clamps product stock', async () => {
    const { operationsSnapshot } = createOperationsSnapshot({
      db: { prepare: () => ({ all: () => [] }) },
      requirePermission: () => {},
      getCategoryScope: () => ({ isTenantWide: true }),
      stamp: () => '2026-12-10T00:00:00.000Z',
      all: (query) =>
        query.includes('FROM audit_events')
          ? [
              {
                id: 'audit-1',
                entityId: 'wms-document-not-in-operations',
                action: 'order.updated',
                details_json: '{}',
                createdAt: '2026-12-10T00:00:00.000Z',
                actorId: 'user-1',
              },
            ]
          : [],
      isProductInScope: () => true,
      visibleOrderIds: () => new Set(),
      ticketIsInScope: () => true,
      inboxSnapshot: () => ({ customers: [], conversations: [] }),
      tenantClassificationSettings: () => ({ newCustomerWindowDays: 30 }),
      customerClassificationView: () => ({}),
      inventory: {
        snapshot: () => ({
          skus: [
            {
              id: 'sku-1',
              sku: 'SKU-1',
              name: 'Test product',
              price: 100,
              priceKnown: true,
              active: true,
            },
            {
              id: 'sku-2',
              sku: 'SKU-2',
              name: 'Invalid stock value',
              price: 200,
              priceKnown: true,
              active: true,
            },
          ],
          balances: [
            { skuId: 'sku-1', available: -4 },
            { skuId: 'sku-2', available: Number.POSITIVE_INFINITY },
          ],
        }),
      },
    })

    const result = await operationsSnapshot({
      tenantId: 'tenant-1',
      userId: 'user-1',
      role: 'owner',
    })

    expect(result.auditEvents).toEqual([])
    expect(result.products.map((product) => product.stock)).toEqual([0, 0])
  })

  it('forwards newCustomerWindowDays while omitting connections in teamOperationsSnapshot inbox', async () => {
    const { teamOperationsSnapshot } = createTeamSnapshot({
      requirePermission: () => {},
      getCategoryScope: () => ({ isTenantWide: false, userIds: new Set(['leader-1']) }),
      all: () => [],
      operationsSnapshot: () => ({
        orders: [],
        tickets: [],
        customerProfiles: [],
        auditEvents: [],
      }),
      inboxSnapshot: () => ({
        customers: [],
        conversations: [],
        agents: [{ id: 'leader-1', name: 'Leader', initials: 'LD', color: '#eee' }],
        teams: [],
        newCustomerWindowDays: 14,
        connections: [{ id: 'conn-1', channel: 'messenger', accountName: 'Ommi-X' }],
      }),
      customerView: (row) => row,
    })

    const result = await teamOperationsSnapshot({
      tenantId: 'tenant-1',
      userId: 'leader-1',
      role: 'manager',
    })

    expect(result.inbox.newCustomerWindowDays).toBe(14)
    expect(result.inbox.connections).toBeUndefined()
  })
})
