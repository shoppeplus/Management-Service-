import { replaceBundleComponentsAsync } from '../product-catalog/service.mjs'
import { productVisibilityAsync } from '../../lib/product-visibility.mjs'
import { checkSkuCategory, checkFulfillmentChange } from './sku-rules.mjs'
import { parseSkuInput } from './schema.mjs'

export function createInventoryMasterData(helpers, { execute, importCatalog, updatePresentation }) {
  const {
    asyncDb,
    fail,
    own,
    now,
    id,
    text,
    integer,
    bool,
    keys,
    jsonObject,
    validateConfig,
    requireRecord,
    warehouse,
    get,
    run,
    configuration,
    audit,
  } = helpers
  return async function executeInventoryMasterData(actor, action, input) {
    const tenantId = actor.tenantId
    if (action === 'sku.import')
      return importCatalog(asyncDb, actor, input, async (_actor, subAction, subInput) => {
        const importActor = { ...actor, openingStockImport: true }
        const subResult = await execute(importActor, subAction, subInput)
        await audit(actor, subAction, subResult.id, subInput)
        return subResult
      })
    if (action === 'warehouse.create') {
      keys(input, ['code', 'name', 'address', 'active'])
      if (
        !(await configuration(tenantId)).multiWarehouseEnabled &&
        (await get('SELECT 1 FROM warehouses WHERE tenant_id=?', tenantId))
      )
        fail(
          'MULTI_WAREHOUSE_DISABLED',
          'Doanh nghiệp đang cấu hình một kho; cần bật nhiều kho trước.',
          409,
        )
      const entityId = id()
      await run(
        'INSERT INTO warehouses(id,tenant_id,code,name,address,active,created_at) VALUES (?,?,?,?,?,?,?)',
        entityId,
        tenantId,
        text(input.code, 'Mã kho', 1, 50).toUpperCase(),
        text(input.name, 'Tên kho', 1, 200),
        text(input.address ?? '', 'Địa chỉ'),
        own(input, 'active') ? bool(input.active, 'Hoạt động') : 1,
        now(),
      )
      await run(
        'INSERT INTO locations(id,tenant_id,warehouse_id,code,name,is_default) VALUES (?,?,?,?,?,1)',
        id(),
        tenantId,
        entityId,
        'DEFAULT',
        'Vị trí mặc định',
      )
      return { id: entityId }
    }
    if (action === 'warehouse.update') {
      keys(input, ['id', 'code', 'name', 'address', 'active'])
      const row = await requireRecord('warehouses', tenantId, input.id, 'Kho')
      const active = own(input, 'active') ? bool(input.active, 'Hoạt động') : row.active
      if (
        !active &&
        ((await get(
          'SELECT 1 FROM balances WHERE tenant_id = ? AND warehouse_id = ? AND on_hand > 0',
          tenantId,
          row.id,
        )) ||
          (await get(
            "SELECT 1 FROM stock_documents WHERE tenant_id = ? AND (warehouse_id = ? OR target_warehouse_id = ?) AND status IN ('draft','approved','in_transit')",
            tenantId,
            row.id,
            row.id,
          )))
      )
        fail(
          'WAREHOUSE_IN_USE',
          'Kho còn tồn hoặc phiếu chưa hoàn tất; chưa thể ngừng hoạt động.',
          409,
        )
      await run(
        'UPDATE warehouses SET code = ?,name = ?,address = ?,active = ? WHERE tenant_id = ? AND id = ?',
        own(input, 'code') ? text(input.code, 'Mã kho', 1, 50).toUpperCase() : row.code,
        own(input, 'name') ? text(input.name, 'Tên kho', 1, 200) : row.name,
        own(input, 'address') ? text(input.address, 'Địa chỉ') : row.address,
        active,
        tenantId,
        row.id,
      )
      return { id: row.id }
    }
    if (action === 'location.create') {
      keys(input, ['warehouseId', 'code', 'name'])
      await warehouse(actor, input.warehouseId)
      const entityId = id()
      await run(
        'INSERT INTO locations(id,tenant_id,warehouse_id,code,name) VALUES (?,?,?,?,?)',
        entityId,
        tenantId,
        input.warehouseId,
        text(input.code, 'Mã vị trí', 1, 50).toUpperCase(),
        text(input.name, 'Tên vị trí', 1, 200),
      )
      return { id: entityId }
    }
    if (action === 'supplier.create' || action === 'supplier.update') {
      keys(input, ['id', 'code', 'name', 'phone', 'email', 'address', 'active'])
      const row = action.endsWith('.update')
        ? await requireRecord('suppliers', tenantId, input.id, 'Nhà cung cấp')
        : { id: id(), code: '', name: '', phone: '', email: '', address: '', active: 1 }
      const next = { ...row }
      for (const field of ['code', 'name', 'phone', 'email', 'address'])
        if (own(input, field))
          next[field] = text(
            input[field],
            field,
            ['code', 'name'].includes(field) ? 1 : 0,
            field === 'address' ? 500 : 200,
          )
      next.code = next.code.toUpperCase()
      text(next.code, 'Mã NCC', 1, 50)
      text(next.name, 'Tên NCC', 1, 200)
      if (next.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email))
        fail('INVALID_INPUT', 'Email nhà cung cấp không hợp lệ.')
      next.active = own(input, 'active') ? bool(input.active, 'Hoạt động') : row.active
      if (action.endsWith('.create'))
        await run(
          'INSERT INTO suppliers(id,tenant_id,code,name,phone,email,address,active) VALUES (?,?,?,?,?,?,?,?)',
          row.id,
          tenantId,
          next.code,
          next.name,
          next.phone,
          next.email,
          next.address,
          next.active,
        )
      else
        await run(
          'UPDATE suppliers SET code=?,name=?,phone=?,email=?,address=?,active=? WHERE tenant_id=? AND id=?',
          next.code,
          next.name,
          next.phone,
          next.email,
          next.address,
          next.active,
          tenantId,
          row.id,
        )
      return { id: row.id }
    }
    if (action === 'sku.create' || action === 'sku.update') {
      input = parseSkuInput(input)
      const row = action.endsWith('.update')
        ? await requireRecord('inventory_skus', tenantId, input.id, 'SKU')
        : {
            id: id(),
            sku: '',
            name: '',
            category: '',
            sub_category: '',
            fulfillment_mode: 'stocked',
            unit: 'cái',
            serial_tracked: 0,
            reorder_point: 5,
            max_stock: 100,
            lead_time_days: 7,
            price: 0,
            price_known: 0,
            cost: 0,
            active: 1,
            product_id: null,
            metadata_json: '{}',
            warranty_months: null,
            created_at: now(),
          }
      const visibility =
        action === 'sku.update' ? await productVisibilityAsync(asyncDb, actor) : null
      if (visibility && !visibility.visible(row))
        fail('NOT_FOUND', 'SKU không thuộc phạm vi được giao.', 404)
      const next = { ...row }
      for (const field of ['sku', 'name', 'category', 'unit'])
        if (own(input, field))
          next[field] = text(
            input[field],
            field,
            ['sku', 'name', 'unit'].includes(field) ? 1 : 0,
            field === 'sku' ? 50 : 200,
          )
      if (own(input, 'subCategory')) next.sub_category = input.subCategory
      if (visibility && !visibility.visible(next))
        fail('FORBIDDEN', 'SKU phải thuộc phạm vi được giao.', 403)
      if (own(input, 'fulfillmentMode')) {
        next.fulfillment_mode = input.fulfillmentMode
        if (
          row.fulfillment_mode === 'bundle' &&
          next.fulfillment_mode !== 'bundle' &&
          input.components?.length === 0
        )
          await replaceBundleComponentsAsync(asyncDb, actor, row.id, [])
        await checkFulfillmentChange(asyncDb, tenantId, row, next.fulfillment_mode)
      }
      next.sku = next.sku.toUpperCase()
      text(next.sku, 'SKU', 1, 50)
      text(next.name, 'Tên SKU', 1, 200)
      for (const [field, column] of [
        ['reorderPoint', 'reorder_point'],
        ['maxStock', 'max_stock'],
        ['leadTimeDays', 'lead_time_days'],
        ['cost', 'cost'],
      ])
        if (own(input, field)) next[column] = integer(input[field], field)
      if (own(input, 'price')) {
        next.price = input.price === null ? 0 : integer(input.price, 'Giá bán')
        next.price_known = input.price === null ? 0 : 1
      }
      if (own(input, 'warrantyMonths'))
        next.warranty_months =
          input.warrantyMonths === null
            ? null
            : integer(input.warrantyMonths, 'Tháng bảo hành', 0, 1200)
      if (next.max_stock < next.reorder_point)
        fail('INVALID_INPUT', 'Tồn tối đa phải lớn hơn hoặc bằng ngưỡng đặt hàng.')
      if (own(input, 'productId'))
        next.product_id =
          input.productId === null ? null : text(input.productId, 'Mã sản phẩm', 1, 200)
      if (own(input, 'metadata')) next.metadata_json = jsonObject(input.metadata, 'Metadata')
      next.metadata_json = jsonObject(
        updatePresentation(JSON.parse(next.metadata_json), input),
        'Metadata',
      )
      if (own(input, 'active')) next.active = bool(input.active, 'Hoạt động')
      if (next.active && (own(input, 'category') || own(input, 'subCategory') || !row.active))
        await checkSkuCategory(asyncDb, tenantId, next)
      if (own(input, 'serialTracked'))
        next.serial_tracked = bool(input.serialTracked, 'Theo dõi serial')
      if (
        next.serial_tracked !== row.serial_tracked &&
        ((await get('SELECT 1 FROM ledger WHERE tenant_id=? AND sku_id=?', tenantId, row.id)) ||
          (await get('SELECT 1 FROM serials WHERE tenant_id=? AND sku_id=?', tenantId, row.id)))
      )
        fail('SKU_IN_USE', 'Không đổi chế độ serial khi SKU đã có giao dịch.', 409)
      const values = [
        next.product_id,
        next.sku,
        next.name,
        next.category,
        next.sub_category,
        next.fulfillment_mode,
        next.unit,
        next.serial_tracked,
        next.reorder_point,
        next.max_stock,
        next.lead_time_days,
        next.price,
        next.cost,
        next.active,
        next.metadata_json,
        next.warranty_months,
        next.price_known,
      ]
      if (action.endsWith('.create'))
        await run(
          'INSERT INTO inventory_skus(product_id,sku,name,category,sub_category,fulfillment_mode,unit,serial_tracked,reorder_point,max_stock,lead_time_days,price,cost,active,metadata_json,warranty_months,price_known,id,tenant_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
          ...values,
          row.id,
          tenantId,
          row.created_at,
        )
      else
        await run(
          'UPDATE inventory_skus SET product_id=?,sku=?,name=?,category=?,sub_category=?,fulfillment_mode=?,unit=?,serial_tracked=?,reorder_point=?,max_stock=?,lead_time_days=?,price=?,cost=?,active=?,metadata_json=?,warranty_months=?,price_known=? WHERE tenant_id=? AND id=?',
          ...values,
          tenantId,
          row.id,
        )
      if (input.components && (next.fulfillment_mode === 'bundle' || input.components.length))
        await replaceBundleComponentsAsync(asyncDb, actor, row.id, input.components)
      return { id: row.id }
    }
    if (action === 'config.update') {
      keys(input, ['config'])
      validateConfig(input.config)
      const existing = JSON.parse(
        (await get('SELECT config_json FROM tenants WHERE id=?', tenantId)).config_json,
      )
      const config = { ...existing, ...input.config }
      if (
        config.multiWarehouseEnabled === false &&
        ((
          await get(
            'SELECT COUNT(*) AS total FROM warehouses WHERE tenant_id=? AND active=1',
            tenantId,
          )
        ).total > 1 ||
          (await get(
            "SELECT 1 FROM stock_documents WHERE tenant_id=? AND type='transfer' AND status IN ('draft','approved','in_transit')",
            tenantId,
          )))
      )
        fail(
          'WAREHOUSES_IN_USE',
          'Cần còn một kho hoạt động và hoàn tất chuyển kho trước khi tắt nhiều kho.',
          409,
        )
      await run(
        'UPDATE tenants SET config_json=? WHERE id=?',
        jsonObject(config, 'Cấu hình'),
        tenantId,
      )
      return { id: tenantId }
    }
    return null
  }
}
