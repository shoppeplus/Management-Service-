import { isAdminRole } from '../../access-control.mjs'

export function createPurchaseReceiptHelpers(helpers) {
  const { fail, add, requireRecord, get, run } = helpers

  const purchaseLinePending = async (tenantId, lineId) =>
    (
      await get(
        `SELECT COALESCE(SUM(l.quantity),0) AS quantity
    FROM purchase_receipt_lines p JOIN stock_document_lines l ON l.tenant_id=p.tenant_id AND l.id=p.document_line_id
    JOIN stock_documents d ON d.tenant_id=l.tenant_id AND d.id=l.document_id
    WHERE p.tenant_id=? AND p.purchase_order_line_id=? AND d.status IN ('draft','approved')`,
        tenantId,
        lineId,
      )
    ).quantity

  const applyPurchaseReceipt = async (actor, document, line) => {
    const linked = await get(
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
    const supplier = await requireRecord(
      'suppliers',
      actor.tenantId,
      linked.supplier_id,
      'Nhà cung cấp',
    )
    if (!supplier.active) fail('SUPPLIER_INACTIVE', 'Nhà cung cấp đã ngừng hoạt động.')
    const pending = await purchaseLinePending(actor.tenantId, linked.id)
    if (add(linked.received_quantity, pending) > linked.quantity)
      fail('PURCHASE_OVER_RECEIPT', 'Số lượng nhận vượt số đặt mua còn lại.', 409)
    await run(
      'UPDATE purchase_order_lines SET received_quantity=received_quantity+? WHERE tenant_id=? AND id=?',
      line.quantity,
      actor.tenantId,
      linked.id,
    )
    return linked.order_id
  }

  const authorizePurchaseReceipt = async (actor, document) => {
    if (document.type !== 'receipt' || document.return_to_stock || actor.openingStockImport) return
    const receipt = await get(
      'SELECT purchase_order_id FROM purchase_order_receipts WHERE tenant_id=? AND document_id=?',
      actor.tenantId,
      document.id,
    )
    if (!receipt) {
      if (!isAdminRole(actor.role))
        fail(
          'PURCHASE_ORDER_REQUIRED',
          'Phiếu nhập mua phải được tạo từ đơn mua; quản lý kho chỉ nhận sau khi kế toán duyệt.',
          403,
        )
      return
    }
    const order = await requireRecord(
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
  }
}
