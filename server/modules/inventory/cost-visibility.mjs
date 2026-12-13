// Includes journal valuations and purchase prices copied into nested command audit details.
const costFields = new Set([
  'cost',
  'unitCost',
  'averageCost',
  'inventoryValue',
  'totalInventoryValue',
  'staleInventoryValue',
  'inTransitValue',
  'valueChange',
  'valueAfter',
  'receiptValue',
  'issueValue',
  'unitValue',
])

export function withoutInventoryCosts(snapshot) {
  function redact(value) {
    if (Array.isArray(value)) return value.map(redact)
    if (!value || typeof value !== 'object') return value
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !costFields.has(key))
        .map(([key, item]) => [key, redact(item)]),
    )
  }
  const result = redact(snapshot)
  for (const incoming of result.metrics.pendingIncoming) delete incoming.value
  return result
}
