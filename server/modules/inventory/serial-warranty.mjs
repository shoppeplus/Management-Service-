export function createSerialWarranty(helpers) {
  const { get, all, run } = helpers
  return async function recordSerialIssue(actor, product, line, document, value, issuedAt) {
    if (!product.serial_tracked || document.type !== 'issue') return
    const serialNumbers = JSON.parse(line.serial_numbers_json)
    const unitValue = Math.floor(value / line.quantity)
    const remainder = value % line.quantity
    const salesLines = await all(
      `SELECT sales_line.id,sales_line.customer_warranty_months,allocation.quantity
       FROM reservation_allocations allocation
       JOIN sales_order_line_reservations order_reservation
         ON order_reservation.tenant_id=allocation.tenant_id
         AND order_reservation.reservation_id=allocation.reservation_id
       JOIN sales_order_lines sales_line
         ON sales_line.tenant_id=order_reservation.tenant_id
         AND sales_line.id=order_reservation.sales_order_line_id
       WHERE allocation.tenant_id=? AND allocation.document_line_id=?
       ORDER BY allocation.rowid`,
      actor.tenantId,
      line.id,
    )
    let salesLineIndex = 0
    let salesLineRemaining = salesLines[0]?.quantity ?? 0
    for (const [index, serialNumber] of serialNumbers.entries()) {
      const serial = await get(
        'SELECT id FROM serials WHERE tenant_id=? AND serial_number=?',
        actor.tenantId,
        serialNumber,
      )
      const salesLine = salesLines[salesLineIndex] ?? null
      await run(
        `INSERT INTO serial_issues(
          tenant_id,serial_id,document_id,line_id,unit_value,created_at,warranty_months,
          warranty_ends_at,sales_order_line_id
        ) VALUES (?,?,?,?,?,?,?,NULL,?)`,
        actor.tenantId,
        serial.id,
        document.id,
        line.id,
        unitValue + (index < remainder ? 1 : 0),
        issuedAt,
        salesLine ? salesLine.customer_warranty_months : product.warranty_months,
        salesLine?.id ?? null,
      )
      if (salesLine) {
        salesLineRemaining -= 1
        if (!salesLineRemaining) {
          salesLineIndex += 1
          salesLineRemaining = salesLines[salesLineIndex]?.quantity ?? 0
        }
      }
    }
  }
}
