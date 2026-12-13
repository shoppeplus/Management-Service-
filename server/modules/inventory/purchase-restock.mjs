export function createInventoryPurchaseRestock(helpers) {
  const {
    fail,
    add,
    multiply,
    keys,
    text,
    integer,
    dateTime,
    now,
    id,
    requireRecord,
    warehouse,
    sku,
    location,
    get,
    all,
    run,
  } = helpers
  const purchaseLinePending = (tenantId, lineId) =>
    get(
      `SELECT COALESCE(SUM(l.quantity),0) AS quantity
    FROM purchase_receipt_lines p JOIN stock_document_lines l ON l.tenant_id=p.tenant_id AND l.id=p.document_line_id
    JOIN stock_documents d ON d.tenant_id=l.tenant_id AND d.id=l.document_id
    WHERE p.tenant_id=? AND p.purchase_order_line_id=? AND d.status IN ('draft','approved')`,
      tenantId,
      lineId,
    ).quantity

  const applyPurchaseReceipt = (actor, document, line) => {
    const linked = get(
      `SELECT p.*,o.status AS order_status,o.id AS order_id,o.warehouse_id,o.supplier_id
      FROM purchase_receipt_lines r JOIN purchase_order_lines p ON p.tenant_id=r.tenant_id AND p.id=r.purchase_order_line_id
      JOIN purchase_orders o ON o.tenant_id=p.tenant_id AND o.id=p.purchase_order_id
      WHERE r.tenant_id=? AND r.document_line_id=?`,
      actor.tenantId,
      line.id,
    )
    if (!linked) return null
    if (
      !['approved', 'partial'].includes(linked.order_status) ||
      document.type !== 'receipt' ||
      document.return_to_stock ||
      document.warehouse_id !== linked.warehouse_id ||
      document.supplier_id !== linked.supplier_id ||
      line.sku_id !== linked.sku_id ||
      line.location_id !== linked.location_id ||
      line.unit_cost !== linked.unit_cost
    )
      fail('PURCHASE_RECEIPT_INVALID', 'Phiếu nhập không khớp đơn mua đã duyệt.', 409)
    const supplier = requireRecord('suppliers', actor.tenantId, linked.supplier_id, 'Nhà cung cấp')
    if (!supplier.active) fail('SUPPLIER_INACTIVE', 'Nhà cung cấp đã ngừng hoạt động.')
    if (
      add(linked.received_quantity, purchaseLinePending(actor.tenantId, linked.id)) >
      linked.quantity
    )
      fail('PURCHASE_OVER_RECEIPT', 'Số lượng nhận vượt số đặt mua còn lại.', 409)
    run(
      'UPDATE purchase_order_lines SET received_quantity=received_quantity+? WHERE tenant_id=? AND id=?',
      line.quantity,
      actor.tenantId,
      linked.id,
    )
    return linked.order_id
  }

  const authorizePurchaseReceipt = (actor, document) => {
    if (document.type !== 'receipt' || document.return_to_stock || actor.openingStockImport) return
    const receipt = get(
      'SELECT purchase_order_id FROM purchase_order_receipts WHERE tenant_id=? AND document_id=?',
      actor.tenantId,
      document.id,
    )
    if (!receipt) {
      if (!['owner', 'admin'].includes(actor.role))
        fail(
          'PURCHASE_ORDER_REQUIRED',
          'Phiếu nhập mua phải được tạo từ đơn mua; quản lý kho chỉ nhận sau khi kế toán duyệt.',
          403,
        )
      return
    }
    const order = requireRecord(
      'purchase_orders',
      actor.tenantId,
      receipt.purchase_order_id,
      'Đơn mua hàng',
    )
    if (!['approved', 'partial'].includes(order.status))
      fail('PURCHASE_NOT_APPROVED', 'Đơn mua chưa được kế toán duyệt.', 409)
    if (!actor.permissions.includes('purchaseOrder.receive'))
      fail('FORBIDDEN', 'Chỉ quản lý kho mới được ghi nhận phiếu nhận theo đơn mua.', 403)
  }

  return {
    purchaseLinePending,
    applyPurchaseReceipt,
    authorizePurchaseReceipt,
    execute(actor, action, input) {
      const tenantId = actor.tenantId
      if (action === 'purchaseRequest.create') {
        keys(input, ['warehouseId', 'sourceReference', 'note', 'lines'])
        warehouse(actor, input.warehouseId)
        if (!Array.isArray(input.lines) || input.lines.length < 1 || input.lines.length > 100)
          fail('INVALID_INPUT', 'Yêu cầu nhập hàng cần từ 1 đến 100 dòng.')
        const requestId = id()
        const number = `RR-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${requestId.slice(0, 8).toUpperCase()}`
        run(
          'INSERT INTO stock_restock_requests(id,tenant_id,number,warehouse_id,source_reference,note,created_by,created_at) VALUES (?,?,?,?,?,?,?,?)',
          requestId,
          tenantId,
          number,
          input.warehouseId,
          text(input.sourceReference ?? '', 'Tham chiếu nguồn', 0, 200),
          text(input.note ?? '', 'Ghi chú', 0, 2000),
          actor.userId,
          now(),
        )
        const seen = new Set()
        for (const [index, line] of input.lines.entries()) {
          keys(line, ['skuId', 'requestedQuantity'])
          const product = sku(actor, line.skuId)
          if (seen.has(product.id)) fail('DUPLICATE_LINE', 'SKU bị trùng trong yêu cầu nhập hàng.')
          seen.add(product.id)
          const quantity = integer(line.requestedQuantity, 'Số lượng cần bổ sung', 1, 1000000000)
          const availability = all(
            'SELECT on_hand,reserved,damaged,warranty FROM balances WHERE tenant_id=? AND warehouse_id=? AND sku_id=?',
            tenantId,
            input.warehouseId,
            product.id,
          ).reduce(
            (total, balance) =>
              add(total, balance.on_hand - balance.reserved - balance.damaged - balance.warranty),
            0,
          )
          if (availability >= quantity)
            fail(
              'STOCK_AVAILABLE',
              `Kho vẫn còn đủ hàng ${product.sku}; chỉ gửi yêu cầu khi số cần bổ sung vượt tồn khả dụng.`,
              409,
            )
          run(
            'INSERT INTO stock_restock_request_lines(id,tenant_id,request_id,sku_id,line_number,requested_quantity) VALUES (?,?,?,?,?,?)',
            id(),
            tenantId,
            requestId,
            product.id,
            index + 1,
            quantity,
          )
        }
        return { id: requestId, number }
      }
      if (action === 'purchaseOrder.create') {
        keys(input, ['warehouseId', 'supplierId', 'reference', 'note', 'lines', 'restockRequestId'])
        warehouse(actor, input.warehouseId)
        const supplier = requireRecord('suppliers', tenantId, input.supplierId, 'Nhà cung cấp')
        if (!supplier.active) fail('SUPPLIER_INACTIVE', 'Nhà cung cấp đã ngừng hoạt động.')
        if (!Array.isArray(input.lines) || input.lines.length < 1 || input.lines.length > 200)
          fail('INVALID_INPUT', 'Đơn mua cần từ 1 đến 200 dòng hàng.')
        let restockRequest = null
        if (input.restockRequestId !== undefined) {
          restockRequest = requireRecord(
            'stock_restock_requests',
            tenantId,
            input.restockRequestId,
            'Yêu cầu nhập hàng',
          )
          if (restockRequest.status !== 'open')
            fail('INVALID_TRANSITION', 'Yêu cầu nhập hàng đã được xử lý.', 409)
          if (restockRequest.warehouse_id !== input.warehouseId)
            fail('WAREHOUSE_MISMATCH', 'Đơn mua phải nhập vào kho trong yêu cầu.', 409)
          if (
            get(
              "SELECT 1 FROM purchase_orders WHERE tenant_id=? AND restock_request_id=? AND status!='cancelled'",
              tenantId,
              restockRequest.id,
            )
          )
            fail('REQUEST_ALREADY_PROPOSED', 'Yêu cầu đã có đơn mua hàng.', 409)
          const requestedLines = all(
            'SELECT sku_id,requested_quantity FROM stock_restock_request_lines WHERE tenant_id=? AND request_id=?',
            tenantId,
            restockRequest.id,
          )
          const proposedQuantities = new Map()
          for (const line of input.lines) {
            if (!line || typeof line !== 'object' || Array.isArray(line)) continue
            const skuId = text(line.skuId, 'SKU', 1, 200)
            const quantity = integer(line.quantity, 'Số lượng đặt', 1, 1000000000)
            proposedQuantities.set(skuId, (proposedQuantities.get(skuId) ?? 0) + quantity)
          }
          if (
            requestedLines.some(
              (line) => (proposedQuantities.get(line.sku_id) ?? 0) < line.requested_quantity,
            )
          )
            fail(
              'REQUEST_LINES_INCOMPLETE',
              'Đơn mua phải bao gồm đầy đủ mặt hàng và số lượng đã yêu cầu.',
              409,
            )
        }
        const entityId = id()
        const number = `PO-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${entityId.slice(0, 8).toUpperCase()}`
        run(
          'INSERT INTO purchase_orders(id,tenant_id,number,warehouse_id,supplier_id,reference,note,created_by,created_at,restock_request_id) VALUES (?,?,?,?,?,?,?,?,?,?)',
          entityId,
          tenantId,
          number,
          input.warehouseId,
          supplier.id,
          text(input.reference ?? '', 'Tham chiếu', 0, 200),
          text(input.note ?? '', 'Ghi chú', 0, 2000),
          actor.userId,
          now(),
          restockRequest?.id ?? null,
        )
        const seen = new Set()
        for (const [index, line] of input.lines.entries()) {
          keys(line, ['skuId', 'quantity', 'unitCost', 'locationId'])
          const product = sku(actor, line.skuId)
          const position = location(actor, input.warehouseId, line.locationId)
          const quantity = integer(line.quantity, 'Số lượng đặt', 1, 1000000000)
          const unitCost = integer(line.unitCost, 'Giá vốn đặt')
          multiply(quantity, unitCost)
          const unique = `${product.id}:${position.id}`
          if (seen.has(unique)) fail('DUPLICATE_LINE', 'SKU và vị trí bị trùng trong đơn mua.')
          seen.add(unique)
          run(
            'INSERT INTO purchase_order_lines(id,tenant_id,purchase_order_id,sku_id,location_id,line_number,quantity,unit_cost) VALUES (?,?,?,?,?,?,?,?)',
            id(),
            tenantId,
            entityId,
            product.id,
            position.id,
            index + 1,
            quantity,
            unitCost,
          )
        }
        return { id: entityId, number }
      }
      if (['purchaseOrder.approve', 'purchaseOrder.cancel'].includes(action)) {
        keys(input, ['id'])
        const order = requireRecord('purchase_orders', tenantId, input.id, 'Đơn mua hàng')
        if (action === 'purchaseOrder.approve') {
          if (order.status !== 'draft')
            fail('INVALID_TRANSITION', 'Chỉ đơn mua nháp được duyệt.', 409)
          if (order.created_by === actor.userId && actor.role !== 'owner')
            fail('SELF_APPROVAL', 'Người lập đơn mua không thể tự phê duyệt.', 403)
          warehouse(actor, order.warehouse_id)
          const supplier = requireRecord('suppliers', tenantId, order.supplier_id, 'Nhà cung cấp')
          if (!supplier.active) fail('SUPPLIER_INACTIVE', 'Nhà cung cấp đã ngừng hoạt động.')
          run(
            "UPDATE purchase_orders SET status='approved',approved_by=?,approved_at=? WHERE tenant_id=? AND id=?",
            actor.userId,
            now(),
            tenantId,
            order.id,
          )
        } else {
          if (!['draft', 'approved'].includes(order.status))
            fail(
              'INVALID_TRANSITION',
              'Đơn mua đã nhận một phần hoặc hoàn tất không thể hủy; cần lập nghiệp vụ bù riêng.',
              409,
            )
          if (
            get(
              "SELECT 1 FROM purchase_receipt_lines r JOIN purchase_order_lines l ON l.tenant_id=r.tenant_id AND l.id=r.purchase_order_line_id JOIN stock_document_lines sl ON sl.tenant_id=r.tenant_id AND sl.id=r.document_line_id JOIN stock_documents d ON d.tenant_id=sl.tenant_id AND d.id=sl.document_id WHERE r.tenant_id=? AND l.purchase_order_id=? AND d.status!='cancelled'",
              tenantId,
              order.id,
            )
          )
            fail(
              'PURCHASE_RECEIPT_PENDING',
              'Hãy hủy các phiếu nhận hàng chưa ghi sổ trước khi hủy đơn mua.',
              409,
            )
          run(
            "UPDATE purchase_orders SET status='cancelled',cancelled_at=? WHERE tenant_id=? AND id=?",
            now(),
            tenantId,
            order.id,
          )
        }
        return { id: order.id }
      }
      if (action === 'purchaseOrder.receive') {
        keys(input, ['id', 'lines', 'reference'])
        const order = requireRecord('purchase_orders', tenantId, input.id, 'Đơn mua hàng')
        if (!['approved', 'partial'].includes(order.status))
          fail('INVALID_TRANSITION', 'Chỉ đơn mua đã duyệt và chưa nhận đủ được nhận hàng.', 409)
        warehouse(actor, order.warehouse_id)
        const supplier = requireRecord('suppliers', tenantId, order.supplier_id, 'Nhà cung cấp')
        if (!supplier.active) fail('SUPPLIER_INACTIVE', 'Nhà cung cấp đã ngừng hoạt động.')
        if (!Array.isArray(input.lines) || !input.lines.length || input.lines.length > 200)
          fail('INVALID_INPUT', 'Phiếu nhận cần từ 1 đến 200 dòng.')
        const seen = new Set()
        const staged = []
        for (const line of input.lines) {
          keys(line, ['purchaseOrderLineId', 'quantity', 'serialNumbers', 'supplierWarrantyEndsAt'])
          const poLine = requireRecord(
            'purchase_order_lines',
            tenantId,
            line.purchaseOrderLineId,
            'Dòng đơn mua',
          )
          if (poLine.purchase_order_id !== order.id || seen.has(poLine.id))
            fail('INVALID_PURCHASE_ORDER_LINE', 'Dòng không thuộc đơn mua hoặc bị lặp.', 409)
          seen.add(poLine.id)
          const quantity = integer(line.quantity, 'Số lượng nhận', 1, 1000000000)
          const pending = purchaseLinePending(tenantId, poLine.id)
          if (add(poLine.received_quantity, add(pending, quantity)) > poLine.quantity)
            fail('PURCHASE_OVER_RECEIPT', 'Số lượng nhận vượt số đặt mua còn lại.', 409)
          const product = sku(actor, poLine.sku_id)
          const serialNumbers = line.serialNumbers ?? []
          if (!Array.isArray(serialNumbers) || serialNumbers.length > 10000)
            fail('INVALID_INPUT', 'Danh sách serial không hợp lệ.')
          const cleaned = serialNumbers.map((serial) => text(serial, 'Serial', 1, 120))
          if (product.serial_tracked && cleaned.length !== quantity)
            fail('SERIAL_REQUIRED', 'Số serial nhận phải bằng số lượng đặt nhận.')
          if (!product.serial_tracked && cleaned.length)
            fail('SERIAL_DISABLED', 'SKU này không được cấu hình quản lý serial.')
          if (new Set(cleaned).size !== cleaned.length)
            fail('DUPLICATE_SERIAL', 'Serial bị trùng trong phiếu nhận.')
          staged.push({
            poLine,
            quantity,
            serialNumbers: cleaned,
            supplierWarrantyEndsAt: dateTime(
              line.supplierWarrantyEndsAt,
              'Hạn bảo hành nhà cung cấp',
            ),
          })
        }
        const receiptId = id()
        const number = `PN-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${receiptId.slice(0, 8).toUpperCase()}`
        run(
          'INSERT INTO stock_documents(id,tenant_id,number,type,warehouse_id,supplier_id,reference,reason,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
          receiptId,
          tenantId,
          number,
          'receipt',
          order.warehouse_id,
          order.supplier_id,
          text(input.reference ?? order.number, 'Tham chiếu', 1, 200),
          `Nhận theo đơn mua ${order.number}`,
          actor.userId,
          now(),
        )
        run(
          'INSERT INTO purchase_order_receipts(tenant_id,purchase_order_id,document_id) VALUES (?,?,?)',
          tenantId,
          order.id,
          receiptId,
        )
        for (const { poLine, quantity, serialNumbers, supplierWarrantyEndsAt } of staged) {
          const documentLineId = id()
          run(
            'INSERT INTO stock_document_lines(id,tenant_id,document_id,sku_id,location_id,quantity,unit_cost,serial_numbers_json,supplier_warranty_ends_at) VALUES (?,?,?,?,?,?,?,?,?)',
            documentLineId,
            tenantId,
            receiptId,
            poLine.sku_id,
            poLine.location_id,
            quantity,
            poLine.unit_cost,
            JSON.stringify(serialNumbers),
            supplierWarrantyEndsAt,
          )
          run(
            'INSERT INTO purchase_receipt_lines(tenant_id,document_line_id,purchase_order_line_id) VALUES (?,?,?)',
            tenantId,
            documentLineId,
            poLine.id,
          )
        }
        return { id: receiptId, number, purchaseOrderId: order.id }
      }
      return null
    },
  }
}
