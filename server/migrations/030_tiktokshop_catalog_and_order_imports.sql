CREATE TABLE tiktokshop_catalog_products (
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
    REFERENCES tiktokshop_shop_registry(tenant_id,shop_id) ON DELETE CASCADE
);

CREATE INDEX idx_tiktokshop_catalog_products_tenant_shop_status
  ON tiktokshop_catalog_products(tenant_id,shop_id,status);

CREATE TABLE tiktokshop_catalog_skus (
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
    REFERENCES tiktokshop_catalog_products(tenant_id,shop_id,product_id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id,internal_sku_id)
    REFERENCES inventory_skus(tenant_id,id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX idx_tiktokshop_catalog_skus_tenant_shop_internal
  ON tiktokshop_catalog_skus(tenant_id,shop_id,internal_sku_id)
  WHERE internal_sku_id IS NOT NULL;

CREATE INDEX idx_tiktokshop_catalog_skus_tenant_shop_seller_sku
  ON tiktokshop_catalog_skus(tenant_id,shop_id,seller_sku COLLATE NOCASE);

CREATE TABLE tiktokshop_order_imports (
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  shop_id TEXT NOT NULL,
  external_order_id TEXT NOT NULL,
  sales_order_id TEXT NOT NULL,
  imported_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,external_order_id),
  UNIQUE (tenant_id,sales_order_id),
  FOREIGN KEY (tenant_id,shop_id)
    REFERENCES tiktokshop_shop_registry(tenant_id,shop_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,sales_order_id)
    REFERENCES sales_order_contexts(tenant_id,sales_order_id) ON DELETE RESTRICT
);

CREATE INDEX idx_tiktokshop_order_imports_tenant_order
  ON tiktokshop_order_imports(tenant_id,sales_order_id);

CREATE TABLE tiktokshop_sync_state (
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  shop_id TEXT NOT NULL,
  resource TEXT NOT NULL CHECK(resource IN ('products','orders')),
  last_synced_at TEXT NOT NULL,
  cursor_time INTEGER,
  PRIMARY KEY (tenant_id,shop_id,resource),
  FOREIGN KEY (tenant_id,shop_id)
    REFERENCES tiktokshop_shop_registry(tenant_id,shop_id) ON DELETE CASCADE
);
