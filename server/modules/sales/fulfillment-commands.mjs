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

  async function fulfill(actor, input) {
    const current = await order(actor, clean(input?.id, 'ID đơn bán', 1, 200))
    if (current.status !== 'confirmed')
      fail('INVALID_TRANSITION', 'Chỉ đơn đã xác nhận và còn giữ đủ hàng mới được xuất kho.', 409)
    const lines = await all(
      `SELECT l.*,s.serial_tracked,s.fulfillment_mode FROM sales_order_lines l JOIN inventory_skus s
        ON s.tenant_id=l.tenant_id AND s.id=l.sku_id
        WHERE l.tenant_id=? AND l.sales_order_id=? ORDER BY l.id`,
      current.tenant_id,
      current.id,
    )
    const serials = fulfillmentSerials(input, lines)
    if (Array.from(serials.keys()).some((lineId) => !lines.some((line) => line.id === lineId)))
      fail('INVALID_INPUT', 'Có serial được gửi cho dòng không thuộc đơn hàng.')

    for (const line of lines) {
      if (line.fulfillment_mode !== 'preorder' || line.shortage_quantity < 1) continue
      const currentBalance = await get(
        `SELECT on_hand,reserved,damaged,warranty FROM balances
          WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=?`,
        current.tenant_id,
        current.warehouse_id,
        line.location_id,
        line.sku_id,
      )
      const available = Math.max(
        0,
        (currentBalance?.on_hand ?? 0) -
          (currentBalance?.reserved ?? 0) -
          (currentBalance?.damaged ?? 0) -
          (currentBalance?.warranty ?? 0),
      )
      if (available < line.shortage_quantity)
        fail(
          'PREORDER_STOCK_PENDING',
          `${line.name_snapshot}: còn thiếu ${line.shortage_quantity - available} để xuất đơn.`,
          409,
        )
      const reservation = await executeInventory(actor, 'reservation.create', {
        warehouseId: current.warehouse_id,
        locationId: line.location_id,
        skuId: line.sku_id,
        quantity: line.shortage_quantity,
        reference: current.number,
      })
      if (!reservation || typeof reservation.id !== 'string')
        throw new Error('Inventory reservation did not return its identifier')
      await run(
        'INSERT INTO sales_order_line_reservations(tenant_id,sales_order_line_id,reservation_id,created_at) VALUES(?,?,?,?)',
        current.tenant_id,
        line.id,
        reservation.id,
        context.stamp(),
      )
      await run(
        'UPDATE sales_order_lines SET shortage_quantity=0 WHERE tenant_id=? AND id=?',
        current.tenant_id,
        line.id,
      )
      line.shortage_quantity = 0
    }

    const reservations = await all(
      `SELECT l.sales_order_line_id,r.*,s.serial_tracked,s.sku
        FROM sales_order_line_reservations l
        JOIN reservations r ON r.tenant_id=l.tenant_id AND r.id=l.reservation_id
        JOIN inventory_skus s ON s.tenant_id=r.tenant_id AND s.id=r.sku_id
        WHERE l.tenant_id=? AND l.sales_order_line_id IN
          (SELECT id FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?)
        ORDER BY l.sales_order_line_id,r.sku_id,r.id`,
      current.tenant_id,
      current.tenant_id,
      current.id,
    )
    const byLine = new Map()
    for (const reservation of reservations) {
      const entries = byLine.get(reservation.sales_order_line_id) ?? []
      entries.push(reservation)
      byLine.set(reservation.sales_order_line_id, entries)
    }
    const documentLinesBySku = new Map()
    for (const line of lines) {
      const held = byLine.get(line.id) ?? []
      if (
        !held.length ||
        held.some(
          (reservation) =>
            !['active', 'partial'].includes(reservation.status) ||
            reservation.warehouse_id !== current.warehouse_id ||
            reservation.location_id !== line.location_id ||
            reservation.quantity_remaining !== reservation.quantity,
        )
      )
        fail('RESERVATION_UNAVAILABLE', 'Đơn hàng không còn giữ đủ lượng đã xác nhận.', 409)
      if (
        line.fulfillment_mode !== 'bundle' &&
        held.reduce((total, reservation) => total + reservation.quantity_remaining, 0) !==
          line.quantity
      )
        fail('RESERVATION_UNAVAILABLE', 'Đơn hàng không còn giữ đủ lượng đã xác nhận.', 409)

      const supplied = serials.get(line.id) ?? []
      let serialOffset = 0
      for (const reservation of held) {
        const quantity = reservation.quantity_remaining
        const serialNumbers = reservation.serial_tracked
          ? supplied.slice(serialOffset, serialOffset + quantity)
          : []
        if (reservation.serial_tracked) {
          if (serialNumbers.length !== quantity)
            fail(
              'SERIAL_REQUIRED',
              `Cần nhập ${quantity} serial cho SKU thành phần ${reservation.sku}.`,
            )
          serialOffset += quantity
        }
        const key = `${reservation.sku_id}:${reservation.location_id}`
        const documentLine = documentLinesBySku.get(key) ?? {
          skuId: reservation.sku_id,
          locationId: reservation.location_id,
          quantity: 0,
          serialNumbers: [],
          reservationAllocations: [],
        }
        documentLine.quantity += quantity
        documentLine.serialNumbers.push(...serialNumbers)
        documentLine.reservationAllocations.push({ reservationId: reservation.id, quantity })
        documentLinesBySku.set(key, documentLine)
      }
      if (serialOffset !== supplied.length)
        fail(
          supplied.length ? 'SERIAL_DISABLED' : 'SERIAL_REQUIRED',
          `${line.name_snapshot}: danh sách serial không khớp hàng có theo dõi serial.`,
        )
    }
    const documentLines = [...documentLinesBySku.values()]

    const created = await executeInventory(actor, 'document.create', {
      type: 'issue',
      warehouseId: current.warehouse_id,
      reference: current.number,
      reason: `Xuất bán từ đơn ${current.number}`,
      lines: documentLines,
    })
    if (!created || typeof created.id !== 'string')
      throw new Error('Inventory issue did not return its identifier')
    for (const item of documentLines) {
      const documentLine = await get(
        'SELECT * FROM stock_document_lines WHERE tenant_id=? AND document_id=? AND sku_id=? AND location_id=?',
        current.tenant_id,
        created.id,
        item.skuId,
        item.locationId,
      )
      if (!documentLine || documentLine.quantity !== item.quantity)
        fail('INVENTORY_DOCUMENT_MISMATCH', 'Phiếu xuất không khớp đầy đủ với đơn bán.', 409)
    }
    await executeInventory(actor, 'document.approve', { id: created.id })
    await executeInventory(actor, 'document.post', { id: created.id })
    const fulfilledAt = context.stamp()
    await run(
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
