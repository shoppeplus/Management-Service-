import { addWarrantyMonths } from './warranty-dates.mjs'

export function createSerialMovement(helpers) {
  const { fail, now, id, get, run } = helpers

  return async (actor, product, line, document, receivingTransfer = false, postedAt = now()) => {
    const serialNumbers = JSON.parse(line.serial_numbers_json)
    if (!product.serial_tracked) return
    if (serialNumbers.length !== Math.abs(line.quantity))
      fail('SERIAL_REQUIRED', 'Mỗi thiết bị cần một serial; số serial phải bằng số lượng.')
    const incoming =
      receivingTransfer ||
      document.type === 'receipt' ||
      (document.type === 'adjustment' && line.quantity > 0)
    for (const serialNumber of serialNumbers) {
      const existing = await get(
        'SELECT * FROM serials WHERE tenant_id = ? AND serial_number = ?',
        actor.tenantId,
        serialNumber,
      )
      if (incoming && !receivingTransfer) {
        if (document.return_to_stock) {
          if (!existing || existing.sku_id !== product.id || existing.status !== 'issued')
            fail(
              'INVALID_SERIAL_RETURN',
              `Serial ${serialNumber} không phải thiết bị đã xuất của SKU này.`,
              409,
            )
          if (
            await get(
              "SELECT 1 FROM warranties WHERE tenant_id=? AND serial_id=? AND status != 'returned'",
              actor.tenantId,
              existing.id,
            )
          )
            fail(
              'WARRANTY_OPEN',
              'Thiết bị đang có bảo hành chưa hoàn tất, chưa thể nhập lại hàng bán.',
              409,
            )
          await run(
            "UPDATE serials SET warehouse_id=?,location_id=?,status='in_stock',quality_status='available',updated_at=? WHERE tenant_id=? AND id=?",
            document.warehouse_id,
            line.location_id,
            postedAt,
            actor.tenantId,
            existing.id,
          )
        } else {
          if (existing) fail('DUPLICATE_SERIAL', `Serial ${serialNumber} đã tồn tại.`, 409)
          await run(
            'INSERT INTO serials(id,tenant_id,sku_id,serial_number,warehouse_id,location_id,status,received_at,updated_at,warranty_ends_at,supplier_warranty_ends_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
            id(),
            actor.tenantId,
            product.id,
            serialNumber,
            document.warehouse_id,
            line.location_id,
            'in_stock',
            postedAt,
            postedAt,
            addWarrantyMonths(postedAt, product.warranty_months),
            line.supplier_warranty_ends_at,
          )
        }
      } else {
        const expected = receivingTransfer ? 'in_transit' : 'in_stock'
        if (
          !existing ||
          existing.sku_id !== product.id ||
          existing.status !== expected ||
          existing.quality_status !== 'available' ||
          (!receivingTransfer &&
            (existing.warehouse_id !== document.warehouse_id ||
              existing.location_id !== line.location_id))
        )
          fail(
            'SERIAL_UNAVAILABLE',
            `Serial ${serialNumber} không có ở vị trí hoặc trạng thái yêu cầu.`,
            409,
          )
        if (receivingTransfer)
          await run(
            'UPDATE serials SET warehouse_id = ?,location_id = ?,status = ?,updated_at = ? WHERE tenant_id = ? AND id = ?',
            document.target_warehouse_id,
            line.target_location_id,
            'in_stock',
            postedAt,
            actor.tenantId,
            existing.id,
          )
        else
          await run(
            'UPDATE serials SET status = ?,updated_at = ? WHERE tenant_id = ? AND id = ?',
            document.type === 'transfer' ? 'in_transit' : 'issued',
            postedAt,
            actor.tenantId,
            existing.id,
          )
      }
    }
  }
}
