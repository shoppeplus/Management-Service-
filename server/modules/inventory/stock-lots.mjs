import { addWarrantyMonths } from './warranty-dates.mjs'

export function createStockLots(helpers) {
  const { fail, id, get, all, run } = helpers

  const insertMovement = (
    actor,
    { lotId, ledgerId, documentId, countId, sourceMovementId, quantity, kind, createdAt },
  ) =>
    run(
      `INSERT INTO stock_lot_movements(
        id,tenant_id,lot_id,ledger_id,document_id,count_id,source_movement_id,quantity,kind,created_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      id(),
      actor.tenantId,
      lotId,
      ledgerId,
      documentId ?? null,
      countId ?? null,
      sourceMovementId ?? null,
      quantity,
      kind,
      createdAt,
    )

  const insertLot = async (
    actor,
    {
      product,
      warehouseId,
      locationId,
      document,
      line,
      receivedAt,
      quantity,
      provenance,
      originLotId,
      sourceMovementId,
      warrantyMonths,
      warrantyEndsAt,
      supplierWarrantyEndsAt,
    },
  ) => {
    const lotId = id()
    await run(
      `INSERT INTO stock_lots(
        id,tenant_id,sku_id,warehouse_id,location_id,source_document_id,source_line_id,
        received_at,warranty_months,warranty_ends_at,supplier_warranty_ends_at,
        quantity_received,quantity_remaining,
        origin_lot_id,provenance,source_movement_id,created_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      lotId,
      actor.tenantId,
      product.id,
      warehouseId,
      locationId,
      document?.id ?? null,
      line?.id ?? null,
      receivedAt,
      warrantyMonths ?? product.warranty_months ?? null,
      warrantyEndsAt !== undefined
        ? warrantyEndsAt
        : addWarrantyMonths(receivedAt, product.warranty_months),
      supplierWarrantyEndsAt ?? line?.supplier_warranty_ends_at ?? null,
      quantity,
      quantity,
      originLotId ?? null,
      provenance,
      sourceMovementId ?? null,
      receivedAt,
    )
    return lotId
  }

  const increaseLot = (actor, lot, quantity) =>
    run(
      `UPDATE stock_lots SET quantity_remaining=quantity_remaining+?
       WHERE tenant_id=? AND id=? AND quantity_remaining+?<=quantity_received`,
      quantity,
      actor.tenantId,
      lot.id,
      quantity,
    )

  const consumeLots = async (actor, input) => {
    const warehouseId = input.document?.warehouse_id ?? input.count?.warehouse_id
    const locationId = input.line?.location_id ?? input.locationId
    const lots = await all(
      `SELECT * FROM stock_lots
       WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=? AND quantity_remaining>0
       ORDER BY warranty_ends_at IS NULL ASC,warranty_ends_at ASC,received_at ASC,id ASC`,
      actor.tenantId,
      warehouseId,
      locationId,
      input.product.id,
    )
    let remaining = -input.quantity
    for (const lot of lots) {
      if (!remaining) break
      const quantity = Math.min(remaining, lot.quantity_remaining)
      await run(
        `UPDATE stock_lots SET quantity_remaining=quantity_remaining-?
         WHERE tenant_id=? AND id=? AND quantity_remaining>=?`,
        quantity,
        actor.tenantId,
        lot.id,
        quantity,
      )
      await insertMovement(actor, {
        lotId: lot.id,
        ledgerId: input.ledgerId,
        documentId: input.document?.id,
        countId: input.count?.id,
        quantity: -quantity,
        kind:
          input.document?.type === 'transfer'
            ? 'transfer_dispatch'
            : input.count
              ? 'count_adjustment'
              : input.document?.type === 'adjustment'
                ? 'adjustment'
                : 'issue',
        createdAt: input.postedAt,
      })
      remaining -= quantity
    }
    if (remaining > 0)
      fail(
        'INSUFFICIENT_STOCK',
        'Số lượng lô khả dụng không đủ để ghi sổ; giao dịch đã bị hủy.',
        409,
      )
  }

  const receiveTransfer = async (actor, input) => {
    const dispatches = await all(
      `SELECT movement.id AS movement_id,movement.quantity,lot.*
       FROM stock_lot_movements movement
       JOIN ledger source_ledger
         ON source_ledger.tenant_id=movement.tenant_id AND source_ledger.id=movement.ledger_id
       JOIN stock_lots lot ON lot.tenant_id=movement.tenant_id AND lot.id=movement.lot_id
       WHERE movement.tenant_id=? AND movement.document_id=? AND movement.kind='transfer_dispatch'
         AND source_ledger.sku_id=? AND source_ledger.warehouse_id=? AND source_ledger.location_id=?
       ORDER BY movement.rowid`,
      actor.tenantId,
      input.document.id,
      input.product.id,
      input.document.warehouse_id,
      input.line.location_id,
    )
    const dispatchedQuantity = dispatches.reduce((total, row) => total - row.quantity, 0)
    if (dispatchedQuantity !== input.quantity)
      fail(
        'TRANSFER_LOT_PROVENANCE_MISSING',
        'Không thể nhận chuyển kho: thiếu phân bổ lô nguồn khớp số lượng.',
        409,
      )
    for (const dispatch of dispatches) {
      const quantity = -dispatch.quantity
      const lotId = await insertLot(actor, {
        product: input.product,
        warehouseId: input.document.target_warehouse_id,
        locationId: input.line.target_location_id,
        document: input.document,
        line: input.line,
        receivedAt: dispatch.received_at,
        quantity,
        provenance: 'transfer',
        originLotId: dispatch.origin_lot_id ?? dispatch.id,
        sourceMovementId: dispatch.movement_id,
        warrantyMonths: dispatch.warranty_months,
        warrantyEndsAt: dispatch.warranty_ends_at,
        supplierWarrantyEndsAt: dispatch.supplier_warranty_ends_at,
      })
      await insertMovement(actor, {
        lotId,
        ledgerId: input.ledgerId,
        documentId: input.document.id,
        sourceMovementId: dispatch.movement_id,
        quantity,
        kind: 'transfer_receive',
        createdAt: input.postedAt,
      })
    }
  }

  const returnToStock = async (actor, input) => {
    const sourceDocumentId = (
      await get(
        'SELECT source_document_id FROM stock_document_returns WHERE tenant_id=? AND document_id=?',
        actor.tenantId,
        input.document.id,
      )
    )?.source_document_id
    if (!sourceDocumentId)
      fail('INVALID_RETURN_SOURCE', 'Phiếu trả hàng chưa liên kết phiếu xuất gốc.', 409)
    const issues = await all(
      `SELECT movement.id AS movement_id,movement.quantity,movement.lot_id,lot.*
       FROM stock_lot_movements movement
       JOIN ledger source_ledger
         ON source_ledger.tenant_id=movement.tenant_id AND source_ledger.id=movement.ledger_id
       JOIN stock_lots lot ON lot.tenant_id=movement.tenant_id AND lot.id=movement.lot_id
       WHERE movement.tenant_id=? AND movement.document_id=? AND movement.kind='issue'
         AND source_ledger.sku_id=?
       ORDER BY movement.rowid`,
      actor.tenantId,
      sourceDocumentId,
      input.product.id,
    )
    let remaining = input.quantity
    for (const issue of issues) {
      const returned = (
        await get(
          `SELECT COALESCE(SUM(quantity),0) AS quantity
         FROM stock_lot_movements
         WHERE tenant_id=? AND source_movement_id=? AND kind='return'`,
          actor.tenantId,
          issue.movement_id,
        )
      ).quantity
      const returnable = -issue.quantity - returned
      if (returnable <= 0) continue
      const quantity = Math.min(remaining, returnable)
      if (
        issue.warehouse_id === input.document.warehouse_id &&
        issue.location_id === input.line.location_id
      ) {
        await increaseLot(actor, issue, quantity)
        await insertMovement(actor, {
          lotId: issue.lot_id,
          ledgerId: input.ledgerId,
          documentId: input.document.id,
          sourceMovementId: issue.movement_id,
          quantity,
          kind: 'return',
          createdAt: input.postedAt,
        })
      } else {
        const lotId = await insertLot(actor, {
          product: input.product,
          warehouseId: input.document.warehouse_id,
          locationId: input.line.location_id,
          document: input.document,
          line: input.line,
          receivedAt: issue.received_at,
          quantity,
          provenance: 'return',
          originLotId: issue.origin_lot_id ?? issue.lot_id,
          sourceMovementId: issue.movement_id,
          warrantyMonths: issue.warranty_months,
          warrantyEndsAt: issue.warranty_ends_at,
          supplierWarrantyEndsAt: issue.supplier_warranty_ends_at,
        })
        await insertMovement(actor, {
          lotId,
          ledgerId: input.ledgerId,
          documentId: input.document.id,
          sourceMovementId: issue.movement_id,
          quantity,
          kind: 'return',
          createdAt: input.postedAt,
        })
      }
      remaining -= quantity
      if (!remaining) break
    }
    if (remaining > 0)
      fail(
        'RETURN_QUANTITY_EXCEEDED',
        'Số lượng trả vượt lượng đã xuất còn có thể nhận lại theo lô.',
        409,
      )
  }

  return async (actor, input) => {
    if (input.product.serial_tracked) return
    if (input.document?.type === 'transfer' && input.quantity > 0) {
      await receiveTransfer(actor, input)
      return
    }
    if (input.document?.return_to_stock) {
      await returnToStock(actor, input)
      return
    }
    if (input.quantity < 0) {
      await consumeLots(actor, input)
      return
    }
    if (input.quantity <= 0) return
    const provenance = input.count
      ? 'count'
      : input.document?.type === 'adjustment'
        ? 'adjustment'
        : 'receipt'
    const kind = input.count
      ? 'count_adjustment'
      : input.document?.type === 'adjustment'
        ? 'adjustment'
        : 'receipt'
    const lotId = await insertLot(actor, {
      product: input.product,
      warehouseId: input.document?.warehouse_id ?? input.count.warehouse_id,
      locationId: input.line?.location_id ?? input.locationId,
      document: input.document,
      line: input.line,
      count: input.count,
      receivedAt: input.postedAt,
      quantity: input.quantity,
      provenance,
    })
    await insertMovement(actor, {
      lotId,
      ledgerId: input.ledgerId,
      documentId: input.document?.id,
      countId: input.count?.id,
      quantity: input.quantity,
      kind,
      createdAt: input.postedAt,
    })
  }
}
