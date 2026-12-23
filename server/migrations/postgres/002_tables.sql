CREATE TABLE sales_order_lines (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  sales_order_id TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  sku_snapshot TEXT NOT NULL,
  name_snapshot TEXT NOT NULL,
  quantity BIGINT NOT NULL CHECK(quantity>0),
  unit_price BIGINT NOT NULL CHECK(unit_price>=0),
  location_id TEXT NOT NULL, shortage_quantity BIGINT NOT NULL DEFAULT 0 CHECK(shortage_quantity>=0), customer_warranty_months BIGINT
  CHECK(customer_warranty_months IS NULL OR (customer_warranty_months >= 0 AND customer_warranty_months <= 1200)), customer_warranty_started_at TEXT, customer_warranty_ends_at TEXT, customer_warranty_status TEXT NOT NULL DEFAULT 'reconciliation_required'
  CHECK(customer_warranty_status IN ('not_applicable','pending_delivery','active','reconciliation_required','expired')),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,sales_order_id,sku_id)
);

CREATE TABLE sales_order_returns (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  sales_order_id TEXT NOT NULL,
  document_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,document_id)
);

CREATE TABLE sales_order_return_lines (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  return_document_id TEXT NOT NULL,
  sales_order_line_id TEXT NOT NULL,
  quantity BIGINT NOT NULL CHECK(quantity>0),
  PRIMARY KEY(tenant_id,return_document_id,sales_order_line_id)
);

CREATE TABLE account_credentials (
  user_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  email TEXT NOT NULL UNIQUE CHECK(email=lower(email)),
  PRIMARY KEY(tenant_id,user_id),
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE login_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT,
  user_id TEXT,
  email_hash TEXT NOT NULL,
  succeeded BIGINT NOT NULL CHECK(succeeded IN (0,1)),
  remote_address TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE user_permission_overrides (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL,
  permission TEXT NOT NULL,
  granted BIGINT NOT NULL CHECK(granted IN (0,1)),
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,user_id,permission)
);

CREATE TABLE customers (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  phone_normalized TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  membership TEXT NOT NULL DEFAULT 'Standard'
    CHECK(membership IN ('Standard','Silver','Gold','Platinum')),
  location TEXT NOT NULL DEFAULT '',
  avatar_color TEXT NOT NULL DEFAULT '#dedcf5',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, metadata_json TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY(tenant_id,id)
);

CREATE TABLE teams (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  active BIGINT NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,name)
);

CREATE TABLE team_members (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  team_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,team_id,user_id)
);

CREATE TABLE channel_connections (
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
  updated_at TEXT NOT NULL, provider_cursor BIGINT NOT NULL DEFAULT -1, telegram_bot_id BIGINT
  CHECK(telegram_bot_id IS NULL OR (channel='telegram' AND telegram_bot_id > 0)),
  PRIMARY KEY(tenant_id,id)
);

CREATE TABLE conversations (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  customer_id TEXT NOT NULL,
  channel TEXT NOT NULL CHECK(channel IN (
    'shopee','lazada','tiktok','zalo','whatsapp','instagram',
    'messenger','telegram','livechat','email'
  )),
  connection_id TEXT,
  external_id TEXT,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK(status IN ('open','pending','resolved','closed')),
  priority TEXT NOT NULL DEFAULT 'normal'
    CHECK(priority IN ('low','normal','high','urgent')),
  assignee_id TEXT,
  team_id TEXT,
  subject TEXT NOT NULL,
  unread BIGINT NOT NULL DEFAULT 0 CHECK(unread>=0),
  last_message_at TEXT NOT NULL,
  due_at TEXT NOT NULL,
  source_url TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  mentioned BIGINT NOT NULL DEFAULT 0 CHECK(mentioned IN (0,1)),
  bot BIGINT NOT NULL DEFAULT 0 CHECK(bot IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, shop_id TEXT,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,channel,external_id)
);

CREATE TABLE messages (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  conversation_id TEXT NOT NULL,
  external_id TEXT,
  type TEXT NOT NULL CHECK(type IN ('incoming','outgoing','note')),
  text TEXT NOT NULL DEFAULT '',
  sent_at TEXT NOT NULL,
  delivery TEXT NOT NULL DEFAULT 'sent' CHECK(delivery IN ('sent','delivered','read')),
  author_name TEXT,
  attachments_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL, origin TEXT NOT NULL DEFAULT 'human'
  CHECK(origin IN ('human','ai')), delivery_status TEXT NOT NULL DEFAULT 'sent'
  CHECK(delivery_status IN ('pending','sent','failed')),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,conversation_id,external_id)
);

CREATE TABLE customer_notes (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  customer_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id)
);

CREATE TABLE sales_order_contexts (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  sales_order_id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  conversation_id TEXT,
  client_request_id TEXT,
  client_request_hash TEXT,
  payment_method TEXT NOT NULL CHECK(payment_method IN ('cod','bank_transfer')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK(payment_status IN ('unpaid','paid','refunded')),
  fulfillment_status TEXT NOT NULL DEFAULT 'draft'
    CHECK(fulfillment_status IN (
      'draft','confirmed','packing','shipped','delivered','cancelled','returned'
    )),
  discount BIGINT NOT NULL DEFAULT 0 CHECK(discount>=0),
  shipping_fee BIGINT NOT NULL DEFAULT 0 CHECK(shipping_fee>=0),
  recipient_name TEXT NOT NULL,
  recipient_phone TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,sales_order_id),
  UNIQUE(tenant_id,client_request_id)
);

CREATE TABLE shipments (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  sales_order_id TEXT NOT NULL,
  carrier_id TEXT NOT NULL,
  carrier_name TEXT NOT NULL,
  tracking_number TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ready'
    CHECK(status IN ('ready','in_transit','delivered','exception','returned','cancelled')),
  estimated_delivery_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id)
);

CREATE TABLE shipment_events (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shipment_id TEXT NOT NULL,
  status TEXT NOT NULL
    CHECK(status IN ('ready','in_transit','delivered','exception','returned','cancelled')),
  description TEXT NOT NULL,
  created_at TEXT NOT NULL, actual_delivered_at TEXT,
  PRIMARY KEY(tenant_id,id)
);

CREATE TABLE tickets (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  number TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  sales_order_id TEXT,
  conversation_id TEXT,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('delivery','return','payment','product','other')),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK(status IN ('open','in_progress','waiting','resolved','closed')),
  priority TEXT NOT NULL DEFAULT 'normal'
    CHECK(priority IN ('low','normal','high','urgent')),
  assignee_id TEXT,
  due_at TEXT NOT NULL,
  resolution TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  resolved_at TEXT,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,number)
);

CREATE TABLE ticket_comments (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  ticket_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id)
);

CREATE TABLE market_research_runs (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  requested_by TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  industry TEXT NOT NULL,
  market TEXT NOT NULL,
  question TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('running','completed','failed')),
  model TEXT NOT NULL,
  sources_json TEXT NOT NULL DEFAULT '[]',
  analysis_json TEXT,
  error_code TEXT,
  created_at TEXT NOT NULL,
  finished_at TEXT,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,idempotency_key)
);
