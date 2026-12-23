import { createInventoryQualityReclassification } from './quality-reclassification.mjs'

export function createInventoryCountsWarrantyQuality(helpers, stockLots) {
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
  const reclassifyQuality = createInventoryQualityReclassification(helpers)
  return {
    async execute(actor, action, input) {
      const tenantId = actor.tenantId
      if (action === 'count.create') {
        keys(input, ['warehouseId', 'name'])
        await warehouse(actor, input.warehouseId)
        const entityId = id()
        await run(
          'INSERT INTO stock_counts(id,tenant_id,warehouse_id,name,ledger_sequence,created_by,created_at) VALUES (?,?,?,?,?,?,?)',
          entityId,
          tenantId,
          input.warehouseId,
          text(input.name, 'Tên kiểm kê', 1, 200),
          await ledgerSequence(actor, input.warehouseId),
          actor.userId,
          now(),
        )
        for (const row of await all(
          'SELECT * FROM balances WHERE tenant_id=? AND warehouse_id=?',
          tenantId,
          input.warehouseId,
        ))
          await run(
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
        const count = await requireRecord('stock_counts', tenantId, input.id, 'Phiếu kiểm kê')
        if (count.status !== 'draft')
          fail('INVALID_TRANSITION', 'Kiểm kê đã duyệt không được sửa.', 409)
        if (!Array.isArray(input.lines) || input.lines.length > 1000 || !input.lines.length)
          fail('INVALID_INPUT', 'Cần từ 1 đến 1.000 dòng kiểm kê.')
        const seen = new Set()
        for (const line of input.lines) {
          keys(line, ['skuId', 'locationId', 'countedQuantity', 'unitCost'])
          await sku(actor, line.skuId)
          const position = await location(actor, count.warehouse_id, line.locationId)
          const quantity = integer(line.countedQuantity, 'Số kiểm thực tế')
          const unitCost = own(line, 'unitCost')
            ? integer(line.unitCost, 'Giá vốn chênh lệch kiểm kê')
            : null
          const key = `${line.skuId}:${position.id}`
          if (seen.has(key)) fail('DUPLICATE_LINE', 'Dòng kiểm kê bị trùng.')
          seen.add(key)
          const existing = await get(
            'SELECT * FROM stock_count_lines WHERE tenant_id=? AND count_id=? AND sku_id=? AND location_id=?',
            tenantId,
            count.id,
            line.skuId,
            position.id,
          )
          if (existing)
            await run(
              'UPDATE stock_count_lines SET counted_quantity=?,unit_cost=? WHERE tenant_id=? AND id=?',
              quantity,
              unitCost,
              tenantId,
              existing.id,
            )
          else
            await run(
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
        const count = await requireRecord('stock_counts', tenantId, input.id, 'Phiếu kiểm kê')
        await warehouse(actor, count.warehouse_id)
        if (count.status !== 'draft') fail('INVALID_TRANSITION', 'Kiểm kê đã được duyệt.', 409)
        if ((await ledgerSequence(actor, count.warehouse_id)) !== count.ledger_sequence)
          fail(
            'COUNT_STALE',
            'Kho đã có giao dịch sau khi mở kiểm kê. Hãy tạo phiên kiểm kê mới.',
            409,
          )
        const lines = await all(
          'SELECT * FROM stock_count_lines WHERE tenant_id=? AND count_id=?',
          tenantId,
          count.id,
        )
        if (!lines.length || lines.some((line) => line.counted_quantity === null))
          fail('COUNT_INCOMPLETE', 'Cần ghi số thực tế cho tất cả dòng trước khi duyệt.')
        const postedAt = now()
        for (const line of lines) {
          const difference = line.counted_quantity - line.expected_quantity
          if (!difference) continue
          const product = await sku(actor, line.sku_id)
          if (product.serial_tracked)
            fail(
              'SERIAL_COUNT_REQUIRED',
              'Chênh lệch hàng có serial cần phiếu nhập/xuất nêu rõ serial; không điều chỉnh tự suy đoán.',
            )
          const current = await balance(actor, count.warehouse_id, line.location_id, line.sku_id)
          if (difference > 0 && !current.on_hand && line.unit_cost === null)
            fail(
              'COUNT_COST_REQUIRED',
              'Chênh lệch nhập thêm chưa có giá vốn; cần nhập unitCost rõ ràng cho dòng kiểm kê.',
            )
          const unitCost =
            line.unit_cost ??
            (current.on_hand ? Math.round(current.inventory_value / current.on_hand) : 0)
          const movementResult = await movement(actor, {
            warehouseId: count.warehouse_id,
            locationId: line.location_id,
            skuId: line.sku_id,
            countId: count.id,
            kind: 'count_adjustment',
            quantity: difference,
            incomingValue: difference > 0 ? multiply(difference, unitCost) : undefined,
            createdAt: postedAt,
          })
          await stockLots(actor, {
            ledgerId: movementResult.ledgerId,
            product,
            line: null,
            count,
            quantity: difference,
            postedAt,
            locationId: line.location_id,
          })
        }
        await run(
          "UPDATE stock_counts SET status='approved',approved_by=?,approved_at=? WHERE tenant_id=? AND id=?",
          actor.userId,
          postedAt,
          tenantId,
          count.id,
        )
        return { id: count.id }
      }
      if (action === 'quality.reclassify') return reclassifyQuality(actor, input)
      if (action === 'warranty.create') {
        keys(input, ['serialId', 'salesOrderLineId', 'quantity', 'customerName', 'issue'])
        const serial = input.serialId
          ? await requireRecord('serials', tenantId, input.serialId, 'Serial')
          : null
        if (serial?.status === 'in_transit')
          fail('SERIAL_UNAVAILABLE', 'Thiết bị đang chuyển kho; chưa thể tiếp nhận bảo hành.', 409)
        if (serial?.status === 'in_stock' && serial.quality_status !== 'warranty')
          fail(
            'WARRANTY_QUARANTINE_REQUIRED',
            'Thiết bị còn trong tồn bán: cần chuyển sang khu bảo hành trước khi lập phiếu.',
            409,
          )
        if (
          serial &&
          (await get(
            "SELECT 1 FROM warranties WHERE tenant_id=? AND serial_id=? AND status != 'returned'",
            tenantId,
            serial.id,
          ))
        )
          fail('WARRANTY_OPEN', 'Serial đang có phiếu bảo hành chưa trả khách.', 409)
        const issue = serial
          ? await get(
              `SELECT p.*,d.created_at AS issue_at FROM serial_issues p
               JOIN stock_documents d ON d.tenant_id=p.tenant_id AND d.id=p.document_id
               WHERE p.tenant_id=? AND p.serial_id=? AND d.status='posted'
               ORDER BY p.sequence DESC LIMIT 1`,
              tenantId,
              serial.id,
            )
          : null
        if (serial && (!issue || (serial.status === 'issued' && issue.returned_by_document_id)))
          fail(
            'WARRANTY_PROVENANCE_REQUIRED',
            'Chưa tìm thấy phiếu xuất serial đã ghi sổ để xác nhận thời gian bảo hành.',
            409,
          )
        let salesOrderLineId = input.salesOrderLineId ?? issue?.sales_order_line_id ?? null
        if (
          serial &&
          input.salesOrderLineId !== undefined &&
          input.salesOrderLineId !== issue?.sales_order_line_id
        )
          fail('WARRANTY_PROVENANCE_MISMATCH', 'Dòng đơn không khớp serial đã xuất.', 409)
        const salesLine = salesOrderLineId
          ? await requireRecord('sales_order_lines', tenantId, salesOrderLineId, 'Dòng đơn bán')
          : null
        if (salesLine) {
          const order = await requireRecord(
            'sales_orders',
            tenantId,
            salesLine.sales_order_id,
            'Đơn bán',
          )
          const product = await requireRecord('inventory_skus', tenantId, salesLine.sku_id, 'SKU')
          if (order.status !== 'fulfilled')
            fail(
              'WARRANTY_ORDER_NOT_FULFILLED',
              'Chỉ tiếp nhận bảo hành cho đơn đã xuất hàng.',
              409,
            )
          if (!serial && product.serial_tracked)
            fail('SERIAL_REQUIRED', 'SKU này cần tiếp nhận bảo hành theo serial.')
          if (serial && !product.serial_tracked)
            fail('SERIAL_NOT_TRACKED', 'Dòng đơn này không theo dõi bảo hành bằng serial.')
          if (serial && product.id !== serial.sku_id)
            fail('WARRANTY_PROVENANCE_MISMATCH', 'Serial không thuộc SKU trên dòng đơn bán.', 409)
        } else if (!serial)
          fail(
            'WARRANTY_PROVENANCE_REQUIRED',
            'Chọn serial hoặc dòng đơn bán để tra cứu cam kết bảo hành.',
            409,
          )
        const quantity = integer(input.quantity ?? 1, 'Số lượng bảo hành', 1, 1000000)
        if (serial && quantity !== 1)
          fail('INVALID_SERIAL_QUANTITY', 'Hồ sơ bảo hành serial chỉ được ghi nhận 1 thiết bị.')
        const entityId = id()
        const stamp = now()
        const warrantyEndsAt = salesLine?.customer_warranty_ends_at ?? null
        const warrantyValidAtIntake =
          salesLine?.customer_warranty_status === 'active' &&
          salesLine.customer_warranty_started_at <= stamp &&
          warrantyEndsAt !== null
            ? warrantyEndsAt >= stamp
              ? 1
              : 0
            : null
        const reconciliationStatus =
          warrantyValidAtIntake === null ? 'pending_reconciliation' : 'verified'
        const history = [
          {
            status: 'received',
            note: text(input.issue, 'Mô tả lỗi', 5, 2000),
            actorId: actor.userId,
            createdAt: stamp,
          },
        ]
        await run(
          `INSERT INTO warranties(
            id,tenant_id,serial_id,sales_order_line_id,quantity,customer_name,issue,history_json,
            created_at,updated_at,received_from_customer_at,warranty_valid_at_intake,
            warranty_ends_at,source_issue_document_id,reconciliation_status
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          entityId,
          tenantId,
          serial?.id ?? null,
          salesLine?.id ?? null,
          quantity,
          text(input.customerName, 'Tên khách hàng', 1, 200),
          history[0].note,
          JSON.stringify(history),
          stamp,
          stamp,
          stamp,
          warrantyValidAtIntake,
          warrantyEndsAt,
          issue?.document_id ?? null,
          reconciliationStatus,
        )
        return { id: entityId }
      }
      if (action === 'warranty.transition') {
        keys(input, ['id', 'status', 'note'])
        const row = await requireRecord('warranties', tenantId, input.id, 'Phiếu bảo hành')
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
        await run(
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
