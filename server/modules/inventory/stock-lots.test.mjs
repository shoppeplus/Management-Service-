import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import { errorCode, fixture } from './test-fixture.mjs'

describe('stock lot accounting', () => {
  it('stores supplier warranty expiration independently for received lots and serials', async () => {
    const f = await fixture({ after() {} })
    try {
      const lotSku = (
        await f.command('sku.create', {
          sku: 'LOT-WARRANTY',
          name: 'Lot warranty item',
        })
      ).result.id
      await assert.rejects(
        () =>
          f.document('receipt', [
            {
              skuId: lotSku,
              quantity: 1,
              unitCost: 100,
              supplierWarrantyEndsAt: '2027-02-30',
            },
          ]),
        errorCode('INVALID_INPUT'),
      )
      const receipt = await f.document('receipt', [
        {
          skuId: lotSku,
          quantity: 2,
          unitCost: 100,
          supplierWarrantyEndsAt: '2027-06-30T00:00:00.000Z',
        },
      ])
      await f.post(receipt)
      assert.equal(
        f.db
          .prepare(
            'SELECT supplier_warranty_ends_at FROM stock_lots WHERE tenant_id=? AND sku_id=?',
          )
          .get(f.actor.tenantId, lotSku).supplier_warranty_ends_at,
        '2027-06-30T00:00:00.000Z',
      )

      const serialSku = (
        await f.command('sku.create', {
          sku: 'SERIAL-WARRANTY',
          name: 'Serial warranty item',
          serialTracked: true,
        })
      ).result.id
      const serialReceipt = await f.document('receipt', [
        {
          skuId: serialSku,
          quantity: 1,
          unitCost: 500,
          serialNumbers: ['SUPPLIER-WARRANTY-1'],
          supplierWarrantyEndsAt: '2027-09-30T00:00:00.000Z',
        },
      ])
      await f.post(serialReceipt)
      assert.equal(
        f.db
          .prepare(
            'SELECT supplier_warranty_ends_at FROM serials WHERE tenant_id=? AND serial_number=?',
          )
          .get(f.actor.tenantId, 'SUPPLIER-WARRANTY-1').supplier_warranty_ends_at,
        '2027-09-30T00:00:00.000Z',
      )
    } finally {
      f.db.close()
    }
  })

  it('uses FEFO once for sales issues and preserves provenance through transfers and partial returns', async () => {
    const f = await fixture({ after() {} })
    try {
      const skuId = (
        await f.command('sku.create', {
          sku: 'CAM-4K',
          name: 'Camera An Ninh AI 4K',
          warrantyMonths: 12,
          cost: 100,
        })
      ).result.id
      const receive = async (quantity, supplierWarrantyEndsAt) => {
        const documentId = await f.document('receipt', [
          { skuId, quantity, unitCost: 100, supplierWarrantyEndsAt },
        ])
        await f.post(documentId)
        return documentId
      }

      const olderReceipt = await receive(3, '2027-03-01T00:00:00.000Z')
      const newerReceipt = await receive(7, '2027-11-20T00:00:00.000Z')
      const lots = f.db.prepare(
        'SELECT id,source_document_id,received_at,warranty_ends_at FROM stock_lots WHERE tenant_id=? AND sku_id=? ORDER BY created_at,id',
      )
      const firstLot = lots.all(f.actor.tenantId, skuId)[0]
      const secondLot = lots.all(f.actor.tenantId, skuId)[1]
      f.db
        .prepare(
          'UPDATE stock_lots SET received_at=?,warranty_ends_at=? WHERE tenant_id=? AND id=?',
        )
        .run('2026-03-01T00:00:00.000Z', '2027-03-01T00:00:00.000Z', f.actor.tenantId, firstLot.id)
      f.db
        .prepare(
          'UPDATE stock_lots SET received_at=?,warranty_ends_at=? WHERE tenant_id=? AND id=?',
        )
        .run('2026-11-20T00:00:00.000Z', '2027-11-20T00:00:00.000Z', f.actor.tenantId, secondLot.id)

      const issueId = await f.document('issue', [{ skuId, quantity: 3, unitCost: 0 }])
      await f.post(issueId)
      assert.equal(
        f.db
          .prepare('SELECT quantity_remaining FROM stock_lots WHERE tenant_id=? AND id=?')
          .get(f.actor.tenantId, firstLot.id).quantity_remaining,
        0,
      )
      assert.equal(
        f.db
          .prepare('SELECT quantity_remaining FROM stock_lots WHERE tenant_id=? AND id=?')
          .get(f.actor.tenantId, secondLot.id).quantity_remaining,
        7,
      )

      const returnId = await f.document('receipt', [{ skuId, quantity: 2, unitCost: 100 }], {
        returnToStock: true,
        sourceDocumentId: issueId,
        reference: 'return-1',
        reason: 'Customer return',
      })
      await f.post(returnId)
      assert.equal(
        f.db
          .prepare(
            `SELECT COUNT(*) AS count FROM stock_lot_movements
             WHERE tenant_id=? AND document_id=? AND kind='return' AND source_movement_id IS NOT NULL`,
          )
          .get(f.actor.tenantId, returnId).count,
        1,
      )

      const warehouse = (
        await f.command('warehouse.create', {
          code: 'DST',
          name: 'Destination',
        })
      ).result.id
      const targetLocation = f.db
        .prepare('SELECT id FROM locations WHERE tenant_id=? AND warehouse_id=?')
        .get(f.actor.tenantId, warehouse).id
      const transferId = await f.document(
        'transfer',
        [
          {
            skuId,
            quantity: 1,
            unitCost: 0,
            targetLocationId: targetLocation,
          },
        ],
        { targetWarehouseId: warehouse },
      )
      await f.post(transferId)
      await f.command('document.transfer_receive', { id: transferId })

      const destinationLot = f.db
        .prepare(
          `SELECT l.*,m.source_movement_id FROM stock_lots l
           JOIN stock_lot_movements m ON m.tenant_id=l.tenant_id AND m.lot_id=l.id
           WHERE l.tenant_id=? AND l.source_document_id=? AND m.kind='transfer_receive'`,
        )
        .get(f.actor.tenantId, transferId)
      const sourceLot = f.db
        .prepare('SELECT received_at,warranty_ends_at FROM stock_lots WHERE tenant_id=? AND id=?')
        .get(f.actor.tenantId, firstLot.id)
      assert.equal(destinationLot.received_at, sourceLot.received_at)
      assert.equal(destinationLot.warranty_ends_at, sourceLot.warranty_ends_at)
      assert.equal(destinationLot.supplier_warranty_ends_at, '2027-03-01T00:00:00.000Z')
      assert.equal(destinationLot.origin_lot_id, firstLot.id)
      assert.ok(destinationLot.source_movement_id)

      const balance = (warehouseId, locationId) =>
        f.db
          .prepare(
            'SELECT on_hand FROM balances WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=?',
          )
          .get(f.actor.tenantId, warehouseId, locationId, skuId)?.on_hand ?? 0
      for (const row of f.db
        .prepare(
          `SELECT warehouse_id,location_id FROM balances
           WHERE tenant_id=? AND sku_id=?`,
        )
        .all(f.actor.tenantId, skuId)) {
        const lotTotal = f.db
          .prepare(
            `SELECT COALESCE(SUM(quantity_remaining),0) AS quantity
             FROM stock_lots WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=?`,
          )
          .get(f.actor.tenantId, row.warehouse_id, row.location_id, skuId).quantity
        assert.equal(lotTotal, balance(row.warehouse_id, row.location_id))
      }
      assert.notEqual(olderReceipt, newerReceipt)
      assert.equal(
        f.db
          .prepare(
            `SELECT COUNT(*) AS count FROM stock_lot_movements m
             JOIN ledger l ON l.tenant_id=m.tenant_id AND l.id=m.ledger_id
             WHERE m.tenant_id=? AND m.document_id=? AND m.kind='issue'`,
          )
          .get(f.actor.tenantId, issueId).count,
        1,
      )
    } finally {
      f.db.close()
    }
  })

  it('rejects a partial return that exceeds the unreturned source lot quantity', async () => {
    const f = await fixture({ after() {} })
    try {
      await f.receipt(2)
      const issue = await f.document('issue', [{ skuId: f.sku, quantity: 2, unitCost: 0 }])
      await f.post(issue)
      const partialReturn = await f.document(
        'receipt',
        [{ skuId: f.sku, quantity: 1, unitCost: 100 }],
        {
          returnToStock: true,
          sourceDocumentId: issue,
          reference: 'return-first',
          reason: 'Customer return',
        },
      )
      await f.post(partialReturn)
      const excessReturn = await f.document(
        'receipt',
        [{ skuId: f.sku, quantity: 2, unitCost: 100 }],
        {
          returnToStock: true,
          sourceDocumentId: issue,
          reference: 'return-excess',
          reason: 'Customer return',
        },
      )
      await f.command('document.approve', { id: excessReturn })
      await assert.rejects(
        () => f.command('document.post', { id: excessReturn }),
        errorCode('RETURN_QUANTITY_EXCEEDED'),
      )
    } finally {
      f.db.close()
    }
  })
})
