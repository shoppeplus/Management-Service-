export interface ProductOrderLine {
  productId: string
  quantity: number
}

export interface SalesDraftPayloadLine {
  skuId: string
  quantity: number
  locationId?: string
  customerWarrantyMonths: number | null
}

export type MergeProductResult =
  | { ok: true; items: ProductOrderLine[]; mergedCount: number }
  | { ok: false; productId: string; total: number }

export type MergeSalesResult =
  | { ok: true; lines: SalesDraftPayloadLine[]; mergedCount: number }
  | { ok: false; reason: 'conflict' | 'overflow'; skuId: string; total?: number }

export function duplicateLineIndexes(ids: readonly string[]): Set<number> {
  const seen = new Set<string>()
  const duplicates = new Set<number>()
  for (const [index, id] of ids.entries()) {
    if (!id) continue
    if (seen.has(id)) duplicates.add(index)
    else seen.add(id)
  }
  return duplicates
}

export function mergeOrderProductLines(
  lines: readonly ProductOrderLine[],
  maxQuantity = 999,
): MergeProductResult {
  const merged = new Map<string, ProductOrderLine>()
  let mergedCount = 0
  for (const line of lines) {
    const existing = merged.get(line.productId)
    if (!existing) {
      merged.set(line.productId, { productId: line.productId, quantity: line.quantity })
      continue
    }
    const total = existing.quantity + line.quantity
    if (!Number.isSafeInteger(total) || total > maxQuantity)
      return { ok: false, productId: line.productId, total }
    existing.quantity = total
    mergedCount += 1
  }
  return { ok: true, items: [...merged.values()], mergedCount }
}

export function mergeSalesOrderLines(
  lines: readonly SalesDraftPayloadLine[],
  maxQuantity = 999999,
): MergeSalesResult {
  const merged = new Map<string, SalesDraftPayloadLine>()
  let mergedCount = 0
  for (const line of lines) {
    const existing = merged.get(line.skuId)
    if (!existing) {
      merged.set(line.skuId, { ...line })
      continue
    }
    if (
      (existing.locationId ?? '') !== (line.locationId ?? '') ||
      existing.customerWarrantyMonths !== line.customerWarrantyMonths
    )
      return { ok: false, reason: 'conflict', skuId: line.skuId }
    const total = existing.quantity + line.quantity
    if (!Number.isSafeInteger(total) || total > maxQuantity)
      return { ok: false, reason: 'overflow', skuId: line.skuId, total }
    existing.quantity = total
    mergedCount += 1
  }
  return { ok: true, lines: [...merged.values()], mergedCount }
}
