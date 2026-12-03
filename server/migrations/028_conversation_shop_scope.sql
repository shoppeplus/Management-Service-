ALTER TABLE conversations ADD COLUMN shop_id TEXT;

CREATE INDEX idx_conversations_tenant_shop
  ON conversations(tenant_id,shop_id);
