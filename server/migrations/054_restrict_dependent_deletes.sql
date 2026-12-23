PRAGMA foreign_keys = OFF;
-- Rebuild without implicit child deletion. The runner checks all foreign keys before commit.
PRAGMA legacy_alter_table = ON;

CREATE TABLE next_integration_credentials (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL CHECK(provider IN ('gemini','serpapi','telegram','shopee','lazada','tiktok','tiktokshop')),
  ciphertext TEXT NOT NULL,
  nonce TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  account_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,provider)
);
INSERT INTO next_integration_credentials(rowid,tenant_id,provider,ciphertext,nonce,auth_tag,account_name,created_at,updated_at)
  SELECT rowid,tenant_id,provider,ciphertext,nonce,auth_tag,account_name,created_at,updated_at FROM integration_credentials WHERE tenant_id IS NOT NULL;
DROP TABLE integration_credentials;
ALTER TABLE next_integration_credentials RENAME TO integration_credentials;

CREATE TABLE next_tiktokshop_accounts (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  nonce TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  account_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, shop_id)
);
INSERT INTO next_tiktokshop_accounts(rowid,tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at)
  SELECT rowid,tenant_id,shop_id,ciphertext,nonce,auth_tag,account_name,created_at,updated_at FROM tiktokshop_accounts WHERE tenant_id IS NOT NULL;
DROP TABLE tiktokshop_accounts;
ALTER TABLE next_tiktokshop_accounts RENAME TO tiktokshop_accounts;
CREATE INDEX idx_tiktokshop_accounts_tenant_name
  ON tiktokshop_accounts(tenant_id, account_name COLLATE NOCASE);

CREATE TABLE next_tiktokshop_account_categories (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  category TEXT NOT NULL COLLATE NOCASE,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,category),
  FOREIGN KEY (tenant_id,shop_id)
    REFERENCES tiktokshop_accounts(tenant_id,shop_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,assigned_by)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  CHECK(length(trim(category)) > 0)
);
INSERT INTO next_tiktokshop_account_categories(rowid,tenant_id,shop_id,category,assigned_by,created_at)
  SELECT rowid,tenant_id,shop_id,category,assigned_by,created_at FROM tiktokshop_account_categories WHERE tenant_id IS NOT NULL;
DROP TABLE tiktokshop_account_categories;
ALTER TABLE next_tiktokshop_account_categories RENAME TO tiktokshop_account_categories;
CREATE INDEX idx_tiktokshop_categories_tenant_category
  ON tiktokshop_account_categories(tenant_id,category COLLATE NOCASE);

CREATE TABLE next_tiktokshop_user_assignments (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,user_id),
  FOREIGN KEY (tenant_id,shop_id)
    REFERENCES tiktokshop_accounts(tenant_id,shop_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,user_id)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,assigned_by)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);
INSERT INTO next_tiktokshop_user_assignments(rowid,tenant_id,shop_id,user_id,assigned_by,created_at)
  SELECT rowid,tenant_id,shop_id,user_id,assigned_by,created_at FROM tiktokshop_user_assignments WHERE tenant_id IS NOT NULL;
DROP TABLE tiktokshop_user_assignments;
ALTER TABLE next_tiktokshop_user_assignments RENAME TO tiktokshop_user_assignments;
CREATE INDEX idx_tiktokshop_assignments_tenant_user
  ON tiktokshop_user_assignments(tenant_id,user_id);

CREATE TABLE next_tiktokshop_shop_registry (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  first_connected_at TEXT NOT NULL,
  last_connected_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id)
);
INSERT INTO next_tiktokshop_shop_registry(rowid,tenant_id,shop_id,shop_name,first_connected_at,last_connected_at)
  SELECT rowid,tenant_id,shop_id,shop_name,first_connected_at,last_connected_at FROM tiktokshop_shop_registry WHERE tenant_id IS NOT NULL;
DROP TABLE tiktokshop_shop_registry;
ALTER TABLE next_tiktokshop_shop_registry RENAME TO tiktokshop_shop_registry;

CREATE TABLE next_tiktokshop_product_assignments (
  tenant_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,sku_id),
  FOREIGN KEY (tenant_id,shop_id)
    REFERENCES tiktokshop_shop_registry(tenant_id,shop_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,sku_id)
    REFERENCES inventory_skus(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,assigned_by)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);
INSERT INTO next_tiktokshop_product_assignments(rowid,tenant_id,shop_id,sku_id,assigned_by,created_at)
  SELECT rowid,tenant_id,shop_id,sku_id,assigned_by,created_at FROM tiktokshop_product_assignments WHERE tenant_id IS NOT NULL;
DROP TABLE tiktokshop_product_assignments;
ALTER TABLE next_tiktokshop_product_assignments RENAME TO tiktokshop_product_assignments;
CREATE INDEX idx_tiktokshop_products_tenant_sku
  ON tiktokshop_product_assignments(tenant_id,sku_id);

CREATE TABLE next_sales_order_shop_sources (
  tenant_id TEXT NOT NULL,
  sales_order_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,sales_order_id),
  FOREIGN KEY (tenant_id,sales_order_id)
    REFERENCES sales_order_contexts(tenant_id,sales_order_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,shop_id)
    REFERENCES tiktokshop_shop_registry(tenant_id,shop_id) ON DELETE RESTRICT
);
INSERT INTO next_sales_order_shop_sources(rowid,tenant_id,sales_order_id,shop_id,created_at)
  SELECT rowid,tenant_id,sales_order_id,shop_id,created_at FROM sales_order_shop_sources WHERE tenant_id IS NOT NULL;
DROP TABLE sales_order_shop_sources;
ALTER TABLE next_sales_order_shop_sources RENAME TO sales_order_shop_sources;
CREATE INDEX idx_sales_order_shop_sources_tenant_shop
  ON sales_order_shop_sources(tenant_id,shop_id);

CREATE TABLE next_tiktokshop_catalog_products (
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  shop_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN (
    'ACTIVATE','DEACTIVATE','SELLER_DEACTIVATED','FREEZE','DELETED','DRAFT','UNKNOWN'
  )),
  remote_updated_at INTEGER,
  last_seen_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,product_id),
  FOREIGN KEY (tenant_id,shop_id)
    REFERENCES tiktokshop_shop_registry(tenant_id,shop_id) ON DELETE RESTRICT
);
INSERT INTO next_tiktokshop_catalog_products(rowid,tenant_id,shop_id,product_id,title,status,remote_updated_at,last_seen_at)
  SELECT rowid,tenant_id,shop_id,product_id,title,status,remote_updated_at,last_seen_at FROM tiktokshop_catalog_products WHERE tenant_id IS NOT NULL;
DROP TABLE tiktokshop_catalog_products;
ALTER TABLE next_tiktokshop_catalog_products RENAME TO tiktokshop_catalog_products;
CREATE INDEX idx_tiktokshop_catalog_products_tenant_shop_status
  ON tiktokshop_catalog_products(tenant_id,shop_id,status);

CREATE TABLE next_tiktokshop_catalog_skus (
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  shop_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  external_sku_id TEXT NOT NULL,
  seller_sku TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK(status IN (
    'ACTIVATE','DEACTIVATE','SELLER_DEACTIVATED','FREEZE','DELETED','DRAFT','UNKNOWN'
  )),
  internal_sku_id TEXT,
  last_seen_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,product_id,external_sku_id),
  FOREIGN KEY (tenant_id,shop_id,product_id)
    REFERENCES tiktokshop_catalog_products(tenant_id,shop_id,product_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,internal_sku_id)
    REFERENCES inventory_skus(tenant_id,id) ON DELETE RESTRICT
);
INSERT INTO next_tiktokshop_catalog_skus(rowid,tenant_id,shop_id,product_id,external_sku_id,seller_sku,status,internal_sku_id,last_seen_at)
  SELECT rowid,tenant_id,shop_id,product_id,external_sku_id,seller_sku,status,internal_sku_id,last_seen_at FROM tiktokshop_catalog_skus WHERE tenant_id IS NOT NULL;
DROP TABLE tiktokshop_catalog_skus;
ALTER TABLE next_tiktokshop_catalog_skus RENAME TO tiktokshop_catalog_skus;
CREATE UNIQUE INDEX idx_tiktokshop_catalog_skus_tenant_shop_internal
  ON tiktokshop_catalog_skus(tenant_id,shop_id,internal_sku_id)
  WHERE internal_sku_id IS NOT NULL;
CREATE INDEX idx_tiktokshop_catalog_skus_tenant_shop_seller_sku
  ON tiktokshop_catalog_skus(tenant_id,shop_id,seller_sku COLLATE NOCASE);

CREATE TABLE next_tiktokshop_sync_state (
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  shop_id TEXT NOT NULL,
  resource TEXT NOT NULL CHECK(resource IN ('products','orders')),
  last_synced_at TEXT NOT NULL,
  cursor_time INTEGER,
  PRIMARY KEY (tenant_id,shop_id,resource),
  FOREIGN KEY (tenant_id,shop_id)
    REFERENCES tiktokshop_shop_registry(tenant_id,shop_id) ON DELETE RESTRICT
);
INSERT INTO next_tiktokshop_sync_state(rowid,tenant_id,shop_id,resource,last_synced_at,cursor_time)
  SELECT rowid,tenant_id,shop_id,resource,last_synced_at,cursor_time FROM tiktokshop_sync_state WHERE tenant_id IS NOT NULL;
DROP TABLE tiktokshop_sync_state;
ALTER TABLE next_tiktokshop_sync_state RENAME TO tiktokshop_sync_state;

CREATE TABLE next_facebook_pages (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  page_id TEXT NOT NULL,
  account_name TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  nonce TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  webhook_subscribed INTEGER NOT NULL DEFAULT 0 CHECK(webhook_subscribed IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,page_id)
);
INSERT INTO next_facebook_pages(rowid,tenant_id,page_id,account_name,ciphertext,nonce,auth_tag,webhook_subscribed,created_at,updated_at)
  SELECT rowid,tenant_id,page_id,account_name,ciphertext,nonce,auth_tag,webhook_subscribed,created_at,updated_at FROM facebook_pages WHERE tenant_id IS NOT NULL;
DROP TABLE facebook_pages;
ALTER TABLE next_facebook_pages RENAME TO facebook_pages;
CREATE INDEX idx_facebook_pages_tenant_name
  ON facebook_pages(tenant_id,account_name COLLATE NOCASE);

CREATE TABLE next_sku_bundle_components (
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  bundle_sku_id TEXT NOT NULL,
  component_sku_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(typeof(quantity) = 'integer' AND quantity BETWEEN 1 AND 9007199254740991),
  PRIMARY KEY (tenant_id, bundle_sku_id, component_sku_id),
  CHECK(bundle_sku_id != component_sku_id),
  FOREIGN KEY (tenant_id, bundle_sku_id) REFERENCES inventory_skus(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, component_sku_id) REFERENCES inventory_skus(tenant_id, id) ON DELETE RESTRICT
);
INSERT INTO next_sku_bundle_components(rowid,tenant_id,bundle_sku_id,component_sku_id,quantity)
  SELECT rowid,tenant_id,bundle_sku_id,component_sku_id,quantity FROM sku_bundle_components WHERE tenant_id IS NOT NULL;
DROP TABLE sku_bundle_components;
ALTER TABLE next_sku_bundle_components RENAME TO sku_bundle_components;
CREATE INDEX idx_bundle_component ON sku_bundle_components(tenant_id, component_sku_id);

CREATE TABLE next_inventory_import_batch_rows (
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
    REFERENCES inventory_import_batches(tenant_id, id) ON DELETE RESTRICT
);
INSERT INTO next_inventory_import_batch_rows(rowid,id,tenant_id,batch_id,row_number,sku,payload_json,severity,warnings_json)
  SELECT rowid,id,tenant_id,batch_id,row_number,sku,payload_json,severity,warnings_json FROM inventory_import_batch_rows WHERE tenant_id IS NOT NULL;
DROP TABLE inventory_import_batch_rows;
ALTER TABLE next_inventory_import_batch_rows RENAME TO inventory_import_batch_rows;
CREATE INDEX idx_inventory_import_batch_rows_batch
  ON inventory_import_batch_rows(tenant_id, batch_id, row_number);

CREATE TABLE next_tiktokshop_sku_stocks (
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  shop_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  external_sku_id TEXT NOT NULL,
  remote_quantity INTEGER NOT NULL DEFAULT 0 CHECK(remote_quantity >= 0),
  remote_price_vnd INTEGER CHECK(remote_price_vnd IS NULL OR remote_price_vnd >= 0),
  warehouse_breakdown_json TEXT NOT NULL DEFAULT '[]',
  synced_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,product_id,external_sku_id),
  FOREIGN KEY (tenant_id,shop_id,product_id,external_sku_id)
    REFERENCES tiktokshop_catalog_skus(tenant_id,shop_id,product_id,external_sku_id)
    ON DELETE RESTRICT
);
INSERT INTO next_tiktokshop_sku_stocks(rowid,tenant_id,shop_id,product_id,external_sku_id,remote_quantity,remote_price_vnd,warehouse_breakdown_json,synced_at)
  SELECT rowid,tenant_id,shop_id,product_id,external_sku_id,remote_quantity,remote_price_vnd,warehouse_breakdown_json,synced_at FROM tiktokshop_sku_stocks WHERE tenant_id IS NOT NULL;
DROP TABLE tiktokshop_sku_stocks;
ALTER TABLE next_tiktokshop_sku_stocks RENAME TO tiktokshop_sku_stocks;
CREATE INDEX idx_tiktokshop_sku_stocks_tenant_shop_synced
  ON tiktokshop_sku_stocks(tenant_id,shop_id,synced_at);

CREATE TABLE next_tiktokshop_inventory_policies (
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  shop_id TEXT NOT NULL,
  sync_mode TEXT NOT NULL DEFAULT 'warehouse_master'
    CHECK(sync_mode IN ('mirror','warehouse_master')),
  default_warehouse_id TEXT,
  safety_buffer INTEGER NOT NULL DEFAULT 0 CHECK(safety_buffer >= 0),
  allocation_percent INTEGER NOT NULL DEFAULT 100
    CHECK(allocation_percent BETWEEN 1 AND 100),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id),
  FOREIGN KEY (tenant_id,shop_id)
    REFERENCES tiktokshop_shop_registry(tenant_id,shop_id) ON DELETE RESTRICT
);
INSERT INTO next_tiktokshop_inventory_policies(rowid,tenant_id,shop_id,sync_mode,default_warehouse_id,safety_buffer,allocation_percent,updated_at)
  SELECT rowid,tenant_id,shop_id,sync_mode,default_warehouse_id,safety_buffer,allocation_percent,updated_at FROM tiktokshop_inventory_policies WHERE tenant_id IS NOT NULL;
DROP TABLE tiktokshop_inventory_policies;
ALTER TABLE next_tiktokshop_inventory_policies RENAME TO tiktokshop_inventory_policies;

PRAGMA legacy_alter_table = OFF;
