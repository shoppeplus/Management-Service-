import { describe, expect, it } from 'vitest'
import { openDatabase } from '../../database.mjs'
import { createIntegrationsRepository } from './repository.mjs'

describe('TikTok Shop order import repository', () => {
  it('scopes warehouse lookups to the tenant and safely returns missing records', async () => {
    const db = openDatabase()
    try {
      db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
        'tenant-a',
        'Tenant A',
        '2026-01-01T00:00:00.000Z',
      )
      db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
        'tenant-b',
        'Tenant B',
        '2026-01-01T00:00:00.000Z',
      )
      db.prepare('INSERT INTO warehouses(id,tenant_id,code,name,created_at) VALUES(?,?,?,?,?)').run(
        'warehouse-b',
        'tenant-b',
        'MAIN',
        'Main',
        '2026-01-01T00:00:00.000Z',
      )

      const repository = createIntegrationsRepository(db)

      expect(await repository.findActiveWarehouse('tenant-a', 'warehouse-b')).toBeNull()
      expect(await repository.findActiveWarehouse('tenant-b', 'warehouse-b')).toEqual({
        id: 'warehouse-b',
      })
      expect(
        await repository.findImportedTikTokShopOrder('tenant-a', 'shop-a', 'order-a'),
      ).toBeNull()
      expect(
        await repository.findTikTokShopSkuMapping('tenant-a', 'shop-a', 'product-a', 'sku-a'),
      ).toBeNull()
      expect(await repository.findSalesOrderByRequest('tenant-a', 'request-a')).toBeNull()
      expect(await repository.findCustomerByPhone('tenant-a', '84912345678')).toBeNull()
    } finally {
      db.close()
    }
  })
})
