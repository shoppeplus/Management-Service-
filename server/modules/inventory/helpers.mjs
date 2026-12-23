import { createActivityInputs } from './snapshot-metrics.mjs'
import { randomUUID } from 'node:crypto'
import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { hasPermissionAsync, permissionsForUserAsync } from '../../access-control.mjs'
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
const dateTime = (value, label) => {
  if (value === undefined || value === null || value === '') return null
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z)?$/.test(value)
  )
    fail('INVALID_INPUT', `${label}: cần ngày ISO hợp lệ.`)
  const parsed = new Date(value)
  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value.slice(0, 10)
  )
    fail('INVALID_INPUT', `${label}: cần ngày ISO hợp lệ.`)
  return parsed.toISOString()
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
  const asyncDb = createAsyncDatabase(db)
  const get = (sql, ...values) => asyncDb.prepare(sql).get(...values)
  const all = (sql, ...values) => asyncDb.prepare(sql).all(...values)
  const run = (sql, ...values) => asyncDb.prepare(sql).run(...values)
  const configuration = async (tenantId) => ({
    ...defaultConfig,
    ...JSON.parse((await get('SELECT config_json FROM tenants WHERE id=?', tenantId)).config_json),
  })
  const authorize = async (actor, action) => {
    if (!actor || typeof actor.tenantId !== 'string' || typeof actor.userId !== 'string')
      fail('UNAUTHENTICATED', 'Cần đăng nhập để truy cập kho.', 401)
    const user = await get(
      'SELECT * FROM users WHERE tenant_id = ? AND id = ? AND active = 1',
      actor.tenantId,
      actor.userId,
    )
    if (!user || (actor.role !== undefined && actor.role !== user.role))
      fail('FORBIDDEN', 'Người dùng không có quyền truy cập doanh nghiệp này.', 403)
    const permissions = await permissionsForUserAsync(asyncDb, user.tenant_id, user.id, user.role)
    if (action && !permissions.includes(action))
      fail('FORBIDDEN', 'Vai trò của bạn không được thực hiện thao tác này.', 403)
    if (
      !(await configuration(actor.tenantId)).inventoryEnabled &&
      (action
        ? action !== 'config.update'
        : !(await hasPermissionAsync(
            asyncDb,
            actor.tenantId,
            actor.userId,
            user.role,
            'settings.manage',
          )))
    )
      fail('MODULE_DISABLED', 'Phân hệ kho đang tắt trong cấu hình doanh nghiệp.', 403)
    return { ...actor, role: user.role, permissions }
  }
  const requireRecord = async (table, tenantId, entityId, label) => {
    text(entityId, 'ID', 1, 200)
    return (
      (await get(`SELECT * FROM ${table} WHERE tenant_id = ? AND id = ?`, tenantId, entityId)) ??
      fail('NOT_FOUND', `${label} không tồn tại trong doanh nghiệp.`, 404)
    )
  }
  const warehouse = async (actor, entityId) => {
    const row = await requireRecord('warehouses', actor.tenantId, entityId, 'Kho')
    if (!row.active) fail('WAREHOUSE_INACTIVE', 'Kho đã ngừng hoạt động.')
    return row
  }
  const sku = async (actor, entityId) => {
    const row = await requireRecord('inventory_skus', actor.tenantId, entityId, 'SKU')
    if (!row.active) fail('SKU_INACTIVE', 'SKU đã ngừng hoạt động.')
    return row
  }
  const location = async (actor, warehouseId, locationId) => {
    const row = locationId
      ? await get(
          'SELECT * FROM locations WHERE tenant_id = ? AND warehouse_id = ? AND id = ?',
          actor.tenantId,
          warehouseId,
          text(locationId, 'Vị trí', 1, 200),
        )
      : await get(
          'SELECT * FROM locations WHERE tenant_id = ? AND warehouse_id = ? AND is_default = 1',
          actor.tenantId,
          warehouseId,
        )
    return row ?? fail('INVALID_LOCATION', 'Vị trí không thuộc kho đã chọn.')
  }
  const balance = async (actor, warehouseId, locationId, skuId) =>
    (await get(
      'SELECT * FROM balances WHERE tenant_id = ? AND warehouse_id = ? AND location_id = ? AND sku_id = ?',
      actor.tenantId,
      warehouseId,
      locationId,
      skuId,
    )) ?? { on_hand: 0, reserved: 0, inventory_value: 0, damaged: 0, warranty: 0 }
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
  const ledgerSequence = async (actor, warehouseId) =>
    (
      await get(
        'SELECT COALESCE(MAX(sequence),0) AS sequence FROM ledger WHERE tenant_id = ? AND warehouse_id = ? AND reservation_id IS NULL',
        actor.tenantId,
        warehouseId,
      )
    ).sequence
  const movement = async (actor, input) => {
    const previous = await balance(actor, input.warehouseId, input.locationId, input.skuId)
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
    const stamp = input.createdAt ?? now()
    await run(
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
    const ledgerId = id()
    await run(
      'INSERT INTO ledger(id,tenant_id,warehouse_id,location_id,sku_id,document_id,count_id,kind,quantity,value_change,on_hand_after,value_after,actor_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      ledgerId,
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
    return { value: Math.abs(valueChange), ledgerId, createdAt: stamp }
  }

  return {
    asyncDb,
    fail,
    own,
    now,
    id,
    object,
    text,
    integer,
    dateTime,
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
    activityInputs: createActivityInputs({ all, get, now, record, add, multiply }),
    permissionsForUser: permissionsForUserAsync,
  }
}
