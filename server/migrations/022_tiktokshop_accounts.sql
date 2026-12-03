CREATE TABLE tiktokshop_accounts (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  shop_id TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  nonce TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  account_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, shop_id)
);

CREATE INDEX idx_tiktokshop_accounts_tenant_name
  ON tiktokshop_accounts(tenant_id, account_name COLLATE NOCASE);
