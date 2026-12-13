export function createWarrantyAgingRepository(db) {
  const all = (sql, ...values) => db.prepare(sql).all(...values)
  const get = (sql, ...values) => db.prepare(sql).get(...values)

  return {
    tenant(tenantId) {
      return get('SELECT config_json FROM tenants WHERE id=?', tenantId)
    },
    activeUser(tenantId, userId) {
      return get('SELECT id FROM users WHERE tenant_id=? AND id=? AND active=1', tenantId, userId)
    },
    lots(tenantId, filters) {
      return all(
        `SELECT lot.id AS lot_id,lot.tenant_id,lot.sku_id,lot.warehouse_id,lot.location_id,
                lot.received_at,lot.warranty_months,lot.warranty_ends_at,lot.quantity_remaining,
                lot.provenance,sku.sku,sku.name,sku.category,sku.sub_category,sku.warranty_months AS sku_warranty_months,
                warehouse.name AS warehouse_name,location.name AS location_name,
                (SELECT COALESCE(SUM(balance.on_hand),0) FROM balances balance
                 WHERE balance.tenant_id=lot.tenant_id AND balance.warehouse_id=lot.warehouse_id
                   AND balance.sku_id=lot.sku_id) AS total_sku_on_hand
         FROM stock_lots lot
         JOIN inventory_skus sku ON sku.tenant_id=lot.tenant_id AND sku.id=lot.sku_id
         JOIN warehouses warehouse ON warehouse.tenant_id=lot.tenant_id AND warehouse.id=lot.warehouse_id
         JOIN locations location
           ON location.tenant_id=lot.tenant_id AND location.warehouse_id=lot.warehouse_id
             AND location.id=lot.location_id
         WHERE lot.tenant_id=? AND lot.quantity_remaining>0 AND lot.warranty_ends_at IS NOT NULL
           AND (? IS NULL OR lot.warehouse_id=?)
           AND (? IS NULL OR sku.category=?)
         ORDER BY lot.warranty_ends_at,lot.received_at,lot.id`,
        tenantId,
        filters.warehouseId ?? null,
        filters.warehouseId ?? null,
        filters.category ?? null,
        filters.category ?? null,
      )
    },
    serials(tenantId, filters) {
      return all(
        `SELECT serial.id AS serial_id,serial.tenant_id,serial.serial_number,serial.sku_id,
                serial.warehouse_id,serial.location_id,serial.received_at,serial.warranty_ends_at,
                sku.sku,sku.name,sku.category,sku.sub_category,sku.warranty_months,
                warehouse.name AS warehouse_name,location.name AS location_name,
                (SELECT COALESCE(SUM(balance.on_hand),0) FROM balances balance
                 WHERE balance.tenant_id=serial.tenant_id AND balance.warehouse_id=serial.warehouse_id
                   AND balance.sku_id=serial.sku_id) AS total_sku_on_hand
         FROM serials serial
         JOIN inventory_skus sku ON sku.tenant_id=serial.tenant_id AND sku.id=serial.sku_id
         JOIN warehouses warehouse
           ON warehouse.tenant_id=serial.tenant_id AND warehouse.id=serial.warehouse_id
         JOIN locations location
           ON location.tenant_id=serial.tenant_id AND location.warehouse_id=serial.warehouse_id
             AND location.id=serial.location_id
         WHERE serial.tenant_id=? AND serial.status='in_stock' AND serial.warranty_ends_at IS NOT NULL
           AND (? IS NULL OR serial.warehouse_id=?)
           AND (? IS NULL OR sku.category=?)
         ORDER BY serial.warranty_ends_at,serial.received_at,serial.id`,
        tenantId,
        filters.warehouseId ?? null,
        filters.warehouseId ?? null,
        filters.category ?? null,
        filters.category ?? null,
      )
    },
  }
}
