function parseNonNegativeInteger(value, label) {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^\d+(?:\.0+)?$/.test(value.trim())
        ? Number(value)
        : Number.NaN

  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new TypeError(`${label} must be a non-negative safe integer`)
  }

  return parsed
}

function parseVndPrice(price) {
  if (price === undefined || price === null) return null
  if (typeof price !== 'object' || Array.isArray(price))
    throw new TypeError('TikTok Shop price must be an object')
  if (price.currency !== 'VND') return null

  const value = price.sale_price ?? price.tax_exclusive_price
  if (value === undefined || value === null || value === '') return null
  return parseNonNegativeInteger(value, 'VND price')
}

export function parseTikTokShopStock(sku) {
  if (sku === null || typeof sku !== 'object' || Array.isArray(sku)) {
    throw new TypeError('TikTok Shop SKU must be an object')
  }

  let remoteQuantity = null
  let warehouseBreakdown = []
  let inventoryKnown = false

  if (sku.inventory !== undefined && sku.inventory !== null) {
    if (!Array.isArray(sku.inventory)) {
      throw new TypeError('TikTok Shop inventory must be an array')
    }

    const quantities = new Map()
    let total = 0
    for (const inventory of sku.inventory) {
      if (inventory === null || typeof inventory !== 'object' || Array.isArray(inventory)) {
        throw new TypeError('TikTok Shop inventory entry must be an object')
      }
      const quantity = parseNonNegativeInteger(inventory.quantity, 'Inventory quantity')
      const warehouseId = inventory.warehouse_id
      if (typeof warehouseId !== 'string' && typeof warehouseId !== 'number') {
        throw new TypeError('Inventory warehouse_id must be a string or number')
      }
      const id = String(warehouseId)
      const combined = (quantities.get(id) ?? 0) + quantity
      total += quantity
      if (!Number.isSafeInteger(combined) || !Number.isSafeInteger(total)) {
        throw new TypeError('Inventory total exceeds the safe integer range')
      }
      quantities.set(id, combined)
    }
    inventoryKnown = true
    remoteQuantity = total
    warehouseBreakdown = [...quantities.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([warehouseId, quantity]) => ({ warehouseId, quantity }))
  }

  return {
    inventoryKnown,
    remoteQuantity,
    warehouseBreakdown,
    remotePriceVnd: parseVndPrice(sku.price),
    priceProvided: sku.price !== undefined && sku.price !== null,
  }
}
