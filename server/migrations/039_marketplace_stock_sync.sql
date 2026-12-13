CREATE TABLE tiktokshop_sku_stocks (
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
    ON DELETE CASCADE
);

CREATE INDEX idx_tiktokshop_sku_stocks_tenant_shop_synced
  ON tiktokshop_sku_stocks(tenant_id,shop_id,synced_at);

CREATE TABLE tiktokshop_inventory_policies (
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
    REFERENCES tiktokshop_shop_registry(tenant_id,shop_id) ON DELETE CASCADE
);
