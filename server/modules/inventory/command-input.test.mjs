import { it, expect } from 'vitest'
import { parseInventoryCommand } from './schema.mjs'
it.each([
  ['sku.create', { sku: 'A-1' }],
  ['sku.update', { sku: 'A-1' }],
  ['count.record', { id: 'c', lines: [{ skuId: 'x', countedQuantity: 1.1 }] }],
  ['count.create', { warehouseId: 'w' }],
  ['warranty.create', { customerName: 'An', issue: 'Lỗi sạc' }],
  ['warranty.transition', { id: 'w', status: 'lost', note: 'note' }],
  [
    'purchaseOrder.create',
    { warehouseId: 'w', supplierId: 's', lines: [{ skuId: 'x', quantity: 2, unitCost: -1 }] },
  ],
  ['purchaseOrder.receive', { id: 'p', lines: [{ purchaseOrderLineId: 'x', quantity: '2' }] }],
  ['purchaseRequest.create', { warehouseId: 'w', lines: [{ skuId: 'x', requestedQuantity: 0 }] }],
  ['warehouse.update', { id: 'w', active: 1 }],
  ['location.create', { warehouseId: 'w', name: 'abc' }],
  ['reservation.create', { warehouseId: 'w', skuId: 'x', quantity: 1.5, reference: 'x' }],
  ['supplier.update', { id: 's', name: 1 }],
  [
    'quality.reclassify',
    { warehouseId: 'w', skuId: 'x', quantity: 1, from: 'good', to: 'damaged', reason: 'abcde' },
  ],
  [
    'document.create',
    {
      type: 'issue',
      warehouseId: 'w',
      lines: [{ quantity: 1, skuId: 's', reservationIds: [false] }],
    },
  ],
  ['config.update', { config: { inventoryEnabled: 'yes' } }],
  ['sku.import', { warehouseId: 'w', rows: [false] }],
])('validates %s before execution', (action, input) => {
  expect(() => parseInventoryCommand({ action, input })).toThrow(
    expect.objectContaining({ name: 'DomainError' }),
  )
})
it('preserves zero counts, free goods and serial or order warranty paths', () => {
  for (const [action, input] of [
    ['count.record', { id: 'c', lines: [{ skuId: 'x', countedQuantity: 0, unitCost: 0 }] }],
    ['warranty.create', { customerName: 'An', issue: 'Lỗi sạc', serialId: 's' }],
    [
      'warranty.create',
      { customerName: 'An', issue: 'Lỗi sạc', salesOrderLineId: 'l', quantity: 2 },
    ],
    [
      'purchaseOrder.create',
      { warehouseId: 'w', supplierId: 's', lines: [{ skuId: 'x', quantity: 2, unitCost: 0 }] },
    ],
  ])
    expect(parseInventoryCommand({ action, input })).toEqual({ action, input })
})
