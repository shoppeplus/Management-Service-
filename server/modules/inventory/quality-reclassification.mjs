export function createInventoryQualityReclassification(helpers) {
  const { fail, now, id, text, integer, keys, warehouse, sku, location, balance, get, run } =
    helpers

  return async function reclassifyQuality(actor, input) {
    const tenantId = actor.tenantId
    keys(input, [
      'warehouseId',
      'locationId',
      'skuId',
      'quantity',
      'from',
      'to',
      'reason',
      'serialNumbers',
    ])
    await warehouse(actor, input.warehouseId)
    const product = await sku(actor, input.skuId)
    const position = await location(actor, input.warehouseId, input.locationId)
    const quantity = integer(input.quantity, 'Số lượng phân loại', 1)
    text(input.reason, 'Lý do phân loại', 5, 2000)
    const buckets = ['available', 'damaged', 'warranty']
    if (!buckets.includes(input.from) || !buckets.includes(input.to) || input.from === input.to)
      fail('INVALID_INPUT', 'Cần chọn hai nhóm tồn khác nhau.')
    const current = await balance(actor, input.warehouseId, position.id, input.skuId)
    const available = current.on_hand - current.reserved - current.damaged - current.warranty
    if ((input.from === 'available' ? available : current[input.from]) < quantity)
      fail('INSUFFICIENT_STOCK', 'Số lượng nhóm tồn nguồn không đủ.', 409)
    const serialNumbers = input.serialNumbers ?? []
    if (
      !Array.isArray(serialNumbers) ||
      new Set(serialNumbers).size !== serialNumbers.length ||
      (product.serial_tracked ? serialNumbers.length !== quantity : serialNumbers.length !== 0)
    )
      fail('SERIAL_REQUIRED', 'Danh sách serial phải khớp số thiết bị theo cấu hình SKU.')
    for (const serialNumber of serialNumbers) {
      const serial = await get(
        'SELECT * FROM serials WHERE tenant_id=? AND sku_id=? AND serial_number=? AND warehouse_id=? AND location_id=?',
        tenantId,
        product.id,
        text(serialNumber, 'Serial', 1, 120),
        input.warehouseId,
        position.id,
      )
      if (!serial || serial.status !== 'in_stock' || serial.quality_status !== input.from)
        fail('SERIAL_UNAVAILABLE', `Serial ${serialNumber} không thuộc nhóm tồn nguồn.`, 409)
      if (
        input.from === 'warranty' &&
        (await get(
          "SELECT 1 FROM warranties WHERE tenant_id=? AND serial_id=? AND status != 'returned'",
          tenantId,
          serial.id,
        ))
      )
        fail(
          'WARRANTY_OPEN',
          'Phiếu bảo hành phải hoàn tất trước khi đưa thiết bị ra khỏi nhóm bảo hành.',
          409,
        )
      await run(
        'UPDATE serials SET quality_status=?,updated_at=? WHERE tenant_id=? AND id=?',
        input.to,
        now(),
        tenantId,
        serial.id,
      )
    }
    const damaged =
      current.damaged +
      (input.to === 'damaged' ? quantity : 0) -
      (input.from === 'damaged' ? quantity : 0)
    const warranty =
      current.warranty +
      (input.to === 'warranty' ? quantity : 0) -
      (input.from === 'warranty' ? quantity : 0)
    await run(
      'UPDATE balances SET damaged=?,warranty=?,updated_at=? WHERE tenant_id=? AND warehouse_id=? AND location_id=? AND sku_id=?',
      damaged,
      warranty,
      now(),
      tenantId,
      input.warehouseId,
      position.id,
      product.id,
    )
    const entityId = id()
    await run(
      'INSERT INTO ledger(id,tenant_id,warehouse_id,location_id,sku_id,kind,quantity,value_change,on_hand_after,value_after,actor_id,created_at,quality_from,quality_to,quality_quantity) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      entityId,
      tenantId,
      input.warehouseId,
      position.id,
      product.id,
      'quality_reclassify',
      0,
      0,
      current.on_hand,
      current.inventory_value,
      actor.userId,
      now(),
      input.from,
      input.to,
      quantity,
    )
    return { id: entityId }
  }
}
