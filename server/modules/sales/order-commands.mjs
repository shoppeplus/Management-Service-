import { clean, integer, keys, fail, safeAmount } from './helpers.mjs'
import { createSalesOrderSchema, parseSalesPayload } from './schema.mjs'

export function createSalesOrderCommands(context) {
  const { repo, executeInventory, tenant, order, warehouse, stamp, newId } = context
  const { all, run } = repo

  function create(actor, input) {
    input = parseSalesPayload(createSalesOrderSchema, input)
    const tenantId = tenant(actor)
    const warehouseRow = warehouse(actor, input.warehouseId)
    const customerReference = clean(input.customerReference, 'Tham chiếu khách hàng', 1, 200)
    const reference = clean(input.reference ?? '', 'Mã tham chiếu', 0, 200)
    const note = clean(input.note ?? '', 'Ghi chú', 0, 2000)
    if (!Array.isArray(input.lines) || input.lines.length < 1 || input.lines.length > 100)
      fail('INVALID_INPUT', 'Đơn bán cần từ 1 đến 100 dòng hàng.')

    const seen = new Set()
    let totalPrice = 0n
    const normalized = input.lines.map((line) => {
      keys(line, ['skuId', 'quantity', 'unitPrice', 'locationId'])
      const skuId = clean(line.skuId, 'SKU', 1, 200)
      if (seen.has(skuId))
        fail('DUPLICATE_LINE', 'Mỗi SKU chỉ được xuất hiện một lần trong đơn bán.')
      seen.add(skuId)
      const product = repo.get(
        'SELECT id,sku,name,serial_tracked,price,price_known FROM inventory_skus WHERE tenant_id=? AND id=? AND active=1',
        tenantId,
        skuId,
      )
      if (!product) fail('NOT_FOUND', 'SKU không tồn tại hoặc đã ngừng kinh doanh.', 404)
      if (!product.price_known)
        fail('PRICE_NOT_SET', `SKU ${product.sku} chưa được thiết lập giá bán.`)
      const quantity = integer(line.quantity, 'Số lượng', 1, 999999)
      const unitPrice = integer(product.price, 'Giá bán', 0)
      if (Object.hasOwn(line, 'unitPrice') && line.unitPrice !== unitPrice)
        fail('PRICE_MISMATCH', `Giá bán của SKU ${product.sku} đã thay đổi. Tải lại danh mục.`)
      totalPrice += BigInt(quantity) * BigInt(unitPrice)
      safeAmount(totalPrice)
      const location = line.locationId
        ? repo.get(
            'SELECT id FROM locations WHERE tenant_id=? AND warehouse_id=? AND id=?',
            tenantId,
            warehouseRow.id,
            clean(line.locationId, 'Vị trí', 1, 200),
          )
        : repo.get(
            'SELECT id FROM locations WHERE tenant_id=? AND warehouse_id=? AND is_default=1',
            tenantId,
            warehouseRow.id,
          )
      if (!location) fail('INVALID_LOCATION', 'Vị trí không thuộc kho đã chọn.')
      return { product, quantity, unitPrice, locationId: location.id }
    })

    const id = newId()
    const createdAt = stamp()
    const number = `SO-${createdAt.slice(0, 10).replaceAll('-', '')}-${id.slice(0, 8).toUpperCase()}`
    run(
      "INSERT INTO sales_orders(id,tenant_id,number,warehouse_id,customer_reference,reference,note,status,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'draft',?,?,?)",
      id,
      tenantId,
      number,
      warehouseRow.id,
      customerReference,
      reference,
      note,
      actor.userId,
      createdAt,
      createdAt,
    )
    for (const line of normalized)
      run(
        'INSERT INTO sales_order_lines(id,tenant_id,sales_order_id,warehouse_id,sku_id,sku_snapshot,name_snapshot,quantity,unit_price,location_id) VALUES(?,?,?,?,?,?,?,?,?,?)',
        newId(),
        tenantId,
        id,
        warehouseRow.id,
        line.product.id,
        line.product.sku,
        line.product.name,
        line.quantity,
        line.unitPrice,
        line.locationId,
      )
    return { id, number }
  }

  function confirm(actor, input) {
    keys(input, ['id'])
    const current = order(actor, clean(input.id, 'ID đơn bán', 1, 200))
    if (current.status !== 'draft')
      fail('INVALID_TRANSITION', 'Chỉ đơn nháp mới được xác nhận.', 409)
    const lines = all(
      'SELECT * FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=? ORDER BY id',
      current.tenant_id,
      current.id,
    )
    for (const line of lines) {
      const reservation = executeInventory(actor, 'reservation.create', {
        warehouseId: current.warehouse_id,
        locationId: line.location_id,
        skuId: line.sku_id,
        quantity: line.quantity,
        reference: current.number,
      })
      if (!reservation || typeof reservation.id !== 'string')
        throw new Error('Inventory reservation did not return its identifier')
      run(
        'INSERT INTO sales_order_line_reservations(tenant_id,sales_order_line_id,reservation_id,created_at) VALUES(?,?,?,?)',
        current.tenant_id,
        line.id,
        reservation.id,
        stamp(),
      )
    }
    const confirmedAt = stamp()
    run(
      "UPDATE sales_orders SET status='confirmed',confirmed_at=?,updated_at=? WHERE tenant_id=? AND id=? AND status='draft'",
      confirmedAt,
      confirmedAt,
      current.tenant_id,
      current.id,
    )
    return { id: current.id }
  }

  function cancel(actor, input) {
    keys(input, ['id', 'reason'])
    const current = order(actor, clean(input.id, 'ID đơn bán', 1, 200))
    if (!['draft', 'confirmed'].includes(current.status))
      fail('INVALID_TRANSITION', 'Chỉ đơn nháp hoặc đã xác nhận, chưa xuất kho, mới được hủy.', 409)
    const reason = clean(input.reason ?? '', 'Lý do hủy', 3, 2000)
    if (current.status === 'confirmed') {
      const reservations = all(
        `SELECT r.id,r.status,r.quantity_remaining FROM sales_order_line_reservations l
          JOIN reservations r ON r.tenant_id=l.tenant_id AND r.id=l.reservation_id
          WHERE l.tenant_id=? AND l.sales_order_line_id IN
            (SELECT id FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?)`,
        current.tenant_id,
        current.tenant_id,
        current.id,
      )
      for (const reservation of reservations)
        if (reservation.quantity_remaining > 0)
          executeInventory(actor, 'reservation.release', { id: reservation.id })
    }
    const cancelledAt = stamp()
    run(
      "UPDATE sales_orders SET status='cancelled',note=CASE WHEN note='' THEN ? ELSE note || char(10) || ? END,cancelled_at=?,updated_at=? WHERE tenant_id=? AND id=?",
      `Hủy: ${reason}`,
      `Hủy: ${reason}`,
      cancelledAt,
      cancelledAt,
      current.tenant_id,
      current.id,
    )
    return { id: current.id }
  }

  return { create, confirm, cancel }
}
