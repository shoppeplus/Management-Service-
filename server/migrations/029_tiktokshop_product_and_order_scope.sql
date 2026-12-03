CREATE TABLE tiktokshop_shop_registry (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  first_connected_at TEXT NOT NULL,
  last_connected_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id)
);

INSERT INTO tiktokshop_shop_registry(
  tenant_id,shop_id,shop_name,first_connected_at,last_connected_at
)
SELECT tenant_id,shop_id,account_name,created_at,updated_at
FROM tiktokshop_accounts;

INSERT OR IGNORE INTO tiktokshop_shop_registry(
  tenant_id,shop_id,shop_name,first_connected_at,last_connected_at
)
SELECT tenant_id,shop_id,shop_id,MIN(created_at),MAX(updated_at)
FROM conversations
WHERE channel='tiktok' AND shop_id IS NOT NULL
GROUP BY tenant_id,shop_id;

CREATE TABLE tiktokshop_product_assignments (
  tenant_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,sku_id),
  FOREIGN KEY (tenant_id,shop_id)
    REFERENCES tiktokshop_shop_registry(tenant_id,shop_id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id,sku_id)
    REFERENCES inventory_skus(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,assigned_by)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);

CREATE INDEX idx_tiktokshop_products_tenant_sku
  ON tiktokshop_product_assignments(tenant_id,sku_id);

CREATE TABLE sales_order_shop_sources (
  tenant_id TEXT NOT NULL,
  sales_order_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,sales_order_id),
  FOREIGN KEY (tenant_id,sales_order_id)
    REFERENCES sales_order_contexts(tenant_id,sales_order_id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id,shop_id)
    REFERENCES tiktokshop_shop_registry(tenant_id,shop_id) ON DELETE RESTRICT
);

CREATE INDEX idx_sales_order_shop_sources_tenant_shop
  ON sales_order_shop_sources(tenant_id,shop_id);

INSERT INTO sales_order_shop_sources(tenant_id,sales_order_id,shop_id,created_at)
SELECT c.tenant_id,c.sales_order_id,conversation.shop_id,c.created_at
FROM sales_order_contexts c
JOIN conversations conversation
  ON conversation.tenant_id=c.tenant_id AND conversation.id=c.conversation_id
JOIN tiktokshop_shop_registry registry
  ON registry.tenant_id=conversation.tenant_id AND registry.shop_id=conversation.shop_id
WHERE conversation.channel='tiktok' AND conversation.shop_id IS NOT NULL;
