CREATE TABLE tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  config_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE access_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE warehouses (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  active BIGINT NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,code)
);

CREATE TABLE locations (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  warehouse_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  is_default BIGINT NOT NULL DEFAULT 0 CHECK(is_default IN (0,1)),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,warehouse_id,id),
  UNIQUE(tenant_id,warehouse_id,code)
);

CREATE TABLE suppliers (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  active BIGINT NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,code)
);

CREATE TABLE inventory_skus (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  product_id TEXT,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT 'cái',
  serial_tracked BIGINT NOT NULL DEFAULT 0 CHECK(serial_tracked IN (0,1)),
  reorder_point BIGINT NOT NULL DEFAULT 5 CHECK(reorder_point >= 0),
  max_stock BIGINT NOT NULL DEFAULT 100 CHECK(max_stock >= 0),
  lead_time_days BIGINT NOT NULL DEFAULT 7 CHECK(lead_time_days >= 0),
  price BIGINT NOT NULL DEFAULT 0 CHECK(price >= 0),
  cost BIGINT NOT NULL DEFAULT 0 CHECK(cost >= 0),
  active BIGINT NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL, warranty_months BIGINT CHECK(warranty_months IS NULL OR (warranty_months>=0 AND warranty_months<=1200)), price_known BIGINT NOT NULL DEFAULT 0 CHECK(price_known IN (0,1)), sub_category TEXT NOT NULL DEFAULT '', fulfillment_mode TEXT NOT NULL DEFAULT 'stocked'
  CHECK(fulfillment_mode IN ('stocked', 'bundle', 'preorder', 'gift')),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,sku)
);

CREATE TABLE balances (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  warehouse_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  on_hand BIGINT NOT NULL DEFAULT 0 CHECK(on_hand >= 0),
  reserved BIGINT NOT NULL DEFAULT 0 CHECK(reserved >= 0 AND reserved <= on_hand),
  inventory_value BIGINT NOT NULL DEFAULT 0 CHECK(inventory_value >= 0),
  updated_at TEXT NOT NULL, damaged BIGINT NOT NULL DEFAULT 0 CHECK(damaged >= 0), warranty BIGINT NOT NULL DEFAULT 0 CHECK(warranty >= 0 AND damaged + warranty + reserved <= on_hand),
  PRIMARY KEY(tenant_id,warehouse_id,location_id,sku_id)
);

CREATE TABLE stock_documents (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  number TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('receipt','issue','transfer','adjustment')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','posted','in_transit','received','cancelled')),
  warehouse_id TEXT NOT NULL,
  target_warehouse_id TEXT,
  supplier_id TEXT,
  reference TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  approved_by TEXT,
  posted_by TEXT,
  created_at TEXT NOT NULL,
  approved_at TEXT,
  posted_at TEXT,
  received_at TEXT, return_to_stock BIGINT NOT NULL DEFAULT 0 CHECK(return_to_stock IN (0,1)),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,number)
);

CREATE TABLE stock_document_lines (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  document_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  target_location_id TEXT,
  quantity BIGINT NOT NULL CHECK(quantity != 0),
  unit_cost BIGINT NOT NULL CHECK(unit_cost >= 0),
  inventory_value BIGINT,
  serial_numbers_json TEXT NOT NULL DEFAULT '[]', supplier_warranty_ends_at TEXT,
  PRIMARY KEY(tenant_id,id)
);

CREATE TABLE serials (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  sku_id TEXT NOT NULL,
  serial_number TEXT NOT NULL,
  warehouse_id TEXT,
  location_id TEXT,
  status TEXT NOT NULL CHECK(status IN ('in_stock','in_transit','issued')),
  received_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, quality_status TEXT NOT NULL DEFAULT 'available' CHECK(quality_status IN ('available','damaged','warranty')), warranty_ends_at TEXT, supplier_warranty_ends_at TEXT,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,serial_number)
);

CREATE TABLE stock_counts (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  warehouse_id TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved')),
  ledger_sequence BIGINT NOT NULL,
  created_by TEXT NOT NULL,
  approved_by TEXT,
  created_at TEXT NOT NULL,
  approved_at TEXT,
  PRIMARY KEY(tenant_id,id)
);

CREATE TABLE stock_count_lines (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  count_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  expected_quantity BIGINT NOT NULL CHECK(expected_quantity >= 0),
  counted_quantity BIGINT CHECK(counted_quantity >= 0), unit_cost BIGINT CHECK(unit_cost >= 0),
  UNIQUE(tenant_id,count_id,sku_id,location_id),
  PRIMARY KEY(tenant_id,id)
);

CREATE TABLE audit_events (
  sequence BIGINT GENERATED BY DEFAULT AS IDENTITY,
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_id TEXT,
  details_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,sequence),
  UNIQUE(tenant_id,id)
);

CREATE TABLE idempotency_keys (
  tenant_id TEXT NOT NULL,
  key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  response_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,key)
);

CREATE TABLE ledger (
  sequence BIGINT GENERATED BY DEFAULT AS IDENTITY,
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  warehouse_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  document_id TEXT,
  count_id TEXT,
  kind TEXT NOT NULL,
  quantity BIGINT NOT NULL CHECK(quantity != 0 OR kind = 'quality_reclassify'),
  value_change BIGINT NOT NULL,
  on_hand_after BIGINT NOT NULL CHECK(on_hand_after >= 0),
  value_after BIGINT NOT NULL CHECK(value_after >= 0),
  actor_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  quality_from TEXT,
  quality_to TEXT,
  quality_quantity BIGINT,
  PRIMARY KEY(tenant_id,sequence),
  UNIQUE(tenant_id,id)
);

CREATE TABLE stock_document_returns (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  document_id TEXT NOT NULL,
  source_document_id TEXT NOT NULL,
  PRIMARY KEY(tenant_id,document_id)
);

CREATE TABLE purchase_orders (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  number TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  supplier_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','partial','received','cancelled')),
  reference TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  approved_by TEXT,
  created_at TEXT NOT NULL,
  approved_at TEXT,
  completed_at TEXT,
  cancelled_at TEXT, restock_request_id TEXT,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,number)
);

CREATE TABLE purchase_order_lines (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  purchase_order_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  line_number BIGINT NOT NULL CHECK(line_number>=1),
  quantity BIGINT NOT NULL CHECK(quantity>0),
  unit_cost BIGINT NOT NULL CHECK(unit_cost>=0),
  received_quantity BIGINT NOT NULL DEFAULT 0 CHECK(received_quantity>=0 AND received_quantity<=quantity),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,purchase_order_id,line_number),
  UNIQUE(tenant_id,purchase_order_id,sku_id,location_id)
);

CREATE TABLE purchase_order_receipts (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  purchase_order_id TEXT NOT NULL,
  document_id TEXT NOT NULL,
  PRIMARY KEY(tenant_id,document_id)
);

CREATE TABLE purchase_receipt_lines (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  document_line_id TEXT NOT NULL,
  purchase_order_line_id TEXT NOT NULL,
  PRIMARY KEY(tenant_id,document_line_id)
);

CREATE TABLE sales_orders (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  number TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  customer_reference TEXT NOT NULL,
  reference TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','confirmed','fulfilled','returned','cancelled')),
  fulfillment_document_id TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  confirmed_at TEXT,
  fulfilled_at TEXT,
  cancelled_at TEXT,
  returned_at TEXT, metadata_json TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,number)
);
