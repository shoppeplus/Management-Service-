CREATE TABLE tiktokshop_account_categories (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  shop_id TEXT NOT NULL,
  category TEXT NOT NULL COLLATE NOCASE,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,category),
  FOREIGN KEY (tenant_id,shop_id)
    REFERENCES tiktokshop_accounts(tenant_id,shop_id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id,assigned_by)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  CHECK(length(trim(category)) > 0)
);

CREATE INDEX idx_tiktokshop_categories_tenant_category
  ON tiktokshop_account_categories(tenant_id,category COLLATE NOCASE);

CREATE TABLE tiktokshop_user_assignments (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  shop_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,user_id),
  FOREIGN KEY (tenant_id,shop_id)
    REFERENCES tiktokshop_accounts(tenant_id,shop_id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id,user_id)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id,assigned_by)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);

CREATE INDEX idx_tiktokshop_assignments_tenant_user
  ON tiktokshop_user_assignments(tenant_id,user_id);
