import type { PurchaseOrderLine } from '../types/inventory'

export function purchaseValue(lines: PurchaseOrderLine[]) {
  let total = 0
  for (const line of lines) {
    if (line.unitCost === undefined) return undefined
    total += line.quantity * line.unitCost
    if (!Number.isSafeInteger(total)) return undefined
  }
  return total
}
