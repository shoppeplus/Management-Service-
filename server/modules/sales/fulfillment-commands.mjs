import { clean, fail, keys } from './helpers.mjs'

export function createSalesFulfillmentCommands(context) {
  const { repo, executeInventory, order } = context
  const { all, get, run } = repo

  function fulfillmentSerials(input, lines) {
    keys(input, ['id', 'lines'])
    const supplied = input.lines ?? []
    if (!Array.isArray(supplied) || supplied.length > lines.length)
      fail('INVALID_INPUT', 'Danh sách serial giao hàng không hợp lệ.')
    const byLine = new Map()
    for (const item of supplied) {
      keys(item, ['lineId', 'serialNumbers'])
      const lineId = clean(item.lineId, 'ID dòng đơn hàng', 1, 200)
      if (byLine.has(lineId)) fail('DUPLICATE_LINE', 'Dòng đơn hàng bị lặp trong danh sách serial.')
      if (!Array.isArray(item.serialNumbers) || item.serialNumbers.length > 10000)
        fail('INVALID_INPUT', 'Danh sách serial không hợp lệ.')
      byLine.set(
        lineId,
        item.serialNumbers.map((value) => clean(value, 'Serial Number', 1, 120)),
      )
    }
    return byLine
  }

  function fulfill(actor, input) {
    const current = order(actor, clean(input?.id, 'ID đơn bán', 1, 200))
    if (current.status !== 'confirmed')
      fail('INVALID_TRANSITION', 'Chỉ đơn đã xác nhận và còn giữ đủ hàng mới được xuất kho.', 409)
    const lines = all(
      `SELECT l.*,s.serial_tracked FROM sales_order_lines l JOIN inventory_skus s
        ON s.tenant_id=l.tenant_id AND s.id=l.sku_id
        WHERE l.tenant_id=? AND l.sales_order_id=? ORDER BY l.id`,
      current.tenant_id,
      current.id,
    )
    const serials = fulfillmentSerials(input, lines)
    const reserved = new Map(
      all(
        `SELECT l.sales_order_line_id,r.* FROM sales_order_line_reservations l
          JOIN reservations r ON r.tenant_id=l.tenant_id AND r.id=l.reservation_id
          WHERE l.tenant_id=? AND l.sales_order_line_id IN
            (SELECT id FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?)`,
        current.tenant_id,
        current.tenant_id,
        current.id,
      ).map((row) => [row.sales_order_line_id, row]),
    )
    const documentLines = lines.map((line) => {
      const reservation = reserved.get(line.id)
      if (
        !reservation ||
        !['active', 'partial'].includes(reservation.status) ||
        reservation.warehouse_id !== current.warehouse_id ||
        reservation.location_id !== line.location_id ||
        reservation.sku_id !== line.sku_id ||
        reservation.quantity_remaining !== line.quantity
      )
        fail('RESERVATION_UNAVAILABLE', 'Đơn hàng không còn giữ đủ lượng đã xác nhận.', 409)
      const serialNumbers = serials.get(line.id) ?? []
      if (line.serial_tracked && serialNumbers.length !== line.quantity)
        fail('SERIAL_REQUIRED', `Cần nhập ${line.quantity} serial cho ${line.name_snapshot}.`)
      if (!line.serial_tracked && serialNumbers.length)
        fail('SERIAL_DISABLED', `${line.name_snapshot} không được cấu hình theo dõi serial.`)
      return {
        line,
        documentLine: {
          skuId: line.sku_id,
          locationId: line.location_id,
          quantity: line.quantity,
          serialNumbers,
          reservationAllocations: [{ reservationId: reservation.id, quantity: line.quantity }],
        },
      }
    })
    if (
      serials.size !== documentLines.filter((item) => item.documentLine.serialNumbers.length).length
    )
      fail('INVALID_INPUT', 'Có serial được gửi cho dòng không thuộc đơn hàng.')

    const created = executeInventory(actor, 'document.create', {
      type: 'issue',
      warehouseId: current.warehouse_id,
      reference: current.number,
      reason: `Xuất bán từ đơn ${current.number}`,
      lines: documentLines.map((item) => item.documentLine),
    })
    if (!created || typeof created.id !== 'string')
      throw new Error('Inventory issue did not return its identifier')
    for (const item of documentLines) {
      const documentLine = get(
        'SELECT * FROM stock_document_lines WHERE tenant_id=? AND document_id=? AND sku_id=? AND location_id=?',
        current.tenant_id,
        created.id,
        item.line.sku_id,
        item.line.location_id,
      )
      if (!documentLine || documentLine.quantity !== item.line.quantity)
        fail('INVENTORY_DOCUMENT_MISMATCH', 'Phiếu xuất không khớp đầy đủ với đơn bán.', 409)
    }
    executeInventory(actor, 'document.approve', { id: created.id })
    executeInventory(actor, 'document.post', { id: created.id })
    const fulfilledAt = context.stamp()
    run(
      "UPDATE sales_orders SET status='fulfilled',fulfillment_document_id=?,fulfilled_at=?,updated_at=? WHERE tenant_id=? AND id=? AND status='confirmed'",
      created.id,
      fulfilledAt,
      fulfilledAt,
      current.tenant_id,
      current.id,
    )
    return { id: current.id, documentId: created.id }
  }

  return { fulfill }
}
