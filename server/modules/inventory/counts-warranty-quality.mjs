export function createInventoryCountsWarrantyQuality(helpers) {
  const {
    fail,
    multiply,
    own,
    now,
    id,
    text,
    integer,
    keys,
    requireRecord,
    warehouse,
    sku,
    location,
    balance,
    ledgerSequence,
    get,
    all,
    run,
    movement,
  } = helpers
  const recordSerialIssue = (actor, product, line, document, value) => {
    if (!product.serial_tracked || document.type !== 'issue') return
    const serialNumbers = JSON.parse(line.serial_numbers_json)
    const unitValue = Math.floor(value / line.quantity)
    const remainder = value % line.quantity
    const issuedAt = now()
    const warrantyEndsAt = warrantyEnd(issuedAt, product.warranty_months)
    for (const [index, serialNumber] of serialNumbers.entries()) {
      const serial = get(
        'SELECT id FROM serials WHERE tenant_id=? AND serial_number=?',
        actor.tenantId,
        serialNumber,
      )
      run(
        'INSERT INTO serial_issues(tenant_id,serial_id,document_id,line_id,unit_value,created_at,warranty_months,warranty_ends_at) VALUES (?,?,?,?,?,?,?,?)',
        actor.tenantId,
        serial.id,
        document.id,
        line.id,
        unitValue + (index < remainder ? 1 : 0),
        issuedAt,
        product.warranty_months,
        warrantyEndsAt,
      )
    }
  }
  const warrantyEnd = (issuedAt, months) => {
    if (months === null || months === undefined || months === 0) return null
    const issued = new Date(issuedAt)
    const target = new Date(issuedAt)
    const day = target.getUTCDate()
    target.setUTCDate(1)
    target.setUTCMonth(target.getUTCMonth() + months)
    const lastDay = new Date(
      Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
    ).getUTCDate()
    target.setUTCDate(Math.min(day, lastDay))
    if (target < issued) fail('INVALID_INPUT', 'Hạn bảo hành không hợp lệ.')
    return target.toISOString()
  }
  return {
    recordSerialIssue,
    execute(actor, action, input) {
      const tenantId = actor.tenantId
      if (action === 'count.create') {
        keys(input, ['warehouseId', 'name'])
        warehouse(actor, input.warehouseId)
        const entityId = id()
        run(
          'INSERT INTO stock_counts(id,tenant_id,warehouse_id,name,ledger_sequence,created_by,created_at) VALUES (?,?,?,?,?,?,?)',
          entityId,
          tenantId,
          input.warehouseId,
          text(input.name, 'Tên kiểm kê', 1, 200),
          ledgerSequence(actor, input.warehouseId),
          actor.userId,
          now(),
        )
        for (const row of all(
          'SELECT * FROM balances WHERE tenant_id=? AND warehouse_id=?',
          tenantId,
          input.warehouseId,
        ))
          run(
            'INSERT INTO stock_count_lines(id,tenant_id,count_id,sku_id,location_id,expected_quantity) VALUES (?,?,?,?,?,?)',
            id(),
            tenantId,
            entityId,
            row.sku_id,
            row.location_id,
            row.on_hand,
          )
        return { id: entityId }
      }
      if (action === 'count.record') {
        keys(input, ['id', 'lines'])
        const count = requireRecord('stock_counts', tenantId, input.id, 'Phiếu kiểm kê')
        if (count.status !== 'draft')
          fail('INVALID_TRANSITION', 'Kiểm kê đã duyệt không được sửa.', 409)
        if (!Array.isArray(input.lines) || input.lines.length > 1000 || !input.lines.length)
          fail('INVALID_INPUT', 'Cần từ 1 đến 1.000 dòng kiểm kê.')
        const seen = new Set()
        for (const line of input.lines) {
          keys(line, ['skuId', 'locationId', 'countedQuantity', 'unitCost'])
          sku(actor, line.skuId)
          const position = location(actor, count.warehouse_id, line.locationId)
          const quantity = integer(line.countedQuantity, 'Số kiểm thực tế')
          const unitCost = own(line, 'unitCost')
            ? integer(line.unitCost, 'Giá vốn chênh lệch kiểm kê')
            : null
          const key = `${line.skuId}:${position.id}`
          if (seen.has(key)) fail('DUPLICATE_LINE', 'Dòng kiểm kê bị trùng.')
          seen.add(key)
          const existing = get(
            'SELECT * FROM stock_count_lines WHERE tenant_id=? AND count_id=? AND sku_id=? AND location_id=?',
            tenantId,
            count.id,
            line.skuId,
            position.id,
          )
          if (existing)
            run(
              'UPDATE stock_count_lines SET counted_quantity=?,unit_cost=? WHERE tenant_id=? AND id=?',
              quantity,
              unitCost,
              tenantId,
              existing.id,
            )
          else
            run(
              'INSERT INTO stock_count_lines(id,tenant_id,count_id,sku_id,location_id,expected_quantity,counted_quantity,unit_cost) VALUES (?,?,?,?,?,?,?,?)',
              id(),
              tenantId,
              count.id,
              line.skuId,
              position.id,
              0,
              quantity,
              unitCost,
            )
        }
        return { id: count.id }
      }
      if (action === 'count.approve') {
        keys(input, ['id'])
        const count = requireRecord('stock_counts', tenantId, input.id, 'Phiếu kiểm kê')
        warehouse(actor, count.warehouse_id)
        if (count.status !== 'draft') fail('INVALID_TRANSITION', 'Kiểm kê đã được duyệt.', 409)
        if (ledgerSequence(actor, count.warehouse_id) !== count.ledger_sequence)
          fail(
            'COUNT_STALE',
            'Kho đã có giao dịch sau khi mở kiểm kê. Hãy tạo phiên kiểm kê mới.',
            409,
          )
        const lines = all(
          'SELECT * FROM stock_count_lines WHERE tenant_id=? AND count_id=?',
          tenantId,
          count.id,
        )
        if (!lines.length || lines.some((line) => line.counted_quantity === null))
          fail('COUNT_INCOMPLETE', 'Cần ghi số thực tế cho tất cả dòng trước khi duyệt.')
        for (const line of lines) {
          const difference = line.counted_quantity - line.expected_quantity
          if (!difference) continue
          const product = sku(actor, line.sku_id)
          if (product.serial_tracked)
            fail(
              'SERIAL_COUNT_REQUIRED',
              'Chênh lệch hàng có serial cần phiếu nhập/xuất nêu rõ serial; không điều chỉnh tự suy đoán.',
            )
          const current = balance(actor, count.warehouse_id, line.location_id, line.sku_id)
          if (difference > 0 && !current.on_hand && line.unit_cost === null)
            fail(
              'COUNT_COST_REQUIRED',
              'Chênh lệch nhập thêm chưa có giá vốn; cần nhập unitCost rõ ràng cho dòng kiểm kê.',
            )
          const unitCost =
            line.unit_cost ??
            (current.on_hand ? Math.round(current.inventory_value / current.on_hand) : 0)
          movement(actor, {
            warehouseId: count.warehouse_id,
            locationId: line.location_id,
            skuId: line.sku_id,
            countId: count.id,
            kind: 'count_adjustment',
            quantity: difference,
            incomingValue: difference > 0 ? multiply(difference, unitCost) : undefined,
          })
        }
        run(
          "UPDATE stock_counts SET status='approved',approved_by=?,approved_at=? WHERE tenant_id=? AND id=?",
          actor.userId,
          now(),
          tenantId,
          count.id,
        )
        return { id: count.id }
      }
      if (action === 'quality.reclassify') {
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
        warehouse(actor, input.warehouseId)
        const product = sku(actor, input.skuId)
        const position = location(actor, input.warehouseId, input.locationId)
        const quantity = integer(input.quantity, 'Số lượng phân loại', 1)
        text(input.reason, 'Lý do phân loại', 5, 2000)
        const buckets = ['available', 'damaged', 'warranty']
        if (!buckets.includes(input.from) || !buckets.includes(input.to) || input.from === input.to)
          fail('INVALID_INPUT', 'Cần chọn hai nhóm tồn khác nhau.')
        const current = balance(actor, input.warehouseId, position.id, input.skuId)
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
          const serial = get(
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
            get(
              "SELECT 1 FROM warranties WHERE tenant_id=? AND serial_id=? AND status != 'returned'",
              tenantId,
              serial.id,
            )
          )
            fail(
              'WARRANTY_OPEN',
              'Phiếu bảo hành phải hoàn tất trước khi đưa thiết bị ra khỏi nhóm bảo hành.',
              409,
            )
          run(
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
        run(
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
        run(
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
      if (action === 'warranty.create') {
        keys(input, ['serialId', 'customerName', 'issue'])
        const serial = requireRecord('serials', tenantId, input.serialId, 'Serial')
        if (serial.status === 'in_transit')
          fail('SERIAL_UNAVAILABLE', 'Thiết bị đang chuyển kho; chưa thể tiếp nhận bảo hành.', 409)
        if (serial.status === 'in_stock' && serial.quality_status !== 'warranty')
          fail(
            'WARRANTY_QUARANTINE_REQUIRED',
            'Thiết bị còn trong tồn bán: cần chuyển sang khu bảo hành trước khi lập phiếu.',
            409,
          )
        if (
          get(
            "SELECT 1 FROM warranties WHERE tenant_id=? AND serial_id=? AND status != 'returned'",
            tenantId,
            serial.id,
          )
        )
          fail('WARRANTY_OPEN', 'Serial đang có phiếu bảo hành chưa trả khách.', 409)
        const issue = get(
          `SELECT p.*,d.created_at AS issue_at FROM serial_issues p
        JOIN stock_documents d ON d.tenant_id=p.tenant_id AND d.id=p.document_id
        WHERE p.tenant_id=? AND p.serial_id=? AND d.status='posted'
        ORDER BY p.sequence DESC LIMIT 1`,
          tenantId,
          serial.id,
        )
        if (!issue || (serial.status === 'issued' && issue.returned_by_document_id !== null))
          fail(
            'WARRANTY_PROVENANCE_REQUIRED',
            'Chưa tìm thấy phiếu xuất serial đã ghi sổ để xác nhận thời gian bảo hành.',
            409,
          )
        const entityId = id()
        const stamp = now()
        const warrantyValidAtIntake =
          issue.warranty_ends_at !== null && issue.warranty_ends_at >= stamp ? 1 : 0
        const history = [
          {
            status: 'received',
            note: text(input.issue, 'Mô tả lỗi', 5, 2000),
            actorId: actor.userId,
            createdAt: stamp,
          },
        ]
        run(
          'INSERT INTO warranties(id,tenant_id,serial_id,customer_name,issue,history_json,created_at,updated_at,received_from_customer_at,warranty_valid_at_intake,warranty_ends_at,source_issue_document_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
          entityId,
          tenantId,
          serial.id,
          text(input.customerName, 'Tên khách hàng', 1, 200),
          history[0].note,
          JSON.stringify(history),
          stamp,
          stamp,
          stamp,
          warrantyValidAtIntake,
          issue.warranty_ends_at,
          issue.document_id,
        )
        return { id: entityId }
      }
      if (action === 'warranty.transition') {
        keys(input, ['id', 'status', 'note'])
        const row = requireRecord('warranties', tenantId, input.id, 'Phiếu bảo hành')
        const transitions = {
          received: ['repairing', 'rejected', 'returned'],
          repairing: ['completed', 'rejected'],
          completed: ['returned'],
          rejected: ['returned'],
          returned: [],
        }
        if (!transitions[row.status].includes(input.status))
          fail('INVALID_TRANSITION', 'Chuyển trạng thái bảo hành không hợp lệ.', 409)
        const note = text(input.note ?? '', 'Nội dung xử lý', 1, 2000)
        const history = JSON.parse(row.history_json)
        history.push({ status: input.status, note, actorId: actor.userId, createdAt: now() })
        run(
          "UPDATE warranties SET status=?,history_json=?,updated_at=?,resolution=CASE WHEN ? IN ('completed','rejected') THEN ? ELSE resolution END WHERE tenant_id=? AND id=?",
          input.status,
          JSON.stringify(history),
          now(),
          input.status,
          note,
          tenantId,
          row.id,
        )
        return { id: row.id }
      }
      return null
    },
  }
}
