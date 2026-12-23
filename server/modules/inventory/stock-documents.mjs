import { isAdminRole } from '../../access-control.mjs'
import { createInventoryStockDocumentPosting } from './stock-document-posting.mjs'

export function createInventoryStockDocuments(helpers, dependencies) {
  const postDocument = createInventoryStockDocumentPosting(helpers, dependencies)
  const {
    fail,
    add,
    multiply,
    integer,
    dateTime,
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
    run,
  } = helpers
  return async function executeInventoryStockDocuments(actor, action, input) {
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
      await warehouse(actor, input.warehouseId)
      if (input.type === 'transfer') {
        if (!(await configuration(tenantId)).multiWarehouseEnabled)
          fail('MULTI_WAREHOUSE_DISABLED', 'Chuyển kho chưa được bật trong cấu hình.', 409)
        await warehouse(actor, input.targetWarehouseId)
        if (input.targetWarehouseId === input.warehouseId)
          fail('INVALID_INPUT', 'Kho đích phải khác kho nguồn.')
      } else if (input.targetWarehouseId) fail('INVALID_INPUT', 'Chỉ phiếu chuyển kho có kho đích.')
      if (input.supplierId) {
        const supplier = await requireRecord(
          'suppliers',
          tenantId,
          input.supplierId,
          'Nhà cung cấp',
        )
        if (!supplier.active) fail('SUPPLIER_INACTIVE', 'Nhà cung cấp đã ngừng hoạt động.')
      }
      const returning = own(input, 'returnToStock') ? bool(input.returnToStock, 'Nhập hàng trả') : 0
      if (
        Array.isArray(input.lines) &&
        input.lines.some((line) => own(line, 'supplierWarrantyEndsAt')) &&
        (input.type !== 'receipt' || returning)
      )
        fail('INVALID_INPUT', 'Hạn bảo hành nhà cung cấp chỉ nhập trên phiếu nhận mua hàng.')
      if (returning && input.type !== 'receipt')
        fail('INVALID_INPUT', 'Nhập hàng trả chỉ dùng phiếu nhập.')
      if (
        input.type === 'receipt' &&
        !returning &&
        !actor.openingStockImport &&
        !isAdminRole(actor.role)
      )
        fail(
          'PURCHASE_ORDER_REQUIRED',
          'Phiếu nhập mua phải được tạo từ đơn mua đã được kế toán duyệt.',
          403,
        )
      if (returning) {
        const source = await requireRecord(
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
      await run(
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
        await run(
          'UPDATE stock_documents SET return_to_stock=1 WHERE tenant_id=? AND id=?',
          tenantId,
          entityId,
        )
      if (returning)
        await run(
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
          'supplierWarrantyEndsAt',
        ])
        const product = await sku(actor, line.skuId)
        const source = await location(actor, input.warehouseId, line.locationId)
        const target =
          input.type === 'transfer'
            ? await location(actor, input.targetWarehouseId, line.targetLocationId)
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
          allocations = []
          for (const reservationId of selected) {
            const held = await requireRecord('reservations', tenantId, reservationId, 'Giữ hàng')
            allocations.push({ reservationId, quantity: held.quantity_remaining })
          }
        }
        if (!Array.isArray(allocations) || allocations.length > 100)
          fail('INVALID_INPUT', 'Danh sách phân bổ giữ hàng không hợp lệ.')
        const allocationIds = new Set()
        let allocationQuantity = 0
        for (const allocation of allocations) {
          keys(allocation, ['reservationId', 'quantity'])
          const held = await requireRecord(
            'reservations',
            tenantId,
            allocation.reservationId,
            'Giữ hàng',
          )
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
        await run(
          'INSERT INTO stock_document_lines(id,tenant_id,document_id,sku_id,location_id,target_location_id,quantity,unit_cost,serial_numbers_json,supplier_warranty_ends_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
          lineId,
          tenantId,
          entityId,
          product.id,
          source.id,
          target?.id ?? null,
          quantity,
          unitCost,
          JSON.stringify(cleaned),
          dateTime(line.supplierWarrantyEndsAt, 'Hạn bảo hành nhà cung cấp'),
        )
        for (const allocation of allocations)
          await run(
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
    )
      return postDocument(actor, action, input)
    return null
  }
}
