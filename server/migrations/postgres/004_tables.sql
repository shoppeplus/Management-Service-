CREATE TABLE sales_order_shop_sources (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  sales_order_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,sales_order_id)
);

CREATE TABLE tiktokshop_catalog_products (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN (
    'ACTIVATE','DEACTIVATE','SELLER_DEACTIVATED','FREEZE','DELETED','DRAFT','UNKNOWN'
  )),
  remote_updated_at BIGINT,
  last_seen_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,product_id)
);

CREATE TABLE tiktokshop_catalog_skus (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  external_sku_id TEXT NOT NULL,
  seller_sku TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK(status IN (
    'ACTIVATE','DEACTIVATE','SELLER_DEACTIVATED','FREEZE','DELETED','DRAFT','UNKNOWN'
  )),
  internal_sku_id TEXT,
  last_seen_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,product_id,external_sku_id)
);

CREATE TABLE tiktokshop_order_imports (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  external_order_id TEXT NOT NULL,
  sales_order_id TEXT NOT NULL,
  imported_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,external_order_id),
  UNIQUE (tenant_id,sales_order_id)
);

CREATE TABLE tiktokshop_sync_state (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  resource TEXT NOT NULL CHECK(resource IN ('products','orders')),
  last_synced_at TEXT NOT NULL,
  cursor_time BIGINT,
  PRIMARY KEY (tenant_id,shop_id,resource)
);

CREATE TABLE ai_inbox_conversation_settings (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  conversation_id TEXT NOT NULL,
  enabled BIGINT NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,conversation_id)
);

CREATE TABLE facebook_pages (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  page_id TEXT NOT NULL,
  account_name TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  nonce TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  webhook_subscribed BIGINT NOT NULL DEFAULT 0 CHECK(webhook_subscribed IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,page_id)
);

CREATE TABLE facebook_oauth_states (
  state_hash TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  nonce TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE customer_profiles (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  customer_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'lead' CHECK(status IN ('lead','active','inactive')),
  owner_id TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  tags_json TEXT NOT NULL DEFAULT '[]',
  first_inbound_at TEXT,
  potential_status TEXT NOT NULL DEFAULT 'unrated'
    CHECK(potential_status IN ('unrated','potential','non_potential')),
  potential_updated_by TEXT,
  potential_updated_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,customer_id),
  CHECK(
    (potential_updated_by IS NULL AND potential_updated_at IS NULL) OR
    (potential_updated_by IS NOT NULL AND potential_updated_at IS NOT NULL)
  )
);

CREATE TABLE channel_connection_categories (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  connection_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK(length(trim(category)) BETWEEN 1 AND 120),
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,connection_id,category)
);

CREATE TABLE channel_lead_allocations (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  connection_id TEXT NOT NULL,
  leader_id TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,connection_id,leader_id)
);

CREATE TABLE channel_sale_assignments (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  connection_id TEXT NOT NULL,
  leader_id TEXT NOT NULL,
  sale_id TEXT NOT NULL,
  round_robin_order BIGINT NOT NULL CHECK(round_robin_order>=0),
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,connection_id,leader_id,sale_id),
  UNIQUE(tenant_id,connection_id,leader_id,round_robin_order)
);

CREATE TABLE channel_distribution_cursors (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  connection_id TEXT NOT NULL,
  last_sale_id TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,connection_id)
);

CREATE TABLE product_categories (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  parent_id TEXT,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  english_name TEXT NOT NULL DEFAULT '',
  sort_order BIGINT NOT NULL DEFAULT 0,
  active BIGINT NOT NULL DEFAULT 1 CHECK(active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, code)
);

CREATE TABLE sku_bundle_components (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  bundle_sku_id TEXT NOT NULL,
  component_sku_id TEXT NOT NULL,
  quantity BIGINT NOT NULL CHECK(quantity BETWEEN 1 AND 9007199254740991),
  PRIMARY KEY (tenant_id, bundle_sku_id, component_sku_id),
  CHECK(bundle_sku_id != component_sku_id)
);

CREATE TABLE inventory_import_batches (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  warehouse_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  import_mode TEXT NOT NULL CHECK(import_mode IN ('opening_stock','update_catalog','reconcile_stock')),
  status TEXT NOT NULL CHECK(status IN ('pending_review','approved','rejected')),
  total_rows BIGINT NOT NULL CHECK(total_rows >= 1),
  valid_rows BIGINT NOT NULL CHECK(valid_rows >= 0),
  warning_rows BIGINT NOT NULL CHECK(warning_rows >= 0),
  note TEXT NOT NULL DEFAULT '',
  rejection_reason TEXT NOT NULL DEFAULT '',
  result_summary_json TEXT NOT NULL DEFAULT '{}',
  created_by TEXT NOT NULL,
  reviewed_by TEXT,
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  PRIMARY KEY (tenant_id, id)
);

CREATE TABLE inventory_import_batch_rows (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  batch_id TEXT NOT NULL,
  row_number BIGINT NOT NULL CHECK(row_number >= 1),
  sku TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  severity TEXT NOT NULL CHECK(severity IN ('valid','warning')),
  warnings_json TEXT NOT NULL DEFAULT '[]',
  PRIMARY KEY (tenant_id, id)
);

CREATE TABLE tiktokshop_sku_stocks (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  external_sku_id TEXT NOT NULL,
  remote_quantity BIGINT NOT NULL DEFAULT 0 CHECK(remote_quantity >= 0),
  remote_price_vnd BIGINT CHECK(remote_price_vnd IS NULL OR remote_price_vnd >= 0),
  warehouse_breakdown_json TEXT NOT NULL DEFAULT '[]',
  synced_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,product_id,external_sku_id)
);

CREATE TABLE tiktokshop_inventory_policies (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  sync_mode TEXT NOT NULL DEFAULT 'warehouse_master'
    CHECK(sync_mode IN ('mirror','warehouse_master')),
  default_warehouse_id TEXT,
  safety_buffer BIGINT NOT NULL DEFAULT 0 CHECK(safety_buffer >= 0),
  allocation_percent BIGINT NOT NULL DEFAULT 100
    CHECK(allocation_percent BETWEEN 1 AND 100),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id)
);

CREATE TABLE reservations (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  warehouse_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  quantity BIGINT NOT NULL CHECK(quantity>0),
  quantity_remaining BIGINT NOT NULL CHECK(quantity_remaining>=0),
  consumed_quantity BIGINT NOT NULL DEFAULT 0 CHECK(consumed_quantity>=0),
  released_quantity BIGINT NOT NULL DEFAULT 0 CHECK(released_quantity>=0),
  reference TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('active','partial','consumed','released','expired')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  released_at TEXT,
  consumed_at TEXT,
  created_by TEXT NOT NULL,
  CHECK(quantity_remaining+consumed_quantity+released_quantity=quantity),
  CHECK(
    (status='active' AND quantity_remaining=quantity AND consumed_quantity=0 AND released_quantity=0) OR
    (status='partial' AND quantity_remaining>0 AND consumed_quantity>0 AND released_quantity=0) OR
    (status='consumed' AND quantity_remaining=0 AND released_quantity=0) OR
    (status IN ('released','expired') AND quantity_remaining=0 AND released_quantity>0)
  ),
  PRIMARY KEY(tenant_id,id)
);

CREATE TABLE reservation_allocations (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  document_line_id TEXT NOT NULL,
  reservation_id TEXT NOT NULL,
  quantity BIGINT NOT NULL CHECK(quantity>0),
  consumed_at TEXT,
  PRIMARY KEY(tenant_id,document_line_id,reservation_id)
);

CREATE TABLE sales_order_line_reservations (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  sales_order_line_id TEXT NOT NULL,
  reservation_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,sales_order_line_id,reservation_id),
  UNIQUE(tenant_id,reservation_id)
);
