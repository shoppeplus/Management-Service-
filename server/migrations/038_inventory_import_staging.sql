CREATE TABLE inventory_import_batches (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  warehouse_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  import_mode TEXT NOT NULL CHECK(import_mode IN ('opening_stock','update_catalog','reconcile_stock')),
  status TEXT NOT NULL CHECK(status IN ('pending_review','approved','rejected')),
  total_rows INTEGER NOT NULL CHECK(total_rows >= 1),
  valid_rows INTEGER NOT NULL CHECK(valid_rows >= 0),
  warning_rows INTEGER NOT NULL CHECK(warning_rows >= 0),
  note TEXT NOT NULL DEFAULT '',
  rejection_reason TEXT NOT NULL DEFAULT '',
  result_summary_json TEXT NOT NULL DEFAULT '{}',
  created_by TEXT NOT NULL,
  reviewed_by TEXT,
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, warehouse_id) REFERENCES warehouses(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, created_by) REFERENCES users(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, reviewed_by) REFERENCES users(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE inventory_import_batch_rows (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  batch_id TEXT NOT NULL,
  row_number INTEGER NOT NULL CHECK(row_number >= 1),
  sku TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  severity TEXT NOT NULL CHECK(severity IN ('valid','warning')),
  warnings_json TEXT NOT NULL DEFAULT '[]',
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, batch_id)
    REFERENCES inventory_import_batches(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_inventory_import_batches_status
  ON inventory_import_batches(tenant_id, status, created_at);
CREATE INDEX idx_inventory_import_batch_rows_batch
  ON inventory_import_batch_rows(tenant_id, batch_id, row_number);
