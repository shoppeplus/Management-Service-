import { it, expect } from 'vitest'
import { availableDatasets } from './exportSchema'

it('limits the export selection to effective permissions', () => {
  expect(availableDatasets([])).toEqual(expect.arrayContaining(['stock_balances', 'sku_catalog']))
  expect(availableDatasets([])).not.toContain('purchase_orders')
  expect(availableDatasets(['accounting.read'])).toContain('purchase_orders')
})
