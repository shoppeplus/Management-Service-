import { clean, integer, keys, fail, safeAmount } from './helpers.mjs'
import { createSalesOrderSchema, parseSalesPayload } from './schema.mjs'
import { notifyOrderAsync, notifyOrderShortageAsync } from '../notifications/service.mjs'

export function createSalesOrderCommands(context) {
  const { repo, executeInventory, tenant, order, warehouse, stamp, newId } = context
  const { all, get, run } = repo

  async function create(actor, input) {
    input = parseSalesPayload(createSalesOrderSchema, input)
    const tenantId = tenant(actor)
    const warehouseRow = await warehouse(actor, input.warehouseId)
    const customerReference = clean(input.customerReference, 'Tham chiếu khách hàng', 1, 200)
    const reference = clean(input.reference ?? '', 'Mã tham chiếu', 0, 200)
    const note = clean(input.note ?? '', 'Ghi chú', 0, 2000)
    if (!Array.isArray(input.lines) || input.lines.length < 1 || input.lines.length > 100)
      fail('INVALID_INPUT', 'Đơn bán cần từ 1 đến 100 dòng hàng.')

    const seen = new Set()
    let totalPrice = 0n
    const normalized = []
    for (const line of input.lines) {
      keys(line, ['skuId', 'quantity', 'unitPrice', 'locationId', 'customerWarrantyMonths'])
      const skuId = clean(line.skuId, 'SKU', 1, 200)
      if (seen.has(skuId))
        fail('DUPLICATE_LINE', 'Mỗi SKU chỉ được xuất hiện một lần trong đơn bán.')
      seen.add(skuId)
      const product = await get(
        'SELECT id,sku,name,category,sub_category,serial_tracked,price,price_known,fulfillment_mode,warranty_months FROM inventory_skus WHERE tenant_id=? AND id=? AND active=1',
        tenantId,
        skuId,
      )
      if (!product) fail('NOT_FOUND', 'SKU không tồn tại hoặc đã ngừng kinh doanh.', 404)
      if (!product.price_known)
        fail('PRICE_NOT_SET', `SKU ${product.sku} chưa được thiết lập giá bán.`)
      const quantity = integer(line.quantity, 'Số lượng', 1, 999999)
      const unitPrice = integer(product.price, 'Giá bán', 0)
      const customerWarrantyMonths =
        line.customerWarrantyMonths === undefined
          ? product.warranty_months
          : line.customerWarrantyMonths === null
            ? null
            : integer(line.customerWarrantyMonths, 'Tháng bảo hành khách hàng', 0, 1200)
      if (Object.hasOwn(line, 'unitPrice') && line.unitPrice !== unitPrice)
        fail('PRICE_MISMATCH', `Giá bán của SKU ${product.sku} đã thay đổi. Tải lại danh mục.`)
      totalPrice += BigInt(quantity) * BigInt(unitPrice)
      safeAmount(totalPrice)
      const location = line.locationId
        ? await repo.get(
            'SELECT id FROM locations WHERE tenant_id=? AND warehouse_id=? AND id=?',
            tenantId,
            warehouseRow.id,
            clean(line.locationId, 'Vị trí', 1, 200),
          )
        : await repo.get(
            'SELECT id FROM locations WHERE tenant_id=? AND warehouse_id=? AND is_default=1',
            tenantId,
            warehouseRow.id,
          )
      if (!location) fail('INVALID_LOCATION', 'Vị trí không thuộc kho đã chọn.')
      normalized.push({
        product,
        quantity,
        unitPrice,
        locationId: location.id,
        customerWarrantyMonths,
      })
    }

    const id = newId()
    const createdAt = stamp()
    const number = `SO-${createdAt.slice(0, 10).replaceAll('-', '')}-${id.slice(0, 8).toUpperCase()}`
    await run(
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
      await run(
        `INSERT INTO sales_order_lines(
          id,tenant_id,sales_order_id,warehouse_id,sku_id,sku_snapshot,name_snapshot,
          quantity,unit_price,location_id,customer_warranty_months,customer_warranty_status
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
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
        line.customerWarrantyMonths,
        line.customerWarrantyMonths > 0 ? 'pending_delivery' : 'not_applicable',
      )
    await notifyOrderAsync(context.db, actor, id, number, normalized)
    const createdShortages = []
    for (const line of normalized) {
      if (line.product.fulfillment_mode === 'bundle') continue
      const stock = await get(
        `SELECT on_hand,reserved,damaged,warranty FROM balances
          WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=?`,
        tenantId,
        warehouseRow.id,
        line.locationId,
        line.product.id,
      )
      const available = Math.max(
        0,
        (stock?.on_hand ?? 0) -
          (stock?.reserved ?? 0) -
          (stock?.damaged ?? 0) -
          (stock?.warranty ?? 0),
      )
      if (line.quantity > available)
        createdShortages.push({
          product: line.product,
          ordered: line.quantity,
          available,
          shortage: line.quantity - available,
        })
    }
    if (createdShortages.length)
      await notifyOrderShortageAsync(context.db, actor, {
        id,
        number,
        stage: 'created',
        lines: createdShortages,
      })
    return { id, number }
  }

  async function confirm(actor, input) {
    keys(input, ['id', 'allowPartialShortage'])
    const allowPartialShortage = Boolean(input.allowPartialShortage)
    const current = await order(actor, clean(input.id, 'ID đơn bán', 1, 200))
    if (current.status !== 'draft')
      fail('INVALID_TRANSITION', 'Chỉ đơn nháp mới được xác nhận.', 409)
    const lines = await all(
      'SELECT * FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=? ORDER BY id',
      current.tenant_id,
      current.id,
    )
    const shortages = new Map()
    const shortageNotices = []
    let hasPreorderShortage = false
    for (const line of lines) {
      const product = await get(
        'SELECT fulfillment_mode,sku,name,category,sub_category FROM inventory_skus WHERE tenant_id=? AND id=?',
        current.tenant_id,
        line.sku_id,
      )
      const components =
        product.fulfillment_mode === 'bundle'
          ? (
              await all(
                `SELECT s.id,s.sku,s.name,c.quantity FROM sku_bundle_components c
                JOIN inventory_skus s ON s.tenant_id=c.tenant_id AND s.id=c.component_sku_id
                WHERE c.tenant_id=? AND c.bundle_sku_id=? AND s.active=1 ORDER BY s.id`,
                current.tenant_id,
                line.sku_id,
              )
            ).map((component) => ({
              skuId: component.id,
              sku: component.sku,
              name: component.name,
              quantity: component.quantity,
            }))
          : [{ skuId: line.sku_id, sku: product.sku, name: product.name, quantity: 1 }]
      if (!components.length)
        fail('BUNDLE_COMPONENTS_REQUIRED', `Combo ${product.sku} chưa có định mức thành phần.`)

      const partialAllowed =
        product.fulfillment_mode === 'preorder' ||
        (allowPartialShortage && product.fulfillment_mode !== 'bundle')
      let shortage = 0
      for (const component of components) {
        const required = safeAmount(BigInt(line.quantity) * BigInt(component.quantity))
        const stock = await get(
          `SELECT on_hand,reserved,damaged,warranty FROM balances
            WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=?`,
          current.tenant_id,
          current.warehouse_id,
          line.location_id,
          component.skuId,
        )
        const available = Math.max(
          0,
          (stock?.on_hand ?? 0) -
            (stock?.reserved ?? 0) -
            (stock?.damaged ?? 0) -
            (stock?.warranty ?? 0),
        )
        const reservedQuantity = partialAllowed ? Math.min(required, available) : required
        if (reservedQuantity < required && !partialAllowed)
          fail(
            'INSUFFICIENT_COMPONENT_STOCK',
            `Không đủ tồn khả dụng cho SKU thành phần ${component.sku} (${component.name}).`,
            409,
          )
        if (reservedQuantity > 0) {
          const reservation = await executeInventory(actor, 'reservation.create', {
            warehouseId: current.warehouse_id,
            locationId: line.location_id,
            skuId: component.skuId,
            quantity: reservedQuantity,
            reference: current.number,
          })
          if (!reservation || typeof reservation.id !== 'string')
            throw new Error('Inventory reservation did not return its identifier')
          await run(
            'INSERT INTO sales_order_line_reservations(tenant_id,sales_order_line_id,reservation_id,created_at) VALUES(?,?,?,?)',
            current.tenant_id,
            line.id,
            reservation.id,
            stamp(),
          )
        }
        shortage += required - reservedQuantity
        if (partialAllowed && required > reservedQuantity) {
          if (product.fulfillment_mode === 'preorder') hasPreorderShortage = true
          const missing = required - reservedQuantity
          shortages.set(component.skuId, (shortages.get(component.skuId) ?? 0) + missing)
          shortageNotices.push({
            product,
            ordered: required,
            available: reservedQuantity,
            shortage: missing,
          })
        }
      }
      if (shortage > 0)
        await run(
          'UPDATE sales_order_lines SET shortage_quantity=? WHERE tenant_id=? AND id=?',
          shortage,
          current.tenant_id,
          line.id,
        )
    }
    if (shortages.size) {
      const requestId = newId()
      const createdAt = stamp()
      const number = `RR-${createdAt.slice(0, 10).replaceAll('-', '')}-${requestId.slice(0, 8).toUpperCase()}`
      await run(
        'INSERT INTO stock_restock_requests(id,tenant_id,number,warehouse_id,source_reference,note,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)',
        requestId,
        current.tenant_id,
        number,
        current.warehouse_id,
        current.number,
        hasPreorderShortage
          ? `Tự động tạo từ đơn pre-order ${current.number}`
          : `Tự động tạo do đơn ${current.number} thiếu tồn kho cần nhập bổ sung`,
        actor.userId,
        createdAt,
      )
      for (const [index, [skuId, requestedQuantity]] of [...shortages].entries())
        await run(
          'INSERT INTO stock_restock_request_lines(id,tenant_id,request_id,sku_id,line_number,requested_quantity) VALUES(?,?,?,?,?,?)',
          newId(),
          current.tenant_id,
          requestId,
          skuId,
          index + 1,
          requestedQuantity,
        )
      await notifyOrderShortageAsync(context.db, actor, {
        id: current.id,
        number: current.number,
        stage: 'confirmed',
        restockNumber: number,
        lines: shortageNotices,
      })
    }
    const confirmedAt = stamp()
    await run(
      "UPDATE sales_orders SET status='confirmed',confirmed_at=?,updated_at=? WHERE tenant_id=? AND id=? AND status='draft'",
      confirmedAt,
      confirmedAt,
      current.tenant_id,
      current.id,
    )
    return { id: current.id }
  }

  async function cancel(actor, input) {
    keys(input, ['id', 'reason'])
    const current = await order(actor, clean(input.id, 'ID đơn bán', 1, 200))
    if (!['draft', 'confirmed'].includes(current.status))
      fail('INVALID_TRANSITION', 'Chỉ đơn nháp hoặc đã xác nhận, chưa xuất kho, mới được hủy.', 409)
    const reason = clean(input.reason ?? '', 'Lý do hủy', 3, 2000)
    if (current.status === 'confirmed') {
      const reservations = await all(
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
          await executeInventory(actor, 'reservation.release', { id: reservation.id })
    }
    const cancelledAt = stamp()
    await run(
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
