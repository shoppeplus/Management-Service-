CREATE TABLE product_categories (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  parent_id TEXT,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  english_name TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, code),
  FOREIGN KEY (tenant_id, parent_id) REFERENCES product_categories(tenant_id, id) ON DELETE RESTRICT
);

ALTER TABLE inventory_skus ADD COLUMN sub_category TEXT NOT NULL DEFAULT '';
ALTER TABLE inventory_skus ADD COLUMN fulfillment_mode TEXT NOT NULL DEFAULT 'stocked'
  CHECK(fulfillment_mode IN ('stocked', 'bundle', 'preorder', 'gift'));

CREATE TABLE sku_bundle_components (
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  bundle_sku_id TEXT NOT NULL,
  component_sku_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(typeof(quantity) = 'integer' AND quantity BETWEEN 1 AND 9007199254740991),
  PRIMARY KEY (tenant_id, bundle_sku_id, component_sku_id),
  CHECK(bundle_sku_id != component_sku_id),
  FOREIGN KEY (tenant_id, bundle_sku_id) REFERENCES inventory_skus(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, component_sku_id) REFERENCES inventory_skus(tenant_id, id) ON DELETE RESTRICT
);

CREATE INDEX idx_bundle_component ON sku_bundle_components(tenant_id, component_sku_id);
