import { hasProductScope } from '../../lib/product-visibility.mjs'

export async function activityMetrics(
  add,
  activityInputs,
  actor,
  warehouses,
  skus,
  balances,
  documents,
  purchaseOrders,
) {
  const { period30, dailyMovements, pendingIncoming, activeSkus, skuActivity, aggregates } =
    await activityInputs(actor, warehouses, skus, balances, documents, purchaseOrders)
  const replenishmentSuggestions = skuActivity.flatMap((row) => {
    // Ceil the lead-time consumption with integer arithmetic before applying the SKU's cap.
    const demand =
      (BigInt(row.issueQuantity30) * BigInt(row.leadTimeDays) + 29n) / 30n +
      BigInt(row.reorderPoint)
    const targetStock = Number(demand < BigInt(row.maxStock) ? demand : BigInt(row.maxStock))
    const quantity = Math.max(0, targetStock - row.available - row.pendingIncoming)
    return quantity > 0
      ? [
          {
            skuId: row.skuId,
            warehouseId: row.warehouseId,
            quantity,
            available: row.available,
            pendingIncoming: row.pendingIncoming,
            averageDailyIssue: row.avgDailyIssue,
            leadTimeDays: row.leadTimeDays,
            reorderPoint: row.reorderPoint,
            targetStock,
            rule: '30-day physical issue consumption × lead time + reorder point; capped at maximum; subtract available and pending incoming. Rule-based, not AI forecasting.',
          },
        ]
      : []
  })
  const remainingDonorStock = new Map(
    skuActivity.map((row) => [
      `${row.warehouseId}:${row.skuId}`,
      Math.max(0, row.available - row.reorderPoint),
    ]),
  )
  const transferSuggestions = []
  for (const need of replenishmentSuggestions) {
    let quantityNeeded = need.quantity
    for (const donor of skuActivity
      .filter((row) => row.skuId === need.skuId && row.warehouseId !== need.warehouseId)
      .sort((left, right) => right.available - left.available)) {
      const donorKey = `${donor.warehouseId}:${donor.skuId}`
      const quantity = Math.min(quantityNeeded, remainingDonorStock.get(donorKey) ?? 0)
      if (!quantity) continue
      transferSuggestions.push({
        skuId: need.skuId,
        fromWarehouseId: donor.warehouseId,
        toWarehouseId: need.warehouseId,
        quantity,
        rule: 'Move available stock above the source reorder point to a warehouse below its lead-time target. Suggestion only; approval and dispatch are required.',
      })
      remainingDonorStock.set(donorKey, remainingDonorStock.get(donorKey) - quantity)
      quantityNeeded -= quantity
      if (!quantityNeeded) break
    }
  }
  const globalAvailability = (productId) =>
    balances
      .filter((row) => row.skuId === productId)
      .reduce((sum, row) => add(sum, row.available), 0)
  const globalIssues = (productId) =>
    aggregates
      .filter((row) => row.sku_id === productId)
      .reduce((sum, row) => add(sum, row.issue_quantity_30), 0)
  const outOfStockSkuIds = activeSkus
    .filter((product) => globalAvailability(product.id) === 0)
    .map((product) => product.id)
  const belowMinimumSkuIds = activeSkus
    .filter((product) => globalAvailability(product.id) < product.reorderPoint)
    .map((product) => product.id)
  const slowMovingSkuIds = activeSkus
    .filter(
      (product) =>
        globalIssues(product.id) === 0 &&
        balances.some((row) => row.skuId === product.id && row.onHand > 0),
    )
    .map((product) => product.id)
  const fastMovingSkuIds = activeSkus
    .filter((product) => globalIssues(product.id) > Math.max(0, globalAvailability(product.id)))
    .map((product) => product.id)
  return {
    period30,
    dailyMovements,
    skuActivity,
    pendingIncoming,
    replenishmentSuggestions,
    transferSuggestions,
    outOfStockSkuIds,
    outOfStockCount: outOfStockSkuIds.length,
    belowMinimumSkuIds,
    belowMinimumCount: belowMinimumSkuIds.length,
    slowMovingSkuIds,
    fastMovingSkuIds,
    movementRules: {
      lowStock: 'available <= reorderPoint across all warehouses',
      belowMinimum: 'available < reorderPoint across all warehouses',
      slowMoving:
        'on-hand stock with zero physical issue quantity in the last 30 UTC calendar days',
      fastMoving:
        'physical issue quantity over 30 UTC calendar days exceeds current available units',
      consumption: 'Posted physical issue quantities; not confirmed sales or revenue.',
    },
  }
}

export function createActivityInputs({ all, get, now, record, add, multiply }) {
  return async (actor, warehouses, skus, balances, documents, purchaseOrders) => {
    const scoped = hasProductScope(actor.role)
    const skuFilter = scoped ? ' AND sku_id IN (SELECT value FROM json_each(?))' : ''
    const filterArgs = scoped ? [JSON.stringify(skus.map((sku) => sku.id))] : []
    const endAt = now()
    const start = new Date(endAt)
    start.setUTCHours(0, 0, 0, 0)
    start.setUTCDate(start.getUTCDate() - 29)
    const startAt = start.toISOString()
    // Aggregate the complete journal. The paginated ledger in the response is display-only.
    const aggregates = await all(
      `SELECT sku_id,warehouse_id,
      SUM(CASE WHEN kind='issue' AND created_at>=? AND created_at<=? THEN -quantity ELSE 0 END) AS issue_quantity_30,
      SUM(CASE WHEN kind='receipt' AND created_at>=? AND created_at<=? THEN quantity ELSE 0 END) AS receipt_quantity_30,
      MAX(CASE WHEN kind='receipt' THEN created_at END) AS last_receipt_at,
      MAX(CASE WHEN kind='issue' THEN created_at END) AS last_issue_at
      FROM ledger WHERE tenant_id=?${skuFilter} GROUP BY sku_id,warehouse_id`,
      startAt,
      endAt,
      startAt,
      endAt,
      actor.tenantId,
      ...filterArgs,
    )
    const periodRow = await get(
      `SELECT
      COALESCE(SUM(CASE WHEN kind='receipt' THEN quantity ELSE 0 END),0) AS receipt_quantity,
      COALESCE(SUM(CASE WHEN kind='receipt' THEN value_change ELSE 0 END),0) AS receipt_value,
      COALESCE(SUM(CASE WHEN kind='issue' THEN -quantity ELSE 0 END),0) AS issue_quantity,
      COALESCE(SUM(CASE WHEN kind='issue' THEN -value_change ELSE 0 END),0) AS issue_value
      FROM ledger WHERE tenant_id=? AND created_at>=? AND created_at<=?${skuFilter}`,
      actor.tenantId,
      startAt,
      endAt,
      ...filterArgs,
    )
    const period30 = {
      ...record(periodRow),
      startAt,
      endAt,
      basis: 'physical_issue_consumption',
      days: 30,
    }
    const groupedDays = (
      await all(
        `SELECT SUBSTR(created_at,1,10) AS date,
      SUM(CASE WHEN kind='receipt' THEN quantity ELSE 0 END) AS receipt_quantity,
      SUM(CASE WHEN kind='receipt' THEN value_change ELSE 0 END) AS receipt_value,
      SUM(CASE WHEN kind='issue' THEN -quantity ELSE 0 END) AS issue_quantity,
      SUM(CASE WHEN kind='issue' THEN -value_change ELSE 0 END) AS issue_value
      FROM ledger WHERE tenant_id=? AND created_at>=? AND created_at<=?${skuFilter} GROUP BY SUBSTR(created_at,1,10)`,
        actor.tenantId,
        startAt,
        endAt,
        ...filterArgs,
      )
    ).map(record)
    const dailyMovements = Array.from({ length: 30 }, (_, index) => {
      const date = new Date(start.getTime() + index * 86400000).toISOString().slice(0, 10)
      return (
        groupedDays.find((row) => row.date === date) ?? {
          date,
          receiptQuantity: 0,
          receiptValue: 0,
          issueQuantity: 0,
          issueValue: 0,
        }
      )
    })
    const pending = new Map()
    for (const document of documents) {
      const warehouseId =
        document.type === 'receipt' && document.status === 'approved' && !document.purchaseOrderId
          ? document.warehouseId
          : document.type === 'transfer' && document.status === 'in_transit'
            ? document.targetWarehouseId
            : null
      if (!warehouseId) continue
      for (const line of document.lines) {
        const key = `${warehouseId}:${line.skuId}`
        const row = pending.get(key) ?? { skuId: line.skuId, warehouseId, quantity: 0, value: 0 }
        row.quantity = add(row.quantity, line.quantity)
        row.value = add(
          row.value,
          document.type === 'transfer'
            ? line.inventoryValue
            : multiply(line.quantity, line.unitCost),
        )
        pending.set(key, row)
      }
    }
    for (const order of purchaseOrders.filter((row) =>
      ['approved', 'partial'].includes(row.status),
    )) {
      for (const line of order.lines) {
        const quantity = line.quantity - line.receivedQuantity
        if (!quantity) continue
        const key = `${order.warehouseId}:${line.skuId}`
        const row = pending.get(key) ?? {
          skuId: line.skuId,
          warehouseId: order.warehouseId,
          quantity: 0,
          value: 0,
        }
        row.quantity = add(row.quantity, quantity)
        row.value = add(row.value, multiply(quantity, line.unitCost))
        pending.set(key, row)
      }
    }
    const pendingIncoming = [...pending.values()]
    const activeSkus = skus.filter((product) => product.active)
    const activeWarehouses = warehouses.filter((warehouse) => warehouse.active)
    const activity = new Map(aggregates.map((row) => [`${row.warehouse_id}:${row.sku_id}`, row]))
    const balanceGroups = new Map()
    for (const row of balances) {
      const key = `${row.warehouseId}:${row.skuId}`
      const group = balanceGroups.get(key) ?? { onHand: 0, available: 0 }
      group.onHand = add(group.onHand, row.onHand)
      group.available = add(group.available, row.available)
      balanceGroups.set(key, group)
    }
    const skuActivity = activeWarehouses.flatMap((warehouse) =>
      activeSkus.map((product) => {
        const key = `${warehouse.id}:${product.id}`
        const row = activity.get(key)
        const group = balanceGroups.get(key) ?? { onHand: 0, available: 0 }
        const issueQuantity30 = row?.issue_quantity_30 ?? 0
        return {
          skuId: product.id,
          warehouseId: warehouse.id,
          ...group,
          issueQuantity30,
          receiptQuantity30: row?.receipt_quantity_30 ?? 0,
          avgDailyIssue: issueQuantity30 / 30,
          lastReceiptAt: row?.last_receipt_at ?? null,
          lastIssueAt: row?.last_issue_at ?? null,
          pendingIncoming: pending.get(key)?.quantity ?? 0,
          reorderPoint: product.reorderPoint,
          maxStock: product.maxStock,
          leadTimeDays: product.leadTimeDays,
        }
      }),
    )

    return {
      period30,
      dailyMovements,
      pending,
      pendingIncoming,
      activeSkus,
      activeWarehouses,
      skuActivity,
      aggregates,
    }
  }
}

export async function buildSnapshotMetrics({
  add,
  activityInputs,
  actor,
  warehouses,
  skus,
  balances,
  documents,
  purchaseOrders,
  reservations,
  warranties,
}) {
  const totals = balances.reduce(
    (total, row) => ({
      onHand: add(total.onHand, row.onHand),
      reserved: add(total.reserved, row.reserved),
      damaged: add(total.damaged, row.damaged),
      warranty: add(total.warranty, row.warranty),
      available: add(total.available, row.available),
      inventoryValue: add(total.inventoryValue, row.inventoryValue),
    }),
    { onHand: 0, reserved: 0, damaged: 0, warranty: 0, available: 0, inventoryValue: 0 },
  )
  const lowStock = skus.filter(
    (product) =>
      product.active &&
      balances
        .filter((row) => row.skuId === product.id)
        .reduce((sum, row) => add(sum, row.available), 0) <= product.reorderPoint,
  )
  const transitLines = documents
    .filter((item) => item.status === 'in_transit')
    .flatMap((item) => item.lines)
  const inTransitQuantity = transitLines.reduce((total, line) => add(total, line.quantity), 0)
  const inTransitValue = transitLines.reduce((total, line) => add(total, line.inventoryValue), 0)
  return {
    ...totals,
    ...(await activityMetrics(
      add,
      activityInputs,
      actor,
      warehouses,
      skus,
      balances,
      documents,
      purchaseOrders,
    )),
    inTransitQuantity,
    inTransitValue,
    totalInventoryValue: add(totals.inventoryValue, inTransitValue),
    staleBalanceCount: balances.filter((row) => row.stale).length,
    staleInventoryValue: balances
      .filter((row) => row.stale)
      .reduce((total, row) => add(total, row.inventoryValue), 0),
    skuCount: skus.filter((product) => product.active).length,
    warehouseCount: warehouses.filter((item) => item.active).length,
    lowStockCount: lowStock.length,
    lowStockSkuIds: lowStock.map((product) => product.id),
    pendingApprovalCount: documents.filter((item) => item.status === 'draft').length,
    inTransitCount: documents.filter((item) => item.status === 'in_transit').length,
    activeReservations: reservations.filter((item) => ['active', 'partial'].includes(item.status))
      .length,
    openPurchaseOrderCount: purchaseOrders.filter((item) =>
      ['approved', 'partial'].includes(item.status),
    ).length,
    openWarrantyCount: warranties.filter((item) => item.status !== 'returned').length,
  }
}
