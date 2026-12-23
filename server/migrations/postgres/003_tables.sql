CREATE TABLE accounting_accounts (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('asset','liability','equity','revenue','expense')),
  normal_balance TEXT NOT NULL CHECK(normal_balance IN ('debit','credit')),
  description TEXT NOT NULL DEFAULT '',
  is_system BIGINT NOT NULL DEFAULT 0 CHECK(is_system IN (0,1)),
  active BIGINT NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,code)
);

CREATE TABLE accounting_journals (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  number TEXT NOT NULL,
  entry_date TEXT NOT NULL CHECK(entry_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  memo TEXT NOT NULL,
  source_type TEXT CHECK(source_type IN (
    'sale','payment','refund','purchase','expense','tax_invoice','inventory','adjustment'
  )),
  source_reference TEXT NOT NULL DEFAULT '',
  currency_code TEXT NOT NULL DEFAULT 'VND' CHECK(currency_code='VND'),
  reversal_of_id TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,number),
  UNIQUE(tenant_id,reversal_of_id)
);

CREATE TABLE accounting_journal_lines (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  journal_id TEXT NOT NULL,
  line_number BIGINT NOT NULL CHECK(line_number>=1),
  account_id TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  debit_amount BIGINT NOT NULL DEFAULT 0 CHECK(debit_amount>=0),
  credit_amount BIGINT NOT NULL DEFAULT 0 CHECK(credit_amount>=0),
  counterparty_type TEXT CHECK(counterparty_type IN ('customer','supplier','employee','other')),
  counterparty_reference TEXT NOT NULL DEFAULT '',
  tax_code TEXT,
  tax_rate_basis_points BIGINT CHECK(tax_rate_basis_points IS NULL OR tax_rate_basis_points>=0),
  tax_amount BIGINT CHECK(tax_amount IS NULL OR tax_amount BETWEEN -9000000000000000 AND 9000000000000000),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,journal_id,line_number),
  CHECK((debit_amount>0 AND credit_amount=0) OR (credit_amount>0 AND debit_amount=0))
);

CREATE TABLE stock_restock_requests (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  number TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','cancelled')),
  source_reference TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  cancelled_at TEXT,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,number)
);

CREATE TABLE stock_restock_request_lines (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  request_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  line_number BIGINT NOT NULL CHECK(line_number>=1),
  requested_quantity BIGINT NOT NULL CHECK(requested_quantity>0),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,request_id,line_number),
  UNIQUE(tenant_id,request_id,sku_id)
);

CREATE TABLE users (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('owner','admin','manager','accountant','staff','receiver','issuer','counter','approver','viewer')),
  active BIGINT NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  last_activity_at TEXT, status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive','locked')), locked_until TEXT, failed_login_count BIGINT NOT NULL DEFAULT 0 CHECK(failed_login_count >= 0), created_by TEXT, updated_at TEXT,
  PRIMARY KEY(tenant_id,id)
);

CREATE TABLE integration_credentials (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL CHECK(provider IN ('gemini','serpapi','telegram','shopee','lazada','tiktok','tiktokshop')),
  ciphertext TEXT NOT NULL,
  nonce TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  account_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,provider)
);

CREATE TABLE tiktok_oauth_states (
  state_hash TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL CHECK(provider IN ('tiktok','tiktokshop')),
  ciphertext TEXT NOT NULL,
  nonce TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE user_assignments (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL,
  leader_id TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  CHECK(user_id <> leader_id),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,user_id)
);

CREATE TABLE user_product_scopes (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL,
  category TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  CHECK(length(trim(category)) > 0),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,user_id,category)
);

CREATE TABLE work_jobs (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  assignee_id TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','completed','failed')),
  report_note TEXT NOT NULL DEFAULT '',
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id)
);

CREATE TABLE tiktokshop_accounts (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  nonce TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  account_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, shop_id)
);

CREATE TABLE ai_inbox_jobs (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  conversation_id TEXT NOT NULL,
  source_message_id TEXT NOT NULL,
  due_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','processing','completed','escalated','suppressed','failed')),
  attempts BIGINT NOT NULL DEFAULT 0 CHECK(attempts >= 0),
  last_error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,source_message_id)
);

CREATE TABLE ai_inbox_escalations (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  job_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL,
  leader_id TEXT NOT NULL,
  member_id TEXT,
  status TEXT NOT NULL DEFAULT 'waiting_leader'
    CHECK(status IN ('waiting_leader','waiting_member','resolved','cancelled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,job_id)
);

CREATE TABLE ai_inbox_claims (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  conversation_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  claimed_at TEXT NOT NULL, reason TEXT NOT NULL DEFAULT 'human'
  CHECK(reason IN ('human','tag')),
  PRIMARY KEY(tenant_id,conversation_id)
);

CREATE TABLE ai_inbox_events (
  sequence BIGINT GENERATED BY DEFAULT AS IDENTITY,
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  conversation_id TEXT NOT NULL,
  job_id TEXT,
  actor_id TEXT,
  event TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,sequence),
  UNIQUE(tenant_id,id)
);

CREATE TABLE employee_plans (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  leader_id TEXT NOT NULL,
  parent_plan_id TEXT,
  period_type TEXT NOT NULL CHECK(period_type IN ('week','month')),
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  title TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK(length(trim(title)) BETWEEN 2 AND 160),
  CHECK(period_end >= period_start),
  CHECK(period_type = 'week' OR parent_plan_id IS NULL),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,leader_id,period_type,period_start)
);

CREATE TABLE employee_plan_jobs (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  plan_id TEXT NOT NULL,
  work_job_id TEXT NOT NULL,
  due_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,work_job_id)
);

CREATE TABLE tiktokshop_account_categories (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  category TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,category),
  CHECK(length(trim(category)) > 0)
);

CREATE TABLE tiktokshop_user_assignments (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,user_id)
);

CREATE TABLE tiktokshop_shop_registry (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  first_connected_at TEXT NOT NULL,
  last_connected_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id)
);

CREATE TABLE tiktokshop_product_assignments (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shop_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id,shop_id,sku_id)
);
