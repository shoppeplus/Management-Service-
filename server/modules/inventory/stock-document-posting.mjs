export function createInventoryStockDocumentPosting(
  helpers,
  {
    serialMovement,
    returnValuation,
    consumeReservations,
    applyPurchaseReceipt,
    authorizePurchaseReceipt,
    recordSerialIssue,
    stockLots,
  },
) {
  const {
    fail,
    integer,
    multiply,
    keys,
    now,
    requireRecord,
    warehouse,
    sku,
    get,
    all,
    run,
    movement,
  } = helpers

  return async function postStockDocument(actor, action, input) {
    const tenantId = actor.tenantId
    keys(input, ['id'])
    const document = await requireRecord('stock_documents', tenantId, input.id, 'Phiếu kho')
    await authorizePurchaseReceipt(actor, document)
    if (actor.role === 'receiver' && !['receipt', 'transfer'].includes(document.type))
      fail('FORBIDDEN', 'Nhân viên nhận hàng chỉ duyệt/ghi sổ phiếu nhập hoặc chuyển kho.', 403)
    if (action === 'document.approve') {
      if (document.status !== 'draft') fail('INVALID_TRANSITION', 'Chỉ phiếu nháp được duyệt.', 409)
      await run(
        "UPDATE stock_documents SET status='approved',approved_by=?,approved_at=? WHERE tenant_id=? AND id=?",
        actor.userId,
        now(),
        tenantId,
        document.id,
      )
      return { id: document.id }
    }
    if (action === 'document.cancel') {
      if (!['draft', 'approved'].includes(document.status))
        fail(
          'INVALID_TRANSITION',
          'Phiếu đã ghi sổ không được hủy. Hãy lập phiếu đảo/điều chỉnh có lý do.',
          409,
        )
      await run(
        "UPDATE stock_documents SET status='cancelled' WHERE tenant_id=? AND id=?",
        tenantId,
        document.id,
      )
      return { id: document.id }
    }

    const receiving = action === 'document.transfer_receive'
    if (receiving && (document.type !== 'transfer' || document.status !== 'in_transit'))
      fail('INVALID_TRANSITION', 'Chỉ nhận phiếu chuyển kho đang vận chuyển.', 409)
    if (!receiving && document.status !== 'approved')
      fail('INVALID_TRANSITION', 'Phiếu phải được duyệt trước khi ghi sổ.', 409)
    await warehouse(actor, document.warehouse_id)
    if (document.target_warehouse_id) await warehouse(actor, document.target_warehouse_id)
    const lines = await all(
      'SELECT * FROM stock_document_lines WHERE tenant_id=? AND document_id=? ORDER BY id',
      tenantId,
      document.id,
    )
    const postedAt = now()
    for (const line of lines) {
      const product = await sku(actor, line.sku_id)
      const purchaseOrderId = await applyPurchaseReceipt(actor, document, line)
      await consumeReservations(actor, document, line)
      const returningValue = document.return_to_stock
        ? await returnValuation(actor, product, line, document)
        : null
      await serialMovement(actor, product, line, document, receiving, postedAt)
      const quantity =
        receiving || document.type === 'receipt'
          ? Math.abs(line.quantity)
          : ['issue', 'transfer'].includes(document.type)
            ? -line.quantity
            : line.quantity
      const incomingValue =
        returningValue ??
        (receiving
          ? integer(line.inventory_value, 'Giá trị chuyển kho')
          : quantity > 0
            ? multiply(line.quantity, line.unit_cost)
            : undefined)
      const movementResult = await movement(actor, {
        warehouseId: receiving ? document.target_warehouse_id : document.warehouse_id,
        locationId: receiving ? line.target_location_id : line.location_id,
        skuId: line.sku_id,
        documentId: document.id,
        kind: receiving
          ? 'transfer_receive'
          : document.type === 'transfer'
            ? 'transfer_dispatch'
            : document.type,
        quantity,
        incomingValue,
        createdAt: postedAt,
      })
      await stockLots(actor, {
        ledgerId: movementResult.ledgerId,
        product,
        line,
        document,
        quantity,
        postedAt,
      })
      await recordSerialIssue(actor, product, line, document, movementResult.value, postedAt)
      if (!receiving)
        await run(
          'UPDATE stock_document_lines SET inventory_value=? WHERE tenant_id=? AND id=?',
          movementResult.value,
          tenantId,
          line.id,
        )
      if (purchaseOrderId) {
        const outstanding = (
          await get(
            'SELECT COALESCE(SUM(quantity-received_quantity),0) AS quantity FROM purchase_order_lines WHERE tenant_id=? AND purchase_order_id=?',
            tenantId,
            purchaseOrderId,
          )
        ).quantity
        await run(
          'UPDATE purchase_orders SET status=?,completed_at=? WHERE tenant_id=? AND id=?',
          outstanding ? 'partial' : 'received',
          outstanding ? null : postedAt,
          tenantId,
          purchaseOrderId,
        )
      }
    }
    if (receiving)
      await run(
        "UPDATE stock_documents SET status='received',received_at=? WHERE tenant_id=? AND id=?",
        postedAt,
        tenantId,
        document.id,
      )
    else
      await run(
        'UPDATE stock_documents SET status=?,posted_by=?,posted_at=? WHERE tenant_id=? AND id=?',
        document.type === 'transfer' ? 'in_transit' : 'posted',
        actor.userId,
        postedAt,
        tenantId,
        document.id,
      )
    return { id: document.id }
  }
}
