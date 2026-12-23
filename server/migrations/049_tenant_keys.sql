PRAGMA foreign_keys = OFF;
-- Existing triggers refer to users during the table swap. The runner checks every FK before commit.
PRAGMA legacy_alter_table = ON;

CREATE TABLE next_users (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('owner','admin','manager','accountant','staff','receiver','issuer','counter','approver','viewer')),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  last_activity_at TEXT, status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive','locked')), locked_until TEXT, failed_login_count INTEGER NOT NULL DEFAULT 0 CHECK(failed_login_count >= 0), created_by TEXT, updated_at TEXT,
  PRIMARY KEY(tenant_id,id)
);
INSERT INTO next_users(rowid,id,tenant_id,name,role,active,last_activity_at,status,locked_until,failed_login_count,created_by,updated_at)
  SELECT rowid,* FROM users WHERE tenant_id IS NOT NULL;
DROP TABLE users;
ALTER TABLE next_users RENAME TO users;

CREATE TABLE next_account_credentials (
  user_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,user_id),
  FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id)
);
INSERT INTO next_account_credentials(rowid,user_id,tenant_id,email,password_hash,created_at,updated_at)
  SELECT rowid,* FROM account_credentials WHERE tenant_id IS NOT NULL;
DROP TABLE account_credentials;
ALTER TABLE next_account_credentials RENAME TO account_credentials;

CREATE TABLE next_facebook_oauth_states (
  state_hash TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  nonce TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);
INSERT INTO next_facebook_oauth_states(rowid,state_hash,tenant_id,user_id,ciphertext,nonce,auth_tag,expires_at,created_at)
  SELECT rowid,* FROM facebook_oauth_states WHERE tenant_id IS NOT NULL;
DROP TABLE facebook_oauth_states;
ALTER TABLE next_facebook_oauth_states RENAME TO facebook_oauth_states;

CREATE TABLE next_tiktok_oauth_states (
  state_hash TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL CHECK(provider IN ('tiktok','tiktokshop')),
  ciphertext TEXT NOT NULL,
  nonce TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);
INSERT INTO next_tiktok_oauth_states(rowid,state_hash,tenant_id,user_id,provider,ciphertext,nonce,auth_tag,expires_at,created_at)
  SELECT rowid,* FROM tiktok_oauth_states WHERE tenant_id IS NOT NULL;
DROP TABLE tiktok_oauth_states;
ALTER TABLE next_tiktok_oauth_states RENAME TO tiktok_oauth_states;

CREATE TABLE next_channel_connections (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  channel TEXT NOT NULL CHECK(channel IN (
    'shopee','lazada','tiktok','zalo','whatsapp','instagram',
    'messenger','telegram','livechat','email'
  )),
  account_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN (
    'connected','disconnected','expired','error','unavailable'
  )),
  last_synced_at TEXT,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, provider_cursor INTEGER NOT NULL DEFAULT -1, telegram_bot_id INTEGER
  CHECK(telegram_bot_id IS NULL OR (channel='telegram' AND telegram_bot_id > 0)),
  PRIMARY KEY(tenant_id,id)
);
INSERT INTO next_channel_connections(rowid,id,tenant_id,channel,account_name,status,last_synced_at,detail,created_at,updated_at,provider_cursor,telegram_bot_id)
  SELECT rowid,* FROM channel_connections WHERE tenant_id IS NOT NULL;
DROP TABLE channel_connections;
ALTER TABLE next_channel_connections RENAME TO channel_connections;
CREATE UNIQUE INDEX telegram_bot_per_tenant
  ON channel_connections(tenant_id,telegram_bot_id);
CREATE UNIQUE INDEX connected_telegram_bot_owner
  ON channel_connections(telegram_bot_id)
  WHERE telegram_bot_id IS NOT NULL AND status='connected';

CREATE TABLE next_stock_count_lines (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  count_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  expected_quantity INTEGER NOT NULL CHECK(expected_quantity >= 0),
  counted_quantity INTEGER CHECK(counted_quantity >= 0), unit_cost INTEGER CHECK(unit_cost >= 0),
  UNIQUE(tenant_id,count_id,sku_id,location_id),
  PRIMARY KEY(tenant_id,id),
  FOREIGN KEY(tenant_id,count_id) REFERENCES stock_counts(tenant_id,id),
  FOREIGN KEY(tenant_id,sku_id) REFERENCES inventory_skus(tenant_id,id),
  FOREIGN KEY(tenant_id,location_id) REFERENCES locations(tenant_id,id)
);
INSERT INTO next_stock_count_lines(rowid,id,tenant_id,count_id,sku_id,location_id,expected_quantity,counted_quantity,unit_cost)
  SELECT rowid,* FROM stock_count_lines WHERE tenant_id IS NOT NULL;
DROP TABLE stock_count_lines;
ALTER TABLE next_stock_count_lines RENAME TO stock_count_lines;

PRAGMA legacy_alter_table = OFF;
