import { clean, fail, integer, keys, safeAmount } from './helpers.mjs'

export function createSalesReturnCommands(context) {
  const { repo, executeInventory, order } = context
  const { all, get, run } = repo

  function returnedLines(current, input, salesLines) {
    if (
      !Array.isArray(input.lines) ||
      input.lines.length < 1 ||
      input.lines.length > salesLines.length
    )
      fail('INVALID_INPUT', 'Phiếu trả cần chọn từ 1 đến số dòng của đơn bán.')
    const byId = new Map(salesLines.map((line) => [line.id, line]))
    const seen = new Set()
    return input.lines.map((item) => {
      keys(item, ['lineId', 'quantity', 'serialNumbers'])
      const lineId = clean(item.lineId, 'ID dòng đơn hàng', 1, 200)
      if (seen.has(lineId)) fail('DUPLICATE_LINE', 'Dòng hàng trả bị lặp.')
      seen.add(lineId)
      const line = byId.get(lineId)
      if (!line) fail('NOT_FOUND', 'Dòng hàng không thuộc đơn bán.', 404)
      const quantity = integer(item.quantity, 'Số lượng trả', 1, line.quantity)
      const prior = repo.postedReturns(
        current.tenant_id,
        current.fulfillment_document_id,
        line.sku_id,
      )
      if (prior.quantity + quantity > line.quantity)
        fail('RETURN_QUANTITY_EXCEEDED', 'Số lượng trả vượt số lượng còn lại của dòng đơn.', 409)
      const serialNumbers = item.serialNumbers ?? []
      if (!Array.isArray(serialNumbers) || serialNumbers.length > 10000)
        fail('INVALID_INPUT', 'Danh sách serial trả không hợp lệ.')
      if (line.serial_tracked && serialNumbers.length !== quantity)
        fail('SERIAL_REQUIRED', `Cần nhập ${quantity} serial khi trả ${line.name_snapshot}.`)
      if (!line.serial_tracked && serialNumbers.length)
        fail('SERIAL_DISABLED', `${line.name_snapshot} không được cấu hình theo dõi serial.`)
      const sourceLine = get(
        'SELECT * FROM stock_document_lines WHERE tenant_id=? AND document_id=? AND sku_id=?',
        current.tenant_id,
        current.fulfillment_document_id,
        line.sku_id,
      )
      if (!sourceLine || sourceLine.inventory_value === null)
        fail('INVALID_RETURN_SOURCE', 'Không tìm thấy giá vốn ghi sổ của phiếu xuất.', 409)
      let unitCost
      if (line.serial_tracked) {
        const provenance = serialNumbers.map((serialNumber) => {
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
        if (new Set(serialNumbers).size !== serialNumbers.length)
          fail('DUPLICATE_SERIAL', 'Serial trả bị trùng.')
        unitCost = Math.round(provenance.reduce((sum, value) => sum + value, 0) / quantity)
      } else {
        const remainingQuantity = line.quantity - prior.quantity
        const remainingValue = sourceLine.inventory_value - prior.value
        const value =
          quantity === remainingQuantity
            ? remainingValue
            : safeAmount(
                (BigInt(remainingValue) * BigInt(quantity) + BigInt(remainingQuantity) / 2n) /
                  BigInt(remainingQuantity),
              )
        unitCost = Math.round(value / quantity)
      }
      return { line, quantity, unitCost, serialNumbers }
    })
  }

  function returnStock(actor, input) {
    keys(input, ['id', 'reason', 'lines'])
    const current = order(actor, clean(input.id, 'ID đơn bán', 1, 200))
    if (!['fulfilled', 'returned'].includes(current.status) || !current.fulfillment_document_id)
      fail('INVALID_TRANSITION', 'Chỉ đơn đã xuất kho mới được nhận hàng trả.', 409)
    const reason = clean(input.reason, 'Lý do trả hàng', 5, 2000)
    const salesLines = all(
      `SELECT l.*,s.serial_tracked FROM sales_order_lines l JOIN inventory_skus s
        ON s.tenant_id=l.tenant_id AND s.id=l.sku_id
        WHERE l.tenant_id=? AND l.sales_order_id=? ORDER BY l.id`,
      current.tenant_id,
      current.id,
    )
    const lines = returnedLines(current, input, salesLines)
    const source = get(
      "SELECT warehouse_id FROM stock_documents WHERE tenant_id=? AND id=? AND type='issue' AND status='posted'",
      current.tenant_id,
      current.fulfillment_document_id,
    )
    if (!source) fail('INVALID_RETURN_SOURCE', 'Phiếu xuất gốc không còn hợp lệ.', 409)
    const receipt = executeInventory(actor, 'document.create', {
      type: 'receipt',
      warehouseId: source.warehouse_id,
      returnToStock: true,
      sourceDocumentId: current.fulfillment_document_id,
      reference: current.reference || current.number,
      reason,
      lines: lines.map((item) => ({
        skuId: item.line.sku_id,
        locationId: item.line.location_id,
        quantity: item.quantity,
        unitCost: item.unitCost,
        serialNumbers: item.serialNumbers,
      })),
    })
    if (!receipt || typeof receipt.id !== 'string')
      throw new Error('Inventory return receipt did not return its identifier')
    executeInventory(actor, 'document.approve', { id: receipt.id })
    executeInventory(actor, 'document.post', { id: receipt.id })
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
    const totalReturned = salesLines.reduce(
      (total, line) =>
        total +
        repo.postedReturns(current.tenant_id, current.fulfillment_document_id, line.sku_id)
          .quantity,
      0,
    )
    const totalOrdered = salesLines.reduce((sum, line) => sum + line.quantity, 0)
    if (totalReturned === totalOrdered) {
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
