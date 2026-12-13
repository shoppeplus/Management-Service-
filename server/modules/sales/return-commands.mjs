import { clean, fail, integer, keys, safeAmount } from './helpers.mjs'

export function createSalesReturnCommands(context) {
  const { repo, executeInventory, order } = context
  const { all, get, run } = repo

  function returnedLines(input, salesLines) {
    if (
      !Array.isArray(input.lines) ||
      input.lines.length < 1 ||
      input.lines.length > salesLines.length
    )
      fail('INVALID_INPUT', 'Phiếu trả cần chọn từ 1 đến số dòng của đơn bán.')
    const byId = new Map(salesLines.map((line) => [line.id, line]))
    const seen = new Set()
    return input.lines.map((item) => {
      keys(item, ['lineId', 'quantity', 'serialNumbers', 'disposition'])
      const lineId = clean(item.lineId, 'ID dòng đơn hàng', 1, 200)
      if (seen.has(lineId)) fail('DUPLICATE_LINE', 'Dòng hàng trả bị lặp.')
      seen.add(lineId)
      const line = byId.get(lineId)
      if (!line) fail('NOT_FOUND', 'Dòng hàng không thuộc đơn bán.', 404)
      const quantity = integer(item.quantity, 'Số lượng trả', 1, line.quantity)
      if (repo.returnedLineQuantity(line.tenant_id, line.id) + quantity > line.quantity)
        fail('RETURN_QUANTITY_EXCEEDED', 'Số lượng trả vượt số lượng còn lại của dòng đơn.', 409)
      const serialNumbers = item.serialNumbers ?? []
      if (!Array.isArray(serialNumbers) || serialNumbers.length > 10000)
        fail('INVALID_INPUT', 'Danh sách serial trả không hợp lệ.')
      const disposition = item.disposition ?? 'restock_good'
      if (!['restock_good', 'damaged', 'warranty_hold'].includes(disposition))
        fail('INVALID_INPUT', 'Phân loại hàng hoàn không hợp lệ.')
      return { line, quantity, disposition, serialNumbers }
    })
  }

  function returnStock(actor, input) {
    keys(input, ['id', 'reason', 'lines'])
    const current = order(actor, clean(input.id, 'ID đơn bán', 1, 200))
    if (!['fulfilled', 'returned'].includes(current.status) || !current.fulfillment_document_id)
      fail('INVALID_TRANSITION', 'Chỉ đơn đã xuất kho mới được nhận hàng trả.', 409)
    const reason = clean(input.reason, 'Lý do trả hàng', 5, 2000)
    const salesLines = all(
      `SELECT l.*,s.serial_tracked,s.fulfillment_mode FROM sales_order_lines l JOIN inventory_skus s
        ON s.tenant_id=l.tenant_id AND s.id=l.sku_id
        WHERE l.tenant_id=? AND l.sales_order_id=? ORDER BY l.id`,
      current.tenant_id,
      current.id,
    )
    const lines = returnedLines(input, salesLines)
    const source = get(
      "SELECT warehouse_id FROM stock_documents WHERE tenant_id=? AND id=? AND type='issue' AND status='posted'",
      current.tenant_id,
      current.fulfillment_document_id,
    )
    if (!source) fail('INVALID_RETURN_SOURCE', 'Phiếu xuất gốc không còn hợp lệ.', 409)
    const physicalByLocation = new Map()
    const serialsSeen = new Set()
    for (const item of lines) {
      const components = all(
        `SELECT r.sku_id,r.location_id,r.quantity,s.serial_tracked,s.sku
          FROM sales_order_line_reservations l
          JOIN reservations r ON r.tenant_id=l.tenant_id AND r.id=l.reservation_id
          JOIN inventory_skus s ON s.tenant_id=r.tenant_id AND s.id=r.sku_id
          WHERE l.tenant_id=? AND l.sales_order_line_id=? ORDER BY r.sku_id,r.id`,
        current.tenant_id,
        item.line.id,
      )
      if (!components.length)
        fail('INVALID_RETURN_SOURCE', 'Không tìm thấy SKU vật lý đã giữ cho dòng đơn.', 409)
      let serialOffset = 0
      for (const component of components) {
        if (component.quantity % item.line.quantity !== 0)
          fail('INVALID_RETURN_SOURCE', 'Định mức SKU thành phần của đơn không hợp lệ.', 409)
        const quantity = (component.quantity / item.line.quantity) * item.quantity
        const serialNumbers = component.serial_tracked
          ? item.serialNumbers.slice(serialOffset, serialOffset + quantity)
          : []
        if (component.serial_tracked) {
          if (serialNumbers.length !== quantity)
            fail('SERIAL_REQUIRED', `Cần nhập ${quantity} serial cho SKU ${component.sku}.`)
          serialOffset += quantity
        }
        for (const serial of serialNumbers) {
          if (serialsSeen.has(serial)) fail('DUPLICATE_SERIAL', 'Serial trả bị trùng.')
          serialsSeen.add(serial)
        }
        const key = `${component.sku_id}:${component.location_id}`
        const physical = physicalByLocation.get(key) ?? {
          skuId: component.sku_id,
          locationId: component.location_id,
          quantity: 0,
          serialNumbers: [],
          dispositions: new Map(),
        }
        physical.quantity += quantity
        physical.serialNumbers.push(...serialNumbers)
        const disposition = physical.dispositions.get(item.disposition) ?? {
          quantity: 0,
          serialNumbers: [],
        }
        disposition.quantity += quantity
        disposition.serialNumbers.push(...serialNumbers)
        physical.dispositions.set(item.disposition, disposition)
        physicalByLocation.set(key, physical)
      }
      if (serialOffset !== item.serialNumbers.length)
        fail(
          item.serialNumbers.length ? 'SERIAL_DISABLED' : 'SERIAL_REQUIRED',
          `${item.line.name_snapshot}: danh sách serial không khớp hàng có theo dõi serial.`,
        )
    }

    const returnQuantities = new Map()
    const receiptLines = [...physicalByLocation.values()].map((item) => {
      const sourceLines = all(
        `SELECT id,quantity,inventory_value FROM stock_document_lines
          WHERE tenant_id=? AND document_id=? AND sku_id=? ORDER BY id`,
        current.tenant_id,
        current.fulfillment_document_id,
        item.skuId,
      )
      const sourceQuantity = sourceLines.reduce((sum, row) => sum + row.quantity, 0)
      const sourceValue = sourceLines.reduce((sum, row) => sum + (row.inventory_value ?? 0), 0)
      if (!sourceLines.length || sourceLines.some((row) => row.inventory_value === null))
        fail('INVALID_RETURN_SOURCE', 'Không tìm thấy giá vốn ghi sổ của phiếu xuất.', 409)
      const prior =
        returnQuantities.get(item.skuId) ??
        repo.postedReturns(current.tenant_id, current.fulfillment_document_id, item.skuId)
      const remainingQuantity = sourceQuantity - prior.quantity
      const remainingValue = sourceValue - prior.value
      if (item.quantity > remainingQuantity || remainingQuantity <= 0)
        fail(
          'RETURN_QUANTITY_EXCEEDED',
          'Số lượng trả vượt lượng đã xuất còn có thể nhận lại.',
          409,
        )
      let value
      if (item.serialNumbers.length) {
        const sourceLine = get(
          `SELECT id FROM stock_document_lines
            WHERE tenant_id=? AND document_id=? AND sku_id=? AND location_id=?`,
          current.tenant_id,
          current.fulfillment_document_id,
          item.skuId,
          item.locationId,
        )
        if (!sourceLine)
          fail('INVALID_RETURN_SOURCE', 'Không tìm thấy vị trí xuất của serial trả.', 409)
        const provenance = item.serialNumbers.map((serialNumber) => {
          const row = get(
            `SELECT p.unit_value FROM serial_issues p JOIN serials s
              ON s.tenant_id=p.tenant_id AND s.id=p.serial_id
              WHERE p.tenant_id=? AND p.document_id=? AND p.line_id=? AND s.serial_number=?
                AND p.returned_by_document_id IS NULL`,
            current.tenant_id,
            current.fulfillment_document_id,
            sourceLine.id,
            clean(serialNumber, 'Serial Number', 1, 120),
          )
          if (!row)
            fail(
              'INVALID_SERIAL_RETURN',
              `Serial ${serialNumber} không thuộc phiếu xuất này hoặc đã trả.`,
              409,
            )
          return row.unit_value
        })
        value = provenance.reduce((sum, unitValue) => sum + unitValue, 0)
      } else {
        value =
          item.quantity === remainingQuantity
            ? remainingValue
            : safeAmount(
                (BigInt(remainingValue) * BigInt(item.quantity) + BigInt(remainingQuantity) / 2n) /
                  BigInt(remainingQuantity),
              )
      }
      const nextPrior = {
        quantity: prior.quantity + item.quantity,
        value: prior.value + value,
      }
      returnQuantities.set(item.skuId, nextPrior)
      return {
        skuId: item.skuId,
        locationId: item.locationId,
        quantity: item.quantity,
        unitCost: Math.round(value / item.quantity),
        serialNumbers: item.serialNumbers,
      }
    })
    const receipt = executeInventory(actor, 'document.create', {
      type: 'receipt',
      warehouseId: source.warehouse_id,
      returnToStock: true,
      sourceDocumentId: current.fulfillment_document_id,
      reference: current.reference || current.number,
      reason,
      lines: receiptLines,
    })
    if (!receipt || typeof receipt.id !== 'string')
      throw new Error('Inventory return receipt did not return its identifier')
    executeInventory(actor, 'document.approve', { id: receipt.id })
    executeInventory(actor, 'document.post', { id: receipt.id })
    for (const item of physicalByLocation.values())
      for (const [disposition, details] of item.dispositions) {
        if (disposition === 'restock_good') continue
        executeInventory(actor, 'quality.reclassify', {
          warehouseId: source.warehouse_id,
          locationId: item.locationId,
          skuId: item.skuId,
          quantity: details.quantity,
          from: 'available',
          to: disposition === 'damaged' ? 'damaged' : 'warranty',
          reason: `Kiểm định hàng hoàn đơn ${current.number}`,
          serialNumbers: details.serialNumbers,
        })
      }
    run(
      'INSERT INTO sales_order_returns(tenant_id,sales_order_id,document_id,created_at) VALUES(?,?,?,?)',
      current.tenant_id,
      current.id,
      receipt.id,
      context.stamp(),
    )
    for (const item of lines)
      run(
        'INSERT INTO sales_order_return_lines(tenant_id,return_document_id,sales_order_line_id,quantity) VALUES(?,?,?,?)',
        current.tenant_id,
        receipt.id,
        item.line.id,
        item.quantity,
      )
    if (
      salesLines.every(
        (line) => repo.returnedLineQuantity(current.tenant_id, line.id) === line.quantity,
      )
    ) {
      const returnedAt = context.stamp()
      run(
        "UPDATE sales_orders SET status='returned',returned_at=?,updated_at=? WHERE tenant_id=? AND id=?",
        returnedAt,
        returnedAt,
        current.tenant_id,
        current.id,
      )
    }
    return { id: current.id, documentId: receipt.id }
  }

  return { returnStock }
}
