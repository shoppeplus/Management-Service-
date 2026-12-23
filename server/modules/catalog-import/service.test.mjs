import { describe, expect, it, vi } from 'vitest'
import { openDatabase } from '../../database.mjs'
import { importCatalog } from './service.mjs'

function setupCatalogFixture() {
  const db = openDatabase()
  const now = '2026-12-20T00:00:00.000Z'
  db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
    'tenant-a',
    'Tenant A',
    now,
  )
  db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
    'tenant-b',
    'Tenant B',
    now,
  )
  db.prepare(
    'INSERT INTO warehouses(id,tenant_id,code,name,active,created_at) VALUES(?,?,?,?,1,?)',
  ).run('wh-a', 'tenant-a', 'WH-A', 'Kho A', now)
  db.prepare(
    'INSERT INTO warehouses(id,tenant_id,code,name,active,created_at) VALUES(?,?,?,?,0,?)',
  ).run('wh-inactive', 'tenant-a', 'WH-OFF', 'Kho Ngừng', now)
  db.prepare(
    'INSERT INTO warehouses(id,tenant_id,code,name,active,created_at) VALUES(?,?,?,?,1,?)',
  ).run('wh-b', 'tenant-b', 'WH-B', 'Kho B', now)
  db.prepare(
    `INSERT INTO inventory_skus(
      id,tenant_id,sku,name,unit,category,price,reorder_point,max_stock,lead_time_days,active,created_at
    ) VALUES(?,?,?,?,?,?,?,0,0,0,1,?)`,
  ).run('sku-existing', 'tenant-a', 'EXISTING-01', 'Existing SKU', 'cái', 'Điện tử', 100000, now)
  return { db, actor: { tenantId: 'tenant-a', userId: 'owner-a', role: 'owner' } }
}

describe('catalog-import service', () => {
  it('imports valid rows, creates SKUs and posts an opening stock receipt for positive quantities', async () => {
    const { db, actor } = setupCatalogFixture()
    try {
      let counter = 0
      const executeInventory = vi.fn((_actor, action, payload) => {
        counter += 1
        if (action === 'sku.create') return { id: `sku-${counter}`, sku: payload.sku }
        if (action === 'document.create') return { id: `doc-${counter}` }
        return { ok: true }
      })

      const result = await importCatalog(
        db,
        actor,
        {
          warehouseId: 'wh-a',
          rows: [
            { sku: ' new-01 ', name: 'Sản phẩm 1', quantity: 5, cost: 45000, price: 90000 },
            { sku: 'new-02', name: 'Sản phẩm 2', quantity: 0 },
          ],
        },
        executeInventory,
      )

      expect(result.importedCount).toBe(2)
      expect(result.stockedCount).toBe(1)
      expect(result.skuIds).toEqual(['sku-1', 'sku-2'])
      expect(result.documentIds).toEqual(['doc-3'])
      expect(result.documentId).toBe('doc-3')
      expect(executeInventory).toHaveBeenNthCalledWith(
        1,
        actor,
        'sku.create',
        expect.objectContaining({ sku: 'NEW-01', name: 'Sản phẩm 1', cost: 45000, price: 90000 }),
      )
      expect(executeInventory).toHaveBeenNthCalledWith(
        3,
        actor,
        'document.create',
        expect.objectContaining({
          type: 'receipt',
          warehouseId: 'wh-a',
          lines: [{ skuId: 'sku-1', quantity: 5, unitCost: 45000 }],
        }),
      )
      expect(executeInventory).toHaveBeenNthCalledWith(4, actor, 'document.approve', {
        id: 'doc-3',
      })
      expect(executeInventory).toHaveBeenNthCalledWith(5, actor, 'document.post', { id: 'doc-3' })
    } finally {
      db.close()
    }
  })

  it('rejects inactive or cross-tenant warehouses without invoking inventory commands', async () => {
    const { db, actor } = setupCatalogFixture()
    try {
      const executeInventory = vi.fn()
      for (const warehouseId of ['wh-inactive', 'wh-b', 'missing-wh']) {
        await expect(
          importCatalog(db, actor, { warehouseId, rows: [{ sku: 'SKU-1' }] }, executeInventory),
        ).rejects.toThrow(expect.objectContaining({ status: 404, code: 'NOT_FOUND' }))
      }
      expect(executeInventory).not.toHaveBeenCalled()
    } finally {
      db.close()
    }
  })

  it('rejects duplicate SKUs in the file, existing tenant SKUs, missing cost and invalid fields', async () => {
    const { db, actor } = setupCatalogFixture()
    try {
      const executeInventory = vi.fn()

      await expect(
        importCatalog(
          db,
          actor,
          { warehouseId: 'wh-a', rows: [{ sku: 'abc' }, { sku: ' ABC ' }] },
          executeInventory,
        ),
      ).rejects.toThrow(expect.objectContaining({ status: 409, code: 'DUPLICATE_SKU' }))

      await expect(
        importCatalog(
          db,
          actor,
          { warehouseId: 'wh-a', rows: [{ sku: 'existing-01' }] },
          executeInventory,
        ),
      ).rejects.toThrow(expect.objectContaining({ status: 409, code: 'DUPLICATE_SKU' }))

      await expect(
        importCatalog(
          db,
          actor,
          { warehouseId: 'wh-a', rows: [{ sku: 'SKU-NO-COST', quantity: 3 }] },
          executeInventory,
        ),
      ).rejects.toThrow(expect.objectContaining({ status: 422, code: 'COST_REQUIRED' }))

      await expect(
        importCatalog(
          db,
          actor,
          { warehouseId: 'wh-a', rows: [{ sku: 'SKU-BAD', unsupportedField: true }] },
          executeInventory,
        ),
      ).rejects.toThrow(expect.objectContaining({ status: 422, code: 'INVALID_INPUT' }))

      expect(executeInventory).not.toHaveBeenCalled()
    } finally {
      db.close()
    }
  })
})
