export function createInventoryStockDocuments(
  helpers,
  {
    serialMovement,
    returnValuation,
    consumeReservations,
    applyPurchaseReceipt,
    authorizePurchaseReceipt,
    recordSerialIssue,
  },
) {
  const {
    fail,
    add,
    multiply,
    integer,
    bool,
    own,
    now,
    id,
    text,
    keys,
    requireRecord,
    warehouse,
    sku,
    location,
    configuration,
    get,
    all,
    run,
    movement,
  } = helpers
  return function executeInventoryStockDocuments(actor, action, input) {
    const tenantId = actor.tenantId
    if (action === 'document.create') {
      keys(input, [
        'type',
        'warehouseId',
        'targetWarehouseId',
        'supplierId',
        'reference',
        'reason',
        'lines',
        'returnToStock',
        'sourceDocumentId',
      ])
      if (!['receipt', 'issue', 'transfer', 'adjustment'].includes(input.type))
        fail('INVALID_INPUT', 'Loại phiếu không hợp lệ.')
      if (actor.role === 'receiver' && !['receipt', 'transfer'].includes(input.type))
        fail('FORBIDDEN', 'Nhân viên nhập kho chỉ lập phiếu nhập/chuyển kho.', 403)
      if (actor.role === 'issuer' && !['issue', 'transfer'].includes(input.type))
        fail('FORBIDDEN', 'Nhân viên xuất kho chỉ lập phiếu xuất/chuyển kho.', 403)
      warehouse(actor, input.warehouseId)
      if (input.type === 'transfer') {
        if (!configuration(tenantId).multiWarehouseEnabled)
          fail('MULTI_WAREHOUSE_DISABLED', 'Chuyển kho chưa được bật trong cấu hình.', 409)
        warehouse(actor, input.targetWarehouseId)
        if (input.targetWarehouseId === input.warehouseId)
          fail('INVALID_INPUT', 'Kho đích phải khác kho nguồn.')
      } else if (input.targetWarehouseId) fail('INVALID_INPUT', 'Chỉ phiếu chuyển kho có kho đích.')
      if (input.supplierId) {
        const supplier = requireRecord('suppliers', tenantId, input.supplierId, 'Nhà cung cấp')
        if (!supplier.active) fail('SUPPLIER_INACTIVE', 'Nhà cung cấp đã ngừng hoạt động.')
      }
      const returning = own(input, 'returnToStock') ? bool(input.returnToStock, 'Nhập hàng trả') : 0
      if (returning && input.type !== 'receipt')
        fail('INVALID_INPUT', 'Nhập hàng trả chỉ dùng phiếu nhập.')
      if (
        input.type === 'receipt' &&
        !returning &&
        !actor.openingStockImport &&
        !['owner', 'admin'].includes(actor.role)
      )
        fail(
          'PURCHASE_ORDER_REQUIRED',
          'Phiếu nhập mua phải được tạo từ đơn mua đã được kế toán duyệt.',
          403,
        )
      if (returning) {
        const source = requireRecord(
          'stock_documents',
          tenantId,
          input.sourceDocumentId,
          'Phiếu xuất gốc',
        )
        if (source.type !== 'issue' || source.status !== 'posted')
          fail('INVALID_RETURN_SOURCE', 'Hàng trả phải tham chiếu phiếu xuất đã ghi sổ.')
      } else if (input.sourceDocumentId)
        fail('INVALID_INPUT', 'Chỉ phiếu nhập hàng trả được tham chiếu phiếu xuất gốc.')
      const reference = text(input.reference ?? '', 'Tham chiếu', returning ? 1 : 0, 200)
      const reason = text(
        input.reason ?? '',
        'Lý do',
        input.type === 'adjustment' || returning ? 5 : 0,
        2000,
      )
      if (!Array.isArray(input.lines) || !input.lines.length || input.lines.length > 200)
        fail('INVALID_INPUT', 'Phiếu cần từ 1 đến 200 dòng hàng.')
      const entityId = id()
      const number = `${{ receipt: 'PN', issue: 'PX', transfer: 'CK', adjustment: 'DC' }[input.type]}-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${entityId.slice(0, 8).toUpperCase()}`
      run(
        'INSERT INTO stock_documents(id,tenant_id,number,type,warehouse_id,target_warehouse_id,supplier_id,reference,reason,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        entityId,
        tenantId,
        number,
        input.type,
        input.warehouseId,
        input.type === 'transfer' ? input.targetWarehouseId : null,
        input.supplierId || null,
        reference,
        reason,
        actor.userId,
        now(),
      )
      if (returning)
        run(
          'UPDATE stock_documents SET return_to_stock=1 WHERE tenant_id=? AND id=?',
          tenantId,
          entityId,
        )
      if (returning)
        run(
          'INSERT INTO stock_document_returns(tenant_id,document_id,source_document_id) VALUES (?,?,?)',
          tenantId,
          entityId,
          input.sourceDocumentId,
        )
      const seen = new Set()
      const serialsSeen = new Set()
      for (const line of input.lines) {
        keys(line, [
          'skuId',
          'quantity',
          'unitCost',
          'locationId',
          'targetLocationId',
          'serialNumbers',
          'reservationId',
          'reservationIds',
          'reservationAllocations',
        ])
        const product = sku(actor, line.skuId)
        const source = location(actor, input.warehouseId, line.locationId)
        const target =
          input.type === 'transfer'
            ? location(actor, input.targetWarehouseId, line.targetLocationId)
            : null
        const quantity = integer(
          line.quantity,
          'Số lượng',
          input.type === 'adjustment' ? -1000000000 : 1,
          1000000000,
        )
        if (quantity === 0) fail('INVALID_INPUT', 'Số lượng điều chỉnh phải khác 0.')
        const unique = `${product.id}:${source.id}`
        if (seen.has(unique)) fail('DUPLICATE_LINE', 'SKU và vị trí bị trùng trong phiếu.')
        seen.add(unique)
        const incoming = input.type === 'receipt' || (input.type === 'adjustment' && quantity > 0)
        const unitCost = incoming
          ? integer(line.unitCost, 'Giá vốn nhập')
          : integer(line.unitCost ?? 0, 'Giá vốn')
        if (incoming) multiply(quantity, unitCost)
        const serialNumbers = line.serialNumbers ?? []
        if (!Array.isArray(serialNumbers) || serialNumbers.length > 10000)
          fail('INVALID_INPUT', 'Danh sách serial không hợp lệ.')
        const cleaned = serialNumbers.map((serial) => text(serial, 'Serial', 1, 120))
        if (product.serial_tracked && cleaned.length !== Math.abs(quantity))
          fail('SERIAL_REQUIRED', 'Số serial phải bằng số lượng thiết bị.')
        if (!product.serial_tracked && cleaned.length)
          fail('SERIAL_DISABLED', 'SKU này không được cấu hình quản lý serial.')
        for (const serial of cleaned) {
          if (serialsSeen.has(serial)) fail('DUPLICATE_SERIAL', 'Serial bị trùng trong phiếu.')
          serialsSeen.add(serial)
        }
        let allocations = line.reservationAllocations ?? []
        if (own(line, 'reservationId') || own(line, 'reservationIds')) {
          if (
            own(line, 'reservationAllocations') ||
            (own(line, 'reservationId') && own(line, 'reservationIds'))
          )
            fail(
              'INVALID_INPUT',
              'Chọn reservationId(s) hoặc reservationAllocations, không trộn các dạng.',
            )
          const selected = own(line, 'reservationId') ? [line.reservationId] : line.reservationIds
          if (
            !Array.isArray(selected) ||
            selected.length > 100 ||
            new Set(selected).size !== selected.length
          )
            fail('INVALID_INPUT', 'Danh sách giữ hàng không hợp lệ.')
          allocations = selected.map((reservationId) => {
            const held = requireRecord('reservations', tenantId, reservationId, 'Giữ hàng')
            return { reservationId, quantity: held.quantity_remaining }
          })
        }
        if (!Array.isArray(allocations) || allocations.length > 100)
          fail('INVALID_INPUT', 'Danh sách phân bổ giữ hàng không hợp lệ.')
        const allocationIds = new Set()
        let allocationQuantity = 0
        for (const allocation of allocations) {
          keys(allocation, ['reservationId', 'quantity'])
          const held = requireRecord('reservations', tenantId, allocation.reservationId, 'Giữ hàng')
          const reservedQuantity = integer(allocation.quantity, 'Lượng giữ tiêu thụ', 1)
          if (
            allocationIds.has(held.id) ||
            !['active', 'partial'].includes(held.status) ||
            held.warehouse_id !== input.warehouseId ||
            held.location_id !== source.id ||
            held.sku_id !== product.id ||
            held.quantity_remaining < reservedQuantity ||
            input.type !== 'issue'
          )
            fail(
              'RESERVATION_UNAVAILABLE',
              'Giữ hàng không khớp SKU/kho/vị trí hoặc không còn đủ lượng.',
              409,
            )
          allocationIds.add(held.id)
          allocationQuantity = add(allocationQuantity, reservedQuantity)
        }
        if (allocationQuantity > 0 && allocationQuantity > quantity)
          fail('INVALID_RESERVATION_ALLOCATION', 'Tổng lượng giữ tiêu thụ vượt số lượng xuất.')
        const lineId = id()
        run(
          'INSERT INTO stock_document_lines(id,tenant_id,document_id,sku_id,location_id,target_location_id,quantity,unit_cost,serial_numbers_json) VALUES (?,?,?,?,?,?,?,?,?)',
          lineId,
          tenantId,
          entityId,
          product.id,
          source.id,
          target?.id ?? null,
          quantity,
          unitCost,
          JSON.stringify(cleaned),
        )
        for (const allocation of allocations)
          run(
            'INSERT INTO reservation_allocations(tenant_id,document_line_id,reservation_id,quantity) VALUES (?,?,?,?)',
            tenantId,
            lineId,
            allocation.reservationId,
            allocation.quantity,
          )
      }
      return { id: entityId, number }
    }
    if (
      [
        'document.approve',
        'document.post',
        'document.cancel',
        'document.transfer_receive',
      ].includes(action)
    ) {
      keys(input, ['id'])
      const document = requireRecord('stock_documents', tenantId, input.id, 'Phiếu kho')
      authorizePurchaseReceipt(actor, document)
      if (actor.role === 'receiver' && !['receipt', 'transfer'].includes(document.type))
        fail('FORBIDDEN', 'Nhân viên nhận hàng chỉ duyệt/ghi sổ phiếu nhập hoặc chuyển kho.', 403)
      if (action === 'document.approve') {
        if (document.status !== 'draft')
          fail('INVALID_TRANSITION', 'Chỉ phiếu nháp được duyệt.', 409)
        run(
          "UPDATE stock_documents SET status='approved',approved_by=?,approved_at=? WHERE tenant_id=? AND id=?",
          actor.userId,
          now(),
          tenantId,
          document.id,
        )
      } else if (action === 'document.cancel') {
        if (!['draft', 'approved'].includes(document.status))
          fail(
            'INVALID_TRANSITION',
            'Phiếu đã ghi sổ không được hủy. Hãy lập phiếu đảo/điều chỉnh có lý do.',
            409,
          )
        run(
          "UPDATE stock_documents SET status='cancelled' WHERE tenant_id=? AND id=?",
          tenantId,
          document.id,
        )
      } else {
        const receiving = action === 'document.transfer_receive'
        if (receiving && (document.type !== 'transfer' || document.status !== 'in_transit'))
          fail('INVALID_TRANSITION', 'Chỉ nhận phiếu chuyển kho đang vận chuyển.', 409)
        if (!receiving && document.status !== 'approved')
          fail('INVALID_TRANSITION', 'Phiếu phải được duyệt trước khi ghi sổ.', 409)
        warehouse(actor, document.warehouse_id)
        if (document.target_warehouse_id) warehouse(actor, document.target_warehouse_id)
        const lines = all(
          'SELECT * FROM stock_document_lines WHERE tenant_id=? AND document_id=? ORDER BY id',
          tenantId,
          document.id,
        )
        for (const line of lines) {
          const product = sku(actor, line.sku_id)
          const purchaseOrderId = applyPurchaseReceipt(actor, document, line)
          consumeReservations(actor, document, line)
          const returningValue = document.return_to_stock
            ? returnValuation(actor, product, line, document)
            : null
          serialMovement(actor, product, line, document, receiving)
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
                ? multiply(quantity, line.unit_cost)
                : undefined)
          const value = movement(actor, {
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
          })
          recordSerialIssue(actor, product, line, document, value)
          if (!receiving)
            run(
              'UPDATE stock_document_lines SET inventory_value=? WHERE tenant_id=? AND id=?',
              value,
              tenantId,
              line.id,
            )
          if (purchaseOrderId) {
            const outstanding = get(
              'SELECT COALESCE(SUM(quantity-received_quantity),0) AS quantity FROM purchase_order_lines WHERE tenant_id=? AND purchase_order_id=?',
              tenantId,
              purchaseOrderId,
            ).quantity
            run(
              'UPDATE purchase_orders SET status=?,completed_at=? WHERE tenant_id=? AND id=?',
              outstanding ? 'partial' : 'received',
              outstanding ? null : now(),
              tenantId,
              purchaseOrderId,
            )
          }
        }
        if (receiving)
          run(
            "UPDATE stock_documents SET status='received',received_at=? WHERE tenant_id=? AND id=?",
            now(),
            tenantId,
            document.id,
          )
        else
          run(
            'UPDATE stock_documents SET status=?,posted_by=?,posted_at=? WHERE tenant_id=? AND id=?',
            document.type === 'transfer' ? 'in_transit' : 'posted',
            actor.userId,
            now(),
            tenantId,
            document.id,
          )
      }
      return { id: document.id }
    }
    return null
  }
}
