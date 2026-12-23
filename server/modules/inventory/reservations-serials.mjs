export function createInventoryReservationsSerials(helpers) {
  const {
    fail,
    add,
    proportionalValue,
    now,
    id,
    text,
    integer,
    keys,
    requireRecord,
    warehouse,
    sku,
    location,
    configuration,
    get,
    all,
    run,
    balance,
    audit,
  } = helpers
  const returnValuation = async (actor, product, line, document) => {
    const source = await get(
      `SELECT d.* FROM stock_document_returns r JOIN stock_documents d ON d.tenant_id=r.tenant_id AND d.id=r.source_document_id
      WHERE r.tenant_id=? AND r.document_id=? AND d.type='issue' AND d.status='posted'`,
      actor.tenantId,
      document.id,
    )
    if (!source)
      fail(
        'INVALID_RETURN_SOURCE',
        'Hàng trả cần tham chiếu một phiếu xuất đã ghi sổ trong cùng doanh nghiệp.',
        409,
      )
    let value = 0
    if (product.serial_tracked) {
      for (const serialNumber of JSON.parse(line.serial_numbers_json)) {
        const provenance = await get(
          `SELECT p.* FROM serial_issues p JOIN serials s ON s.tenant_id=p.tenant_id AND s.id=p.serial_id
          WHERE p.tenant_id=? AND p.document_id=? AND s.sku_id=? AND s.serial_number=? AND p.returned_by_document_id IS NULL
          ORDER BY p.sequence DESC LIMIT 1`,
          actor.tenantId,
          source.id,
          product.id,
          serialNumber,
        )
        if (!provenance)
          fail(
            'INVALID_RETURN_SOURCE',
            `Serial ${serialNumber} không có nguồn xuất hợp lệ hoặc đã được nhập trả.`,
            409,
          )
        value = add(value, provenance.unit_value)
        await run(
          'UPDATE serial_issues SET returned_by_document_id=? WHERE sequence=? AND tenant_id=?',
          document.id,
          provenance.sequence,
          actor.tenantId,
        )
      }
    } else {
      const issuedLines = await all(
        'SELECT quantity,inventory_value FROM stock_document_lines WHERE tenant_id=? AND document_id=? AND sku_id=?',
        actor.tenantId,
        source.id,
        product.id,
      )
      const sourceQuantity = issuedLines.reduce((total, row) => add(total, row.quantity), 0)
      const sourceValue = issuedLines.reduce((total, row) => add(total, row.inventory_value), 0)
      const prior = await all(
        `SELECT l.quantity,l.inventory_value FROM stock_document_returns r JOIN stock_documents d ON d.tenant_id=r.tenant_id AND d.id=r.document_id
        JOIN stock_document_lines l ON l.tenant_id=d.tenant_id AND l.document_id=d.id
        WHERE r.tenant_id=? AND r.source_document_id=? AND l.sku_id=? AND (d.status='posted' OR (d.id=? AND l.inventory_value IS NOT NULL))`,
        actor.tenantId,
        source.id,
        product.id,
        document.id,
      )
      const remainingQuantity =
        sourceQuantity - prior.reduce((total, row) => add(total, row.quantity), 0)
      const remainingValue =
        sourceValue - prior.reduce((total, row) => add(total, row.inventory_value), 0)
      if (line.quantity > remainingQuantity || remainingQuantity <= 0)
        fail('RETURN_QUANTITY_EXCEEDED', 'Số lượng trả vượt số đã xuất còn có thể nhận lại.', 409)
      value = proportionalValue(remainingValue, line.quantity, remainingQuantity)
    }
    if (line.unit_cost !== Math.round(value / line.quantity))
      fail(
        'RETURN_COST_MISMATCH',
        'Giá vốn trả phải khớp giá vốn xuất gốc; không được tự tăng hoặc giảm định giá.',
        409,
      )
    return value
  }
  // Called inside the same write transaction as the reservation and its balance.
  const logReservation = async (actor, reservationId, kind, delta, documentId = null) => {
    const result = await run(
      `INSERT INTO ledger (
        id,tenant_id,warehouse_id,location_id,sku_id,document_id,kind,quantity,value_change,
        on_hand_after,value_after,actor_id,created_at,reservation_id,reserved_delta,reserved_after
      )
      SELECT ?,r.tenant_id,r.warehouse_id,r.location_id,r.sku_id,?,?,0,0,
        b.on_hand,b.inventory_value,?,b.updated_at,r.id,?,b.reserved
      FROM reservations r JOIN balances b ON b.tenant_id=r.tenant_id
        AND b.warehouse_id=r.warehouse_id AND b.location_id=r.location_id AND b.sku_id=r.sku_id
      WHERE r.tenant_id=? AND r.id=?`,
      id(),
      documentId,
      kind,
      actor.userId,
      delta,
      actor.tenantId,
      reservationId,
    )
    if (result.changes !== 1)
      fail('RESERVATION_BALANCE_MISMATCH', 'Không thể đối chiếu số dư giữ hàng.', 409)
  }
  const consumeReservations = async (actor, document, line) => {
    const allocations = await all(
      'SELECT * FROM reservation_allocations WHERE tenant_id=? AND document_line_id=?',
      actor.tenantId,
      line.id,
    )
    if (!allocations.length) return
    if (document.type !== 'issue')
      fail('INVALID_RESERVATION_ALLOCATION', 'Chỉ phiếu xuất được tiêu thụ giữ hàng.')
    let total = 0
    for (const allocation of allocations) {
      const reservation = await requireRecord(
        'reservations',
        actor.tenantId,
        allocation.reservation_id,
        'Giữ hàng',
      )
      if (
        !['active', 'partial'].includes(reservation.status) ||
        reservation.warehouse_id !== document.warehouse_id ||
        reservation.location_id !== line.location_id ||
        reservation.sku_id !== line.sku_id ||
        reservation.quantity_remaining < allocation.quantity ||
        allocation.consumed_at
      )
        fail(
          'RESERVATION_UNAVAILABLE',
          'Giữ hàng không còn đủ hoặc không khớp SKU/kho/vị trí của phiếu xuất.',
          409,
        )
      total = add(total, allocation.quantity)
      if (total > line.quantity)
        fail('INVALID_RESERVATION_ALLOCATION', 'Tổng lượng giữ được tiêu thụ vượt lượng xuất.')
      const remaining = reservation.quantity_remaining - allocation.quantity
      await run(
        'UPDATE reservations SET quantity_remaining=?,consumed_quantity=consumed_quantity+?,status=?,consumed_at=? WHERE tenant_id=? AND id=?',
        remaining,
        allocation.quantity,
        remaining ? 'partial' : 'consumed',
        now(),
        actor.tenantId,
        reservation.id,
      )
      await run(
        'UPDATE balances SET reserved=reserved-?,updated_at=? WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=?',
        allocation.quantity,
        now(),
        actor.tenantId,
        document.warehouse_id,
        line.location_id,
        line.sku_id,
      )
      await logReservation(
        actor,
        reservation.id,
        'reservation_consumed',
        -allocation.quantity,
        document.id,
      )
      await run(
        'UPDATE reservation_allocations SET consumed_at=? WHERE tenant_id=? AND document_line_id=? AND reservation_id=?',
        now(),
        actor.tenantId,
        line.id,
        reservation.id,
      )
    }
  }

  return {
    returnValuation,
    consumeReservations,
    async execute(actor, action, input) {
      const tenantId = actor.tenantId
      if (action === 'reservation.create') {
        keys(input, ['warehouseId', 'locationId', 'skuId', 'quantity', 'reference'])
        await warehouse(actor, input.warehouseId)
        await sku(actor, input.skuId)
        const position = await location(actor, input.warehouseId, input.locationId)
        const quantity = integer(input.quantity, 'Số lượng giữ', 1)
        const reference = text(input.reference, 'Tham chiếu', 1, 200)
        const current = await balance(actor, input.warehouseId, position.id, input.skuId)
        if (current.on_hand - current.reserved - current.damaged - current.warranty < quantity)
          fail('INSUFFICIENT_STOCK', 'Tồn khả dụng không đủ để giữ hàng.', 409)
        const entityId = id()
        const createdAt = now()
        const expiresAt = new Date(
          Date.parse(createdAt) + (await configuration(tenantId)).reservationExpiryHours * 3600000,
        ).toISOString()
        await run(
          'INSERT INTO reservations(id,tenant_id,warehouse_id,location_id,sku_id,quantity,quantity_remaining,reference,status,created_at,expires_at,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
          entityId,
          tenantId,
          input.warehouseId,
          position.id,
          input.skuId,
          quantity,
          quantity,
          reference,
          'active',
          createdAt,
          expiresAt,
          actor.userId,
        )
        await run(
          'UPDATE balances SET reserved=reserved+?,updated_at=? WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=?',
          quantity,
          now(),
          tenantId,
          input.warehouseId,
          position.id,
          input.skuId,
        )
        await logReservation(actor, entityId, 'reserved', quantity)
        return { id: entityId }
      }
      if (action === 'reservation.expireStale') {
        keys(input, [])
        const expiredAt = now()
        const stale = await all(
          `SELECT * FROM reservations WHERE tenant_id=? AND status IN ('active','partial')
            AND expires_at<=? ORDER BY expires_at,id`,
          tenantId,
          expiredAt,
        )
        for (const reservation of stale) {
          const quantity = reservation.quantity_remaining
          const updated = await run(
            `UPDATE reservations SET status='expired',released_at=?,
              released_quantity=released_quantity+quantity_remaining,quantity_remaining=0
              WHERE tenant_id=? AND id=? AND status IN ('active','partial') AND expires_at<=?`,
            expiredAt,
            tenantId,
            reservation.id,
            expiredAt,
          )
          if (updated.changes !== 1)
            fail(
              'RESERVATION_EXPIRE_CONFLICT',
              'Giữ hàng đã thay đổi; hãy tải lại và thử lại.',
              409,
            )
          const released = await run(
            `UPDATE balances SET reserved=reserved-?,updated_at=?
              WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=? AND reserved>=?`,
            quantity,
            expiredAt,
            tenantId,
            reservation.warehouse_id,
            reservation.location_id,
            reservation.sku_id,
            quantity,
          )
          if (released.changes !== 1)
            fail('RESERVATION_BALANCE_MISMATCH', 'Số tồn giữ không khớp với reservation.', 409)
          await logReservation(actor, reservation.id, 'reservation_expired', -quantity)
          await audit(actor, action, reservation.id, {
            warehouseId: reservation.warehouse_id,
            locationId: reservation.location_id,
            skuId: reservation.sku_id,
            releasedQuantity: quantity,
            reference: reservation.reference,
            expiredAt,
          })
        }
        return { id: stale[0]?.id ?? null, expiredCount: stale.length }
      }
      if (action === 'reservation.release') {
        keys(input, ['id'])
        const row = await requireRecord('reservations', tenantId, input.id, 'Giữ hàng')
        if (!['active', 'partial'].includes(row.status))
          fail('INVALID_TRANSITION', 'Giữ hàng đã được giải phóng hoặc tiêu thụ.', 409)
        await run(
          "UPDATE reservations SET status='released',released_at=?,released_quantity=released_quantity+quantity_remaining,quantity_remaining=0 WHERE tenant_id=? AND id=?",
          now(),
          tenantId,
          row.id,
        )
        await run(
          'UPDATE balances SET reserved=reserved-?,updated_at=? WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=?',
          row.quantity_remaining,
          now(),
          tenantId,
          row.warehouse_id,
          row.location_id,
          row.sku_id,
        )
        await logReservation(actor, row.id, 'released', -row.quantity_remaining)
        return { id: row.id }
      }
      return null
    },
  }
}
