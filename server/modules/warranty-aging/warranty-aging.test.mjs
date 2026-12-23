import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import { createWarrantyAgingService } from './service.mjs'
import { fixture } from '../inventory/test-fixture.mjs'

describe('warranty aging service', () => {
  it('classifies and sorts lots by earliest warranty end and summarizes before limiting', async () => {
    const f = await fixture({ after() {} })
    try {
      const service = createWarrantyAgingService(f.db)
      const offsets = [-1, 10, 40, 100]
      for (const [index, days] of offsets.entries()) {
        const skuId = (
          await f.command('sku.create', {
            sku: `CAM-${index}`,
            name: `Camera ${index}`,
            category: 'Camera',
            warrantyMonths: 12,
          })
        ).result.id
        const receipt = await f.document('receipt', [{ skuId, quantity: index + 1, unitCost: 100 }])
        await f.post(receipt)
        const lot = f.db
          .prepare('SELECT id FROM stock_lots WHERE tenant_id=? AND source_document_id=?')
          .get(f.actor.tenantId, receipt)
        const endsAt = new Date(Date.now() + days * 86400000).toISOString()
        const receivedAt = new Date(Date.parse(endsAt) - 365 * 86400000).toISOString()
        f.db
          .prepare(
            'UPDATE stock_lots SET received_at=?,warranty_ends_at=? WHERE tenant_id=? AND id=?',
          )
          .run(receivedAt, endsAt, f.actor.tenantId, lot.id)
      }

      const result = await service.list(f.actor, { limit: 1 })
      assert.deepEqual(
        result.items.map((item) => item.level),
        ['expired'],
      )
      assert.equal(result.items[0].itemType, 'lot')
      assert.equal(result.items[0].quantityRemaining, 1)
      assert.equal(result.items[0].totalSkuOnHand, 1)
      assert.equal(result.items[0].isEstimatedDate, false)
      assert.deepEqual(result.summary, {
        expiredLotCount: 1,
        criticalLotCount: 1,
        warningLotCount: 1,
        expiredUnits: 1,
        criticalUnits: 2,
        warningUnits: 3,
        badgeCount: 2,
      })
      assert.equal(result.items[0].warrantyEndsAt <= result.items[0].receivedAt, false)
    } finally {
      f.db.close()
    }
  })

  it('rejects invalid query parameters and applies category and warehouse filters', async () => {
    const f = await fixture({ after() {} })
    try {
      const service = createWarrantyAgingService(f.db)
      await assert.rejects(
        () => service.list(f.actor, { level: 'unknown' }),
        (error) => error.code === 'INVALID_INPUT',
      )
      const result = await service.list(f.actor, { category: 'Missing', warehouseId: f.warehouse })
      assert.deepEqual(result.items, [])
    } finally {
      f.db.close()
    }
  })
})
