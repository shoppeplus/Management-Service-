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
    get,
    all,
    run,
    balance,
  } = helpers
  const serialMovement = (actor, product, line, document, receivingTransfer = false) => {
    const serialNumbers = JSON.parse(line.serial_numbers_json)
    if (!product.serial_tracked) return
    if (serialNumbers.length !== Math.abs(line.quantity))
      fail('SERIAL_REQUIRED', 'Mỗi thiết bị cần một serial; số serial phải bằng số lượng.')
    const incoming =
      receivingTransfer ||
      document.type === 'receipt' ||
      (document.type === 'adjustment' && line.quantity > 0)
    for (const serialNumber of serialNumbers) {
      const existing = get(
        'SELECT * FROM serials WHERE tenant_id = ? AND serial_number = ?',
        actor.tenantId,
        serialNumber,
      )
      if (incoming && !receivingTransfer) {
        if (document.return_to_stock) {
          if (!existing || existing.sku_id !== product.id || existing.status !== 'issued')
            fail(
              'INVALID_SERIAL_RETURN',
              `Serial ${serialNumber} không phải thiết bị đã xuất của SKU này.`,
              409,
            )
          if (
            get(
              "SELECT 1 FROM warranties WHERE tenant_id=? AND serial_id=? AND status != 'returned'",
              actor.tenantId,
              existing.id,
            )
          )
            fail(
              'WARRANTY_OPEN',
              'Thiết bị đang có bảo hành chưa hoàn tất, chưa thể nhập lại hàng bán.',
              409,
            )
          run(
            "UPDATE serials SET warehouse_id=?,location_id=?,status='in_stock',quality_status='available',updated_at=? WHERE tenant_id=? AND id=?",
            document.warehouse_id,
            line.location_id,
            now(),
            actor.tenantId,
            existing.id,
          )
        } else {
          if (existing) fail('DUPLICATE_SERIAL', `Serial ${serialNumber} đã tồn tại.`, 409)
          run(
            'INSERT INTO serials(id,tenant_id,sku_id,serial_number,warehouse_id,location_id,status,received_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
            id(),
            actor.tenantId,
            product.id,
            serialNumber,
            document.warehouse_id,
            line.location_id,
            'in_stock',
            now(),
            now(),
          )
        }
      } else {
        const expected = receivingTransfer ? 'in_transit' : 'in_stock'
        if (
          !existing ||
          existing.sku_id !== product.id ||
          existing.status !== expected ||
          existing.quality_status !== 'available' ||
          (!receivingTransfer &&
            (existing.warehouse_id !== document.warehouse_id ||
              existing.location_id !== line.location_id))
        )
          fail(
            'SERIAL_UNAVAILABLE',
            `Serial ${serialNumber} không có ở vị trí hoặc trạng thái yêu cầu.`,
            409,
          )
        if (receivingTransfer) {
          // A transit serial is tied to this transfer through its immutable document lines.
          run(
            'UPDATE serials SET warehouse_id = ?,location_id = ?,status = ?,updated_at = ? WHERE tenant_id = ? AND id = ?',
            document.target_warehouse_id,
            line.target_location_id,
            'in_stock',
            now(),
            actor.tenantId,
            existing.id,
          )
        } else
          run(
            'UPDATE serials SET status = ?,updated_at = ? WHERE tenant_id = ? AND id = ?',
            document.type === 'transfer' ? 'in_transit' : 'issued',
            now(),
            actor.tenantId,
            existing.id,
          )
      }
    }
  }

  const returnValuation = (actor, product, line, document) => {
    const source = get(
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
        const provenance = get(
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
        run(
          'UPDATE serial_issues SET returned_by_document_id=? WHERE sequence=? AND tenant_id=?',
          document.id,
          provenance.sequence,
          actor.tenantId,
        )
      }
    } else {
      const issuedLines = all(
        'SELECT quantity,inventory_value FROM stock_document_lines WHERE tenant_id=? AND document_id=? AND sku_id=?',
        actor.tenantId,
        source.id,
        product.id,
      )
      const sourceQuantity = issuedLines.reduce((total, row) => add(total, row.quantity), 0)
      const sourceValue = issuedLines.reduce((total, row) => add(total, row.inventory_value), 0)
      const prior = all(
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
  const consumeReservations = (actor, document, line) => {
    const allocations = all(
      'SELECT * FROM reservation_allocations WHERE tenant_id=? AND document_line_id=?',
      actor.tenantId,
      line.id,
    )
    if (!allocations.length) return
    if (document.type !== 'issue')
      fail('INVALID_RESERVATION_ALLOCATION', 'Chỉ phiếu xuất được tiêu thụ giữ hàng.')
    let total = 0
    for (const allocation of allocations) {
      const reservation = requireRecord(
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
      run(
        'UPDATE reservations SET quantity_remaining=?,consumed_quantity=consumed_quantity+?,status=?,consumed_at=? WHERE tenant_id=? AND id=?',
        remaining,
        allocation.quantity,
        remaining ? 'partial' : 'consumed',
        now(),
        actor.tenantId,
        reservation.id,
      )
      run(
        'UPDATE balances SET reserved=reserved-?,updated_at=? WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=?',
        allocation.quantity,
        now(),
        actor.tenantId,
        document.warehouse_id,
        line.location_id,
        line.sku_id,
      )
      run(
        'UPDATE reservation_allocations SET consumed_at=? WHERE tenant_id=? AND document_line_id=? AND reservation_id=?',
        now(),
        actor.tenantId,
        line.id,
        reservation.id,
      )
    }
  }

  return {
    serialMovement,
    returnValuation,
    consumeReservations,
    execute(actor, action, input) {
      const tenantId = actor.tenantId
      if (action === 'reservation.create') {
        keys(input, ['warehouseId', 'locationId', 'skuId', 'quantity', 'reference'])
        warehouse(actor, input.warehouseId)
        sku(actor, input.skuId)
        const position = location(actor, input.warehouseId, input.locationId)
        const quantity = integer(input.quantity, 'Số lượng giữ', 1)
        const reference = text(input.reference, 'Tham chiếu', 1, 200)
        const current = balance(actor, input.warehouseId, position.id, input.skuId)
        if (current.on_hand - current.reserved - current.damaged - current.warranty < quantity)
          fail('INSUFFICIENT_STOCK', 'Tồn khả dụng không đủ để giữ hàng.', 409)
        const entityId = id()
        run(
          'INSERT INTO reservations(id,tenant_id,warehouse_id,location_id,sku_id,quantity,quantity_remaining,reference,status,created_at,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
          entityId,
          tenantId,
          input.warehouseId,
          position.id,
          input.skuId,
          quantity,
          quantity,
          reference,
          'active',
          now(),
          actor.userId,
        )
        run(
          'UPDATE balances SET reserved=reserved+?,updated_at=? WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=?',
          quantity,
          now(),
          tenantId,
          input.warehouseId,
          position.id,
          input.skuId,
        )
        return { id: entityId }
      }
      if (action === 'reservation.release') {
        keys(input, ['id'])
        const row = requireRecord('reservations', tenantId, input.id, 'Giữ hàng')
        if (!['active', 'partial'].includes(row.status))
          fail('INVALID_TRANSITION', 'Giữ hàng đã được giải phóng hoặc tiêu thụ.', 409)
        run(
          "UPDATE reservations SET status='released',released_at=?,released_quantity=released_quantity+quantity_remaining,quantity_remaining=0 WHERE tenant_id=? AND id=?",
          now(),
          tenantId,
          row.id,
        )
        run(
          'UPDATE balances SET reserved=reserved-?,updated_at=? WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=?',
          row.quantity_remaining,
          now(),
          tenantId,
          row.warehouse_id,
          row.location_id,
          row.sku_id,
        )
        return { id: row.id }
      }
      return null
    },
  }
}
