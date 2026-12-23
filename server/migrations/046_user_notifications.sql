CREATE TABLE user_notifications (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('import_approval', 'inventory_alert', 'warranty_alert', 'channel_sync_error', 'order_urgent', 'order_new', 'inbox_message', 'inventory_activity', 'team_task')),
  priority TEXT NOT NULL CHECK(priority IN ('important','normal')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  body_en TEXT,
  thumbnail_url TEXT,
  target_url TEXT,
  entity_type TEXT,
  entity_id TEXT,
  is_read INTEGER NOT NULL DEFAULT 0 CHECK(is_read IN (0,1)),
  is_hidden INTEGER NOT NULL DEFAULT 0 CHECK(is_hidden IN (0,1)),
  created_at TEXT NOT NULL,
  read_at TEXT,
  resolved_at TEXT,
  PRIMARY KEY(tenant_id,id),
  FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);
CREATE INDEX idx_user_notifications_feed ON user_notifications(tenant_id,user_id,is_hidden,created_at DESC);
CREATE UNIQUE INDEX idx_user_notifications_entity ON user_notifications(tenant_id,user_id,category,entity_type,entity_id) WHERE resolved_at IS NULL;

CREATE TABLE user_notification_preferences (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('import_approval', 'inventory_alert', 'warranty_alert', 'channel_sync_error', 'order_urgent', 'order_new', 'inbox_message', 'inventory_activity', 'team_task')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,user_id,category),
  FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);

-- Only the provider-supplied expiry is needed for polling. Never copy credentials.
CREATE TABLE notification_channel_expiries (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  channel TEXT NOT NULL CHECK(channel IN ('tiktok','messenger')),
  account_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,channel,account_id)
);
