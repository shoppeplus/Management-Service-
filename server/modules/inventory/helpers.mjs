import { randomUUID } from 'node:crypto'
import { DomainError } from '../../database.mjs'
import { permissionsForUser } from '../../access-control.mjs'
import { parseInventoryConfig } from './schema.mjs'

const fail = (code, message, status = 422) => {
  throw new DomainError(status, code, message)
}
const own = (value, key) => Object.hasOwn(value, key)
const now = () => new Date().toISOString()
const id = () => randomUUID()
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = (value, label, min = 0, max = 500) => {
  if (
    typeof value !== 'string' ||
    value.trim().length < min ||
    value.length > max ||
    Array.from(value).some(
      (character) => character.charCodeAt(0) < 32 && ![9, 10, 13].includes(character.charCodeAt(0)),
    )
  )
    fail('INVALID_INPUT', `${label}: không hợp lệ (tối đa ${max} ký tự).`)
  return value.trim()
}
const integer = (value, label, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  if (!Number.isSafeInteger(value) || value < min || value > max)
    fail('INVALID_INPUT', `${label}: phải là số nguyên từ ${min} đến ${max}.`)
  return value
}
const bool = (value, label) => {
  if (typeof value !== 'boolean') fail('INVALID_INPUT', `${label}: phải là true hoặc false.`)
  return value ? 1 : 0
}
const safe = (value) => {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER))
    fail('AMOUNT_OVERFLOW', 'Số lượng hoặc giá trị vượt giới hạn số nguyên an toàn.')
  return Number(value)
}
const add = (a, b) => safe(BigInt(a) + BigInt(b))
const multiply = (a, b) => safe(BigInt(a) * BigInt(b))
const proportionalValue = (value, quantity, onHand) =>
  quantity === onHand
    ? value
    : safe((BigInt(value) * BigInt(quantity) + BigInt(onHand) / 2n) / BigInt(onHand))
const keys = (input, allowed) => {
  if (!object(input) || Object.keys(input).some((key) => !allowed.includes(key)))
    fail('INVALID_INPUT', 'Thông tin yêu cầu có trường không được hỗ trợ.')
}
const jsonObject = (value, label) => {
  if (!object(value)) fail('INVALID_INPUT', `${label}: cần một object JSON.`)
  const serialized = JSON.stringify(value)
  if (serialized.length > 50000 || /"(?:__proto__|prototype|constructor)"\s*:/.test(serialized))
    fail('INVALID_INPUT', `${label}: cấu trúc không được hỗ trợ.`)
  return serialized
}
const camel = (key) => key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
function record(row) {
  if (!row) return null
  return Object.fromEntries(
    Object.entries(row)
      .filter(([key]) => key !== 'tenant_id')
      .map(([key, value]) => {
        if (key.endsWith('_json')) return [camel(key.slice(0, -5)), JSON.parse(value)]
        if (
          [
            'active',
            'serial_tracked',
            'is_default',
            'return_to_stock',
            'warranty_valid_at_intake',
          ].includes(key)
        )
          return [camel(key), value === null ? null : Boolean(value)]
        return [camel(key), value]
      }),
  )
}

export function createInventoryHelpers(db, defaultConfig) {
  const get = (sql, ...values) => db.prepare(sql).get(...values)
  const all = (sql, ...values) => db.prepare(sql).all(...values)
  const run = (sql, ...values) => db.prepare(sql).run(...values)
  const configuration = (tenantId) => ({
    ...defaultConfig,
    ...JSON.parse(get('SELECT config_json FROM tenants WHERE id=?', tenantId).config_json),
  })
  const authorize = (actor, action) => {
    if (!actor || typeof actor.tenantId !== 'string' || typeof actor.userId !== 'string')
      fail('UNAUTHENTICATED', 'Cần đăng nhập để truy cập kho.', 401)
    const user = get(
      'SELECT * FROM users WHERE tenant_id = ? AND id = ? AND active = 1',
      actor.tenantId,
      actor.userId,
    )
    if (!user || (actor.role !== undefined && actor.role !== user.role))
      fail('FORBIDDEN', 'Người dùng không có quyền truy cập doanh nghiệp này.', 403)
    const permissions = permissionsForUser(db, user.tenant_id, user.id, user.role)
    if (action && !permissions.includes(action))
      fail('FORBIDDEN', 'Vai trò của bạn không được thực hiện thao tác này.', 403)
    if (
      !configuration(actor.tenantId).inventoryEnabled &&
      (action ? action !== 'config.update' : !['owner', 'admin'].includes(user.role))
    )
      fail('MODULE_DISABLED', 'Phân hệ kho đang tắt trong cấu hình doanh nghiệp.', 403)
    return { ...actor, role: user.role, permissions }
  }
  const requireRecord = (table, tenantId, entityId, label) => {
    text(entityId, 'ID', 1, 200)
    return (
      get(`SELECT * FROM ${table} WHERE tenant_id = ? AND id = ?`, tenantId, entityId) ??
      fail('NOT_FOUND', `${label} không tồn tại trong doanh nghiệp.`, 404)
    )
  }
  const warehouse = (actor, entityId) => {
    const row = requireRecord('warehouses', actor.tenantId, entityId, 'Kho')
    if (!row.active) fail('WAREHOUSE_INACTIVE', 'Kho đã ngừng hoạt động.')
    return row
  }
  const sku = (actor, entityId) => {
    const row = requireRecord('inventory_skus', actor.tenantId, entityId, 'SKU')
    if (!row.active) fail('SKU_INACTIVE', 'SKU đã ngừng hoạt động.')
    return row
  }
  const location = (actor, warehouseId, locationId) => {
    const row = locationId
      ? get(
          'SELECT * FROM locations WHERE tenant_id = ? AND warehouse_id = ? AND id = ?',
          actor.tenantId,
          warehouseId,
          text(locationId, 'Vị trí', 1, 200),
        )
      : get(
          'SELECT * FROM locations WHERE tenant_id = ? AND warehouse_id = ? AND is_default = 1',
          actor.tenantId,
          warehouseId,
        )
    return row ?? fail('INVALID_LOCATION', 'Vị trí không thuộc kho đã chọn.')
  }
  const balance = (actor, warehouseId, locationId, skuId) =>
    get(
      'SELECT * FROM balances WHERE tenant_id = ? AND warehouse_id = ? AND location_id = ? AND sku_id = ?',
      actor.tenantId,
      warehouseId,
      locationId,
      skuId,
    ) ?? { on_hand: 0, reserved: 0, inventory_value: 0, damaged: 0, warranty: 0 }
  const audit = (actor, action, entityId, details) =>
    run(
      'INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at) VALUES (?,?,?,?,?,?,?)',
      id(),
      actor.tenantId,
      actor.userId,
      action,
      entityId,
      JSON.stringify(details),
      now(),
    )
  const ledgerSequence = (actor, warehouseId) =>
    get(
      'SELECT COALESCE(MAX(sequence),0) AS sequence FROM ledger WHERE tenant_id = ? AND warehouse_id = ?',
      actor.tenantId,
      warehouseId,
    ).sequence
  const movement = (actor, input) => {
    const previous = balance(actor, input.warehouseId, input.locationId, input.skuId)
    const nextQuantity = add(previous.on_hand, input.quantity)
    if (nextQuantity < previous.reserved + previous.damaged + previous.warranty || nextQuantity < 0)
      fail(
        'INSUFFICIENT_STOCK',
        'Tồn khả dụng không đủ. Không được xuất hàng đã giữ, hàng hỏng/bảo hành hoặc tạo tồn âm.',
        409,
      )
    const valueChange =
      input.quantity > 0
        ? integer(input.incomingValue, 'Giá trị nhập')
        : -proportionalValue(previous.inventory_value, -input.quantity, previous.on_hand)
    const nextValue = add(previous.inventory_value, valueChange)
    if (nextQuantity === 0 && nextValue !== 0)
      fail('VALUATION_ERROR', 'Giá trị tồn không khớp số lượng.')
    const stamp = now()
    run(
      `INSERT INTO balances(tenant_id,warehouse_id,location_id,sku_id,on_hand,reserved,inventory_value,updated_at) VALUES (?,?,?,?,?,?,?,?)
      ON CONFLICT(tenant_id,warehouse_id,location_id,sku_id) DO UPDATE SET on_hand=excluded.on_hand,inventory_value=excluded.inventory_value,updated_at=excluded.updated_at`,
      actor.tenantId,
      input.warehouseId,
      input.locationId,
      input.skuId,
      nextQuantity,
      previous.reserved,
      nextValue,
      stamp,
    )
    run(
      'INSERT INTO ledger(id,tenant_id,warehouse_id,location_id,sku_id,document_id,count_id,kind,quantity,value_change,on_hand_after,value_after,actor_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      id(),
      actor.tenantId,
      input.warehouseId,
      input.locationId,
      input.skuId,
      input.documentId ?? null,
      input.countId ?? null,
      input.kind,
      input.quantity,
      valueChange,
      nextQuantity,
      nextValue,
      actor.userId,
      stamp,
    )
    return Math.abs(valueChange)
  }

  const activityInputs = (actor, warehouses, skus, balances, documents, purchaseOrders) => {
    const endAt = now()
    const start = new Date(endAt)
    start.setUTCHours(0, 0, 0, 0)
    start.setUTCDate(start.getUTCDate() - 29)
    const startAt = start.toISOString()
    // Aggregate the complete journal. The paginated ledger in the response is display-only.
    const aggregates = all(
      `SELECT sku_id,warehouse_id,
      SUM(CASE WHEN kind='issue' AND created_at>=? AND created_at<=? THEN -quantity ELSE 0 END) AS issue_quantity_30,
      SUM(CASE WHEN kind='receipt' AND created_at>=? AND created_at<=? THEN quantity ELSE 0 END) AS receipt_quantity_30,
      MAX(CASE WHEN kind='receipt' THEN created_at END) AS last_receipt_at,
      MAX(CASE WHEN kind='issue' THEN created_at END) AS last_issue_at
      FROM ledger WHERE tenant_id=? GROUP BY sku_id,warehouse_id`,
      startAt,
      endAt,
      startAt,
      endAt,
      actor.tenantId,
    )
    const periodRow = get(
      `SELECT
      COALESCE(SUM(CASE WHEN kind='receipt' THEN quantity ELSE 0 END),0) AS receipt_quantity,
      COALESCE(SUM(CASE WHEN kind='receipt' THEN value_change ELSE 0 END),0) AS receipt_value,
      COALESCE(SUM(CASE WHEN kind='issue' THEN -quantity ELSE 0 END),0) AS issue_quantity,
      COALESCE(SUM(CASE WHEN kind='issue' THEN -value_change ELSE 0 END),0) AS issue_value
      FROM ledger WHERE tenant_id=? AND created_at>=? AND created_at<=?`,
      actor.tenantId,
      startAt,
      endAt,
    )
    const period30 = {
      ...record(periodRow),
      startAt,
      endAt,
      basis: 'physical_issue_consumption',
      days: 30,
    }
    const groupedDays = all(
      `SELECT SUBSTR(created_at,1,10) AS date,
      SUM(CASE WHEN kind='receipt' THEN quantity ELSE 0 END) AS receipt_quantity,
      SUM(CASE WHEN kind='receipt' THEN value_change ELSE 0 END) AS receipt_value,
      SUM(CASE WHEN kind='issue' THEN -quantity ELSE 0 END) AS issue_quantity,
      SUM(CASE WHEN kind='issue' THEN -value_change ELSE 0 END) AS issue_value
      FROM ledger WHERE tenant_id=? AND created_at>=? AND created_at<=? GROUP BY SUBSTR(created_at,1,10)`,
      actor.tenantId,
      startAt,
      endAt,
    ).map(record)
    const dailyMovements = Array.from({ length: 30 }, (_, index) => {
      const date = new Date(start.getTime() + index * 86400000).toISOString().slice(0, 10)
      return (
        groupedDays.find((row) => row.date === date) ?? {
          date,
          receiptQuantity: 0,
          receiptValue: 0,
          issueQuantity: 0,
          issueValue: 0,
        }
      )
    })
    const pending = new Map()
    for (const document of documents) {
      const warehouseId =
        document.type === 'receipt' && document.status === 'approved' && !document.purchaseOrderId
          ? document.warehouseId
          : document.type === 'transfer' && document.status === 'in_transit'
            ? document.targetWarehouseId
            : null
      if (!warehouseId) continue
      for (const line of document.lines) {
        const key = `${warehouseId}:${line.skuId}`
        const row = pending.get(key) ?? { skuId: line.skuId, warehouseId, quantity: 0, value: 0 }
        row.quantity = add(row.quantity, line.quantity)
        row.value = add(
          row.value,
          document.type === 'transfer'
            ? line.inventoryValue
            : multiply(line.quantity, line.unitCost),
        )
        pending.set(key, row)
      }
    }
    for (const order of purchaseOrders.filter((row) =>
      ['approved', 'partial'].includes(row.status),
    )) {
      for (const line of order.lines) {
        const quantity = line.quantity - line.receivedQuantity
        if (!quantity) continue
        const key = `${order.warehouseId}:${line.skuId}`
        const row = pending.get(key) ?? {
          skuId: line.skuId,
          warehouseId: order.warehouseId,
          quantity: 0,
          value: 0,
        }
        row.quantity = add(row.quantity, quantity)
        row.value = add(row.value, multiply(quantity, line.unitCost))
        pending.set(key, row)
      }
    }
    const pendingIncoming = [...pending.values()]
    const activeSkus = skus.filter((product) => product.active)
    const activeWarehouses = warehouses.filter((warehouse) => warehouse.active)
    const activity = new Map(aggregates.map((row) => [`${row.warehouse_id}:${row.sku_id}`, row]))
    const balanceGroups = new Map()
    for (const row of balances) {
      const key = `${row.warehouseId}:${row.skuId}`
      const group = balanceGroups.get(key) ?? { onHand: 0, available: 0 }
      group.onHand = add(group.onHand, row.onHand)
      group.available = add(group.available, row.available)
      balanceGroups.set(key, group)
    }
    const skuActivity = activeWarehouses.flatMap((warehouse) =>
      activeSkus.map((product) => {
        const key = `${warehouse.id}:${product.id}`
        const row = activity.get(key)
        const group = balanceGroups.get(key) ?? { onHand: 0, available: 0 }
        const issueQuantity30 = row?.issue_quantity_30 ?? 0
        return {
          skuId: product.id,
          warehouseId: warehouse.id,
          ...group,
          issueQuantity30,
          receiptQuantity30: row?.receipt_quantity_30 ?? 0,
          avgDailyIssue: issueQuantity30 / 30,
          lastReceiptAt: row?.last_receipt_at ?? null,
          lastIssueAt: row?.last_issue_at ?? null,
          pendingIncoming: pending.get(key)?.quantity ?? 0,
          reorderPoint: product.reorderPoint,
          maxStock: product.maxStock,
          leadTimeDays: product.leadTimeDays,
        }
      }),
    )

    return {
      period30,
      dailyMovements,
      pending,
      pendingIncoming,
      activeSkus,
      activeWarehouses,
      skuActivity,
      aggregates,
    }
  }
  return {
    fail,
    own,
    now,
    id,
    object,
    text,
    integer,
    bool,
    safe,
    add,
    multiply,
    proportionalValue,
    keys,
    jsonObject,
    validateConfig: parseInventoryConfig,
    camel,
    record,
    get,
    all,
    run,
    configuration,
    authorize,
    requireRecord,
    warehouse,
    sku,
    location,
    balance,
    audit,
    ledgerSequence,
    movement,
    activityInputs,
    permissionsForUser,
  }
}
