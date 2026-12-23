import { describe, expect, it } from 'vitest'
import { openDatabase } from '../../database.mjs'
import {
  calculatePublishableStock,
  classifyStockDrift,
  createMarketplaceStock,
} from './service.mjs'

describe('marketplace-stock calculations & reconciliation', () => {
  it('computes publishable stock safely with buffer and allocation percentage', () => {
    expect(calculatePublishableStock(100, 10, 50)).toBe(45)
    expect(calculatePublishableStock(5, 20, 100)).toBe(0)
    expect(() => calculatePublishableStock(10, -1, 50)).toThrow(TypeError)
    expect(() => calculatePublishableStock(10, 0, 0)).toThrow(TypeError)
    expect(() => calculatePublishableStock(10, 0, 101)).toThrow(TypeError)
  })

  it('classifies stock drift across mirror and warehouse_master sync modes', () => {
    expect(classifyStockDrift(50, 10, 'mirror')).toBe('IN_SYNC')
    expect(classifyStockDrift(10, 10, 'warehouse_master')).toBe('IN_SYNC')
    expect(classifyStockDrift(15, 10, 'warehouse_master')).toBe('OVERSOLD_RISK')
    expect(classifyStockDrift(5, 10, 'warehouse_master')).toBe('UNDER_PUBLISHED')
    expect(() => classifyStockDrift(-1, 5, 'warehouse_master')).toThrow(TypeError)
  })

  it('enforces tenant isolation, invalid warehouse rejection, and disabled module checks', async () => {
    const db = openDatabase()
    try {
      const now = '2026-12-15T00:00:00.000Z'
      db.prepare('INSERT INTO tenants(id,name,config_json,created_at) VALUES(?,?,?,?)').run(
        'tenant-a',
        'Tenant A',
        JSON.stringify({ inventoryEnabled: true }),
        now,
      )
      db.prepare('INSERT INTO tenants(id,name,config_json,created_at) VALUES(?,?,?,?)').run(
        'tenant-b',
        'Tenant B',
        JSON.stringify({ inventoryEnabled: false }),
        now,
      )
      db.prepare('INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,1)').run(
        'owner-a',
        'tenant-a',
        'Owner A',
        'owner',
      )
      db.prepare('INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,1)').run(
        'staff-b',
        'tenant-b',
        'Staff B',
        'staff',
      )
      db.prepare(
        'INSERT INTO warehouses(id,tenant_id,code,name,active,created_at) VALUES(?,?,?,?,1,?)',
      ).run('wh-a', 'tenant-a', 'WHA', 'Kho A', now)
      db.prepare(
        'INSERT INTO tiktokshop_shop_registry(tenant_id,shop_id,shop_name,first_connected_at,last_connected_at) VALUES(?,?,?,?,?)',
      ).run('tenant-a', 'shop-a', 'Shop A', now, now)

      const service = createMarketplaceStock(db)
      const ownerA = { tenantId: 'tenant-a', userId: 'owner-a', role: 'owner' }
      const staffB = { tenantId: 'tenant-b', userId: 'staff-b', role: 'staff' }

      const rec = await service.reconciliation(ownerA, 'wh-a')
      expect(rec.shops).toEqual([{ shopId: 'shop-a', shopName: 'Shop A' }])
      expect(rec.variants).toEqual([])

      await expect(service.reconciliation(ownerA, 'wh-missing')).rejects.toMatchObject({
        status: 422,
        code: 'WAREHOUSE_INVALID',
      })
      await expect(service.reconciliation(staffB, undefined)).rejects.toMatchObject({
        status: 403,
        code: 'MODULE_DISABLED',
      })
    } finally {
      db.close()
    }
  })
})
