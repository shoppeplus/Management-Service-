const MAX_ROWS = 10000
const dayStart = (value) => (value ? `${value}T00:00:00.000Z` : null)
const dayEnd = (value) => (value ? `${value}T23:59:59.999Z` : null)
const inDateRange = (value, filters) => {
  if (!filters.fromDate && !filters.toDate) return true
  if (!value) return false
  const date = String(value)
  return (
    (!filters.fromDate || date >= dayStart(filters.fromDate)) &&
    (!filters.toDate || date <= dayEnd(filters.toDate))
  )
}
const aggregateBalances = (balances) => {
  const result = new Map()
  for (const row of balances) {
    const total = result.get(row.skuId) ?? {
      onHand: 0,
      reserved: 0,
      available: 0,
      stale: false,
    }
    total.onHand += row.onHand
    total.reserved += row.reserved
    total.available += row.available
    total.stale ||= Boolean(row.stale)
    result.set(row.skuId, total)
  }
  return result
}
const matchesStockState = (row, sku, filters) => {
  if (filters.lowOrStale) return row.available <= (sku?.reorderPoint ?? 0) || Boolean(row.stale)
  if (filters.stockState === 'all') return true
  if (filters.stockState === 'in_stock') return row.available > 0
  if (filters.stockState === 'out_of_stock') return row.available <= 0
  if (filters.stockState === 'low_stock') return row.available <= (sku?.reorderPoint ?? 0)
  return Boolean(row.stale)
}
const warehouseName = (snapshot, id) =>
  snapshot.warehouses.find((warehouse) => warehouse.id === id)?.name ?? ''
const skuRecord = (snapshot, id) => snapshot.skus.find((sku) => sku.id === id)

const makeBalanceRows = (snapshot, filters, skus) => {
  const skuById = new Map(skus.map((sku) => [sku.id, sku]))
  const rows = snapshot.balances.filter(
    (row) =>
      skuById.has(row.skuId) &&
      (!filters.warehouseId || row.warehouseId === filters.warehouseId) &&
      (filters.groupBySku || matchesStockState(row, skuById.get(row.skuId), filters)),
  )
  if (filters.groupBySku) {
    const grouped = new Map()
    for (const row of rows) {
      const current = grouped.get(row.skuId) ?? {
        skuId: row.skuId,
        onHand: 0,
        reserved: 0,
        available: 0,
        damaged: 0,
        warranty: 0,
        inventoryValue: 0,
        stale: false,
      }
      for (const key of ['onHand', 'reserved', 'available', 'damaged', 'warranty'])
        current[key] += row[key]
      current.inventoryValue += row.inventoryValue ?? 0
      current.stale ||= Boolean(row.stale)
      grouped.set(row.skuId, current)
    }
    return [...grouped.values()]
      .filter((row) => matchesStockState(row, skuById.get(row.skuId), filters))
      .map((row) => {
        const sku = skuById.get(row.skuId)
        return {
          ...row,
          sku: sku?.sku ?? '',
          name: sku?.name ?? '',
          category: sku?.category ?? '',
          subCategory: sku?.subCategory ?? '',
          warehouse: 'Tất cả kho',
          location: 'Gộp theo SKU',
          averageCost: row.onHand ? Math.round(row.inventoryValue / row.onHand) : 0,
        }
      })
  }
  return rows.map((row) => {
    const sku = skuById.get(row.skuId)
    return {
      warehouseId: row.warehouseId,
      locationId: row.locationId,
      skuId: row.skuId,
      onHand: row.onHand,
      reserved: row.reserved,
      available: row.available,
      damaged: row.damaged,
      warranty: row.warranty,
      averageCost: row.averageCost,
      inventoryValue: row.inventoryValue,
      stale: row.stale,
      updatedAt: row.updatedAt,
      nearestWarrantyEndsAt: row.nearestWarrantyEndsAt,
      lastMovementAt: row.lastMovementAt,
      lastReceiptAt: row.lastReceiptAt,
      lastIssueAt: row.lastIssueAt,
      daysSinceLastMovement: row.daysSinceLastMovement,
      daysSinceReceiptOrIssue: row.daysSinceReceiptOrIssue,
      sku: sku?.sku ?? '',
      name: sku?.name ?? '',
      category: sku?.category ?? '',
      subCategory: sku?.subCategory ?? '',
      warehouse: warehouseName(snapshot, row.warehouseId),
      location: snapshot.locations.find((item) => item.id === row.locationId)?.code ?? '',
    }
  })
}
const makeSkuRows = (filters, skus, totals) =>
  skus
    .filter((sku) =>
      matchesStockState(totals.get(sku.id) ?? { available: 0, stale: false }, sku, filters),
    )
    .map((sku) => {
      const total = totals.get(sku.id)
      return {
        id: sku.id,
        sku: sku.sku,
        name: sku.name,
        category: sku.category,
        subCategory: sku.subCategory,
        unit: sku.unit,
        fulfillmentMode: sku.fulfillmentMode,
        price: sku.price,
        cost: sku.cost,
        reorderPoint: sku.reorderPoint,
        maxStock: sku.maxStock,
        leadTimeDays: sku.leadTimeDays ?? 0,
        serialTracked: Boolean(sku.serialTracked),
        warrantyMonths: sku.warrantyMonths ?? 0,
        imageUrl: sku.imageUrl ?? '',
        description: sku.description ?? '',
        active: sku.active,
        onHand: total?.onHand ?? 0,
        reserved: total?.reserved ?? 0,
        available: total?.available ?? 0,
        stale: total?.stale ?? false,
      }
    })
const makeDocumentRows = (snapshot, filters, skuIds) =>
  snapshot.documents
    .filter(
      (document) =>
        (!filters.warehouseId ||
          document.warehouseId === filters.warehouseId ||
          document.targetWarehouseId === filters.warehouseId) &&
        inDateRange(document.postedAt ?? document.createdAt, filters),
    )
    .flatMap((document) =>
      document.lines
        .filter((line) => skuIds.has(line.skuId))
        .map((line) => {
          const sku = skuRecord(snapshot, line.skuId)
          return {
            documentNumber: document.number,
            type: document.type,
            status: document.status,
            warehouse: warehouseName(snapshot, document.warehouseId),
            targetWarehouse: warehouseName(snapshot, document.targetWarehouseId),
            reference: document.reference,
            reason: document.reason,
            createdAt: document.createdAt,
            postedAt: document.postedAt,
            sku: sku?.sku ?? '',
            name: sku?.name ?? '',
            category: sku?.category ?? '',
            quantity: line.quantity,
            unitCost: line.unitCost,
            inventoryValue: line.inventoryValue,
          }
        }),
    )
const makeLedgerRows = async (asyncDb, snapshot, filters, skuIds) => {
  const values = [snapshot.tenant.id, JSON.stringify([...skuIds])]
  const where = ['l.tenant_id=?', 'l.sku_id IN (SELECT value FROM json_each(?))']
  if (filters.warehouseId) {
    where.push('l.warehouse_id=?')
    values.push(filters.warehouseId)
  }
  if (filters.fromDate) {
    where.push('l.created_at>=?')
    values.push(dayStart(filters.fromDate))
  }
  if (filters.toDate) {
    where.push('l.created_at<=?')
    values.push(dayEnd(filters.toDate))
  }
  const predicate = where.join(' AND ')
  const [countRow, rows] = await Promise.all([
    asyncDb.prepare(`SELECT COUNT(*) AS count FROM ledger l WHERE ${predicate}`).get(...values),
    asyncDb
      .prepare(
        `SELECT l.sequence,l.created_at AS createdAt,l.kind,l.quantity,
          l.reservation_id AS reservationId,l.reserved_delta AS reservedDelta,l.reserved_after AS reservedAfter,
          l.on_hand_after AS onHandAfter,l.value_change AS valueChange,
          l.value_after AS valueAfter,l.document_id AS documentId,
          w.name AS warehouse,loc.code AS location,s.sku,s.name,s.category
        FROM ledger l
        JOIN inventory_skus s ON s.tenant_id=l.tenant_id AND s.id=l.sku_id
        LEFT JOIN warehouses w ON w.tenant_id=l.tenant_id AND w.id=l.warehouse_id
        LEFT JOIN locations loc ON loc.tenant_id=l.tenant_id AND loc.id=l.location_id
        WHERE ${predicate}
        ORDER BY l.sequence DESC LIMIT ?`,
      )
      .all(...values, MAX_ROWS),
  ])
  return { rows, totalRows: Number(countRow?.count ?? 0) }
}
const makePurchaseOrderRows = async (asyncDb, snapshot, filters, skuIds) => {
  const [allOrders, allLines] = await Promise.all([
    asyncDb
      .prepare(
        `SELECT id,number,warehouse_id AS warehouseId,supplier_id AS supplierId,status,
          reference,created_at AS createdAt
        FROM purchase_orders WHERE tenant_id=? ORDER BY created_at DESC,id DESC`,
      )
      .all(snapshot.tenant.id),
    asyncDb
      .prepare(
        `SELECT purchase_order_id AS purchaseOrderId,sku_id AS skuId,quantity,
          unit_cost AS unitCost,received_quantity AS receivedQuantity
        FROM purchase_order_lines WHERE tenant_id=?`,
      )
      .all(snapshot.tenant.id),
  ])
  const orders = allOrders.filter(
    (order) =>
      (!filters.warehouseId || order.warehouseId === filters.warehouseId) &&
      inDateRange(order.createdAt, filters),
  )
  const orderIds = new Set(orders.map((order) => order.id))
  const lines = allLines.filter(
    (line) => orderIds.has(line.purchaseOrderId) && skuIds.has(line.skuId),
  )
  const suppliers = new Map(snapshot.suppliers.map((supplier) => [supplier.id, supplier.name]))
  return orders.flatMap((order) =>
    lines
      .filter((line) => line.purchaseOrderId === order.id)
      .map((line) => {
        const sku = skuRecord(snapshot, line.skuId)
        return {
          number: order.number,
          status: order.status,
          warehouse: warehouseName(snapshot, order.warehouseId),
          supplier: suppliers.get(order.supplierId) ?? '',
          reference: order.reference,
          createdAt: order.createdAt,
          sku: sku?.sku ?? '',
          name: sku?.name ?? '',
          category: sku?.category ?? '',
          quantity: line.quantity,
          unitCost: line.unitCost,
          receivedQuantity: line.receivedQuantity,
          outstandingQuantity: line.quantity - line.receivedQuantity,
        }
      }),
  )
}
const makeCountReservationRows = (snapshot, filters, skuIds) => {
  const counts = snapshot.counts
    .filter((count) => !filters.warehouseId || count.warehouseId === filters.warehouseId)
    .filter((count) => inDateRange(count.createdAt, filters))
    .flatMap((count) =>
      (count.lines ?? [])
        .filter((line) => skuIds.has(line.skuId))
        .map((line) => {
          const sku = skuRecord(snapshot, line.skuId)
          return {
            recordType: 'Kiểm kê',
            id: count.id,
            createdAt: count.createdAt,
            warehouse: warehouseName(snapshot, count.warehouseId),
            sku: sku?.sku ?? '',
            name: sku?.name ?? '',
            status: count.status,
            expectedQuantity: line.expectedQuantity,
            countedQuantity: line.countedQuantity,
          }
        }),
    )
  const reservations = snapshot.reservations
    .filter((row) => skuIds.has(row.skuId))
    .filter((row) => !filters.warehouseId || row.warehouseId === filters.warehouseId)
    .map((row) => {
      const sku = skuRecord(snapshot, row.skuId)
      return {
        recordType: 'Giữ hàng',
        id: row.id,
        createdAt: row.createdAt,
        warehouse: warehouseName(snapshot, row.warehouseId),
        sku: sku?.sku ?? '',
        name: sku?.name ?? '',
        status: row.status,
        quantity: row.quantity,
        reference: row.reference,
      }
    })
    .filter((row) => inDateRange(row.createdAt, filters))
  return [...counts, ...reservations]
}
const makeSerialWarrantyRows = (snapshot, filters, skuIds) => {
  const warrantiesBySerial = new Map(snapshot.warranties.map((row) => [row.serialId, row]))
  return snapshot.serials
    .filter((row) => skuIds.has(row.skuId))
    .filter((row) => !filters.warehouseId || row.warehouseId === filters.warehouseId)
    .map((row) => {
      const sku = skuRecord(snapshot, row.skuId)
      const warranty = warrantiesBySerial.get(row.id)
      return {
        recordType: warranty ? 'Bảo hành' : 'Serial',
        createdAt: warranty?.createdAt ?? row.createdAt ?? row.warrantyStartAt,
        serialNumber: row.serialNumber,
        sku: sku?.sku ?? '',
        name: sku?.name ?? '',
        warehouse: warehouseName(snapshot, row.warehouseId),
        status: warranty?.status ?? row.status,
        warrantyStartAt: row.warrantyStartAt,
        warrantyEndAt: row.warrantyEndAt,
        customerName: warranty?.customerName,
        issue: warranty?.issue,
      }
    })
    .filter((row) => inDateRange(row.createdAt, filters))
}

export async function buildExportDatasets(asyncDb, snapshot, filters, matchingSkus, requested) {
  const totals = aggregateBalances(
    snapshot.balances.filter(
      (row) => !filters.warehouseId || row.warehouseId === filters.warehouseId,
    ),
  )
  const skuIds = new Set(matchingSkus.map((sku) => sku.id))
  const entries = await Promise.all(
    requested.map(async (dataset) => {
      if (dataset === 'stock_balances')
        return [dataset, makeBalanceRows(snapshot, filters, matchingSkus)]
      if (dataset === 'sku_catalog') return [dataset, makeSkuRows(filters, matchingSkus, totals)]
      if (dataset === 'stock_documents')
        return [dataset, makeDocumentRows(snapshot, filters, skuIds)]
      if (dataset === 'ledger')
        return [dataset, await makeLedgerRows(asyncDb, snapshot, filters, skuIds)]
      if (dataset === 'purchase_orders')
        return [dataset, await makePurchaseOrderRows(asyncDb, snapshot, filters, skuIds)]
      if (dataset === 'counts_and_reservations')
        return [dataset, makeCountReservationRows(snapshot, filters, skuIds)]
      return [dataset, makeSerialWarrantyRows(snapshot, filters, skuIds)]
    }),
  )
  return Object.fromEntries(entries)
}
