export function createInventorySnapshot({ db, helpers, sales, purchaseLinePending }) {
  const {
    add,
    own,
    integer,
    record,
    authorize,
    requireRecord,
    configuration,
    keys,
    all,
    get,
    activityInputs,
    permissionsForUser,
  } = helpers
  function activityMetrics(actor, warehouses, skus, balances, documents, purchaseOrders) {
    const { period30, dailyMovements, pendingIncoming, activeSkus, skuActivity, aggregates } =
      activityInputs(actor, warehouses, skus, balances, documents, purchaseOrders)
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

  function snapshotData(actor, filters = {}) {
    keys(filters, ['warehouseId', 'skuId', 'ledgerLimit', 'beforeSequence'])
    const tenant = record(get('SELECT * FROM tenants WHERE id = ?', actor.tenantId))
    tenant.config = configuration(actor.tenantId)
    const actorPermissions = permissionsForUser(db, actor.tenantId, actor.userId, actor.role)
    const rows = (table, order = '') =>
      all(`SELECT * FROM ${table} WHERE tenant_id = ? ${order}`, actor.tenantId).map(record)
    const warehouses = rows('warehouses', 'ORDER BY code')
    const locations = rows('locations', 'ORDER BY warehouse_id,code')
    const suppliers = rows('suppliers', 'ORDER BY code')
    const skus = rows('inventory_skus', 'ORDER BY sku')
    const lastMovement = all(
      `SELECT warehouse_id,location_id,sku_id,MAX(created_at) AS last_movement_at,
      MAX(CASE WHEN kind='receipt' THEN created_at END) AS last_receipt_at,
      MAX(CASE WHEN kind='issue' THEN created_at END) AS last_issue_at
      FROM ledger WHERE tenant_id=? AND quantity != 0 GROUP BY warehouse_id,location_id,sku_id`,
      actor.tenantId,
    )
    const staleDays = tenant.config.staleDays
    const balances = rows('balances').map((row) => {
      const activity = lastMovement.find(
        (item) =>
          item.warehouse_id === row.warehouseId &&
          item.location_id === row.locationId &&
          item.sku_id === row.skuId,
      )
      const lastMovementAt = activity?.last_movement_at ?? row.updatedAt
      const lastReceiptAt = activity?.last_receipt_at ?? null
      const lastIssueAt = activity?.last_issue_at ?? null
      const lastReceiptOrIssue =
        [lastReceiptAt, lastIssueAt].filter(Boolean).sort().at(-1) ?? lastMovementAt
      const daysSinceLastMovement = Math.max(
        0,
        Math.floor((Date.now() - Date.parse(lastMovementAt)) / 86400000),
      )
      const daysSinceReceiptOrIssue = Math.max(
        0,
        Math.floor((Date.now() - Date.parse(lastReceiptOrIssue)) / 86400000),
      )
      return {
        ...row,
        available: row.onHand - row.reserved - row.damaged - row.warranty,
        averageCost: row.onHand ? Math.round(row.inventoryValue / row.onHand) : 0,
        lastMovementAt,
        lastReceiptAt,
        lastIssueAt,
        daysSinceLastMovement,
        daysSinceReceiptOrIssue,
        stale: row.onHand > 0 && daysSinceReceiptOrIssue >= staleDays,
      }
    })
    const documentLines = rows('stock_document_lines')
    const purchaseOrderLines = rows(
      'purchase_order_lines',
      'ORDER BY purchase_order_id,line_number',
    )
    const purchaseOrderReceipts = rows('purchase_order_receipts')
    const purchaseReceiptLines = rows('purchase_receipt_lines')
    const reservationAllocations = rows('reservation_allocations')
    const purchaseOrders = rows('purchase_orders', 'ORDER BY created_at DESC,id DESC').map(
      (row) => ({
        ...row,
        lines: purchaseOrderLines
          .filter((line) => line.purchaseOrderId === row.id)
          .map((line) => ({
            ...line,
            outstandingQuantity: line.quantity - line.receivedQuantity,
            pendingReceiptQuantity: purchaseLinePending(actor.tenantId, line.id),
          })),
        receiptDocumentIds: purchaseOrderReceipts
          .filter((link) => link.purchaseOrderId === row.id)
          .map((link) => link.documentId),
      }),
    )
    const requestRows = actorPermissions.includes('purchaseRequest.manage')
      ? rows('stock_restock_requests', 'ORDER BY created_at DESC,id DESC')
      : actorPermissions.includes('purchaseRequest.read')
        ? all(
            'SELECT * FROM stock_restock_requests WHERE tenant_id=? AND created_by=? ORDER BY created_at DESC,id DESC',
            actor.tenantId,
            actor.userId,
          ).map(record)
        : []
    const requestLines = rows('stock_restock_request_lines', 'ORDER BY request_id,line_number')
    const purchaseRequests = requestRows.map((request) => {
      const order = get(
        "SELECT id,number,status FROM purchase_orders WHERE tenant_id=? AND restock_request_id=? AND status!='cancelled' ORDER BY created_at DESC,id DESC LIMIT 1",
        actor.tenantId,
        request.id,
      )
      const status = order ? (order.status === 'draft' ? 'proposed' : order.status) : request.status
      return {
        ...request,
        status,
        purchaseOrderId: order?.id ?? null,
        purchaseOrderNumber: order?.number ?? null,
        lines: requestLines
          .filter((line) => line.requestId === request.id)
          .map((line) => ({
            id: line.id,
            skuId: line.skuId,
            requestedQuantity: line.requestedQuantity,
          })),
      }
    })
    const returnSources = rows('stock_document_returns')
    const documents = rows('stock_documents', 'ORDER BY created_at DESC,id DESC').map((row) => ({
      ...row,
      sourceDocumentId:
        returnSources.find((source) => source.documentId === row.id)?.sourceDocumentId ?? null,
      purchaseOrderId: (() => {
        const link = purchaseReceiptLines.find((link) =>
          documentLines.some(
            (line) => line.id === link.documentLineId && line.documentId === row.id,
          ),
        )
        return (
          purchaseOrderLines.find((line) => line.id === link?.purchaseOrderLineId)
            ?.purchaseOrderId ?? null
        )
      })(),
      lines: documentLines
        .filter((line) => line.documentId === row.id)
        .map((line) => ({
          ...line,
          purchaseOrderLineId:
            purchaseReceiptLines.find((link) => link.documentLineId === line.id)
              ?.purchaseOrderLineId ?? null,
          reservationAllocations: reservationAllocations.filter(
            (allocation) => allocation.documentLineId === line.id,
          ),
        })),
    }))
    const countsLines = rows('stock_count_lines')
    const counts = rows('stock_counts', 'ORDER BY created_at DESC').map((row) => ({
      ...row,
      lines: countsLines.filter((line) => line.countId === row.id),
    }))
    const reservations = rows('reservations', 'ORDER BY created_at DESC')
    const serialIssues = rows('serial_issues', 'ORDER BY sequence DESC')
    const serials = rows('serials', 'ORDER BY serial_number').map((serial) => {
      const issue = serialIssues.find((issue) => issue.serialId === serial.id)
      return {
        ...serial,
        warrantyMonths: issue?.warrantyMonths ?? null,
        warrantyStartAt: issue?.createdAt ?? null,
        warrantyEndAt: issue?.warrantyEndsAt ?? null,
      }
    })
    const warranties = rows('warranties', 'ORDER BY created_at DESC')
    const ledgerLimit = integer(filters.ledgerLimit ?? 200, 'Giới hạn sổ kho', 1, 1000)
    let ledgerSql = 'SELECT * FROM ledger WHERE tenant_id = ?'
    const params = [actor.tenantId]
    if (own(filters, 'warehouseId')) {
      requireRecord('warehouses', actor.tenantId, filters.warehouseId, 'Kho')
      ledgerSql += ' AND warehouse_id = ?'
      params.push(filters.warehouseId)
    }
    if (own(filters, 'skuId')) {
      requireRecord('inventory_skus', actor.tenantId, filters.skuId, 'SKU')
      ledgerSql += ' AND sku_id = ?'
      params.push(filters.skuId)
    }
    if (filters.beforeSequence !== undefined) {
      ledgerSql += ' AND sequence < ?'
      params.push(integer(filters.beforeSequence, 'Mốc sổ kho', 1))
    }
    const ledger = all(`${ledgerSql} ORDER BY sequence DESC LIMIT ?`, ...params, ledgerLimit).map(
      record,
    )
    const auditEvents = rows('audit_events', 'ORDER BY sequence DESC LIMIT 100')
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
    const metrics = {
      ...totals,
      ...activityMetrics(actor, warehouses, skus, balances, documents, purchaseOrders),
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
    return {
      tenant,
      actor: { userId: actor.userId, role: actor.role },
      permissions: actorPermissions,
      ...sales.snapshot(actor),
      warehouses,
      locations,
      suppliers,
      skus,
      balances,
      documents,
      purchaseRequests,
      purchaseOrders: actorPermissions.some((permission) =>
        [
          'purchaseOrder.create',
          'purchaseOrder.approve',
          'purchaseOrder.cancel',
          'purchaseOrder.receive',
        ].includes(permission),
      )
        ? purchaseOrders
        : [],
      ledger,
      reservations,
      counts,
      serials,
      warranties,
      auditEvents,
      metrics,
      pagination: {
        ledgerLimit,
        nextBeforeSequence: ledger.length === ledgerLimit ? ledger.at(-1).sequence : null,
      },
    }
  }

  return {
    snapshotData,
    snapshot(actor, filters = {}) {
      // A read transaction keeps metrics and rows on one consistent database snapshot.
      db.exec('BEGIN')
      try {
        const result = snapshotData(authorize(actor), filters)
        db.exec('COMMIT')
        return result
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
  }
}
