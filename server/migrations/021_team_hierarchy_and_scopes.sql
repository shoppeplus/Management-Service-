ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive','locked'));
ALTER TABLE users ADD COLUMN locked_until TEXT;
ALTER TABLE users ADD COLUMN failed_login_count INTEGER NOT NULL DEFAULT 0 CHECK(failed_login_count >= 0);
ALTER TABLE users ADD COLUMN created_by TEXT;
ALTER TABLE users ADD COLUMN updated_at TEXT;

UPDATE users SET status = 'inactive' WHERE active = 0;

CREATE TABLE user_assignments (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL,
  leader_id TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  CHECK(user_id <> leader_id),
  UNIQUE(tenant_id,id),
  UNIQUE(tenant_id,user_id),
  FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,leader_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,assigned_by) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);

CREATE INDEX user_assignments_tenant_leader
  ON user_assignments(tenant_id,leader_id);

CREATE TABLE user_product_scopes (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL,
  category TEXT NOT NULL COLLATE NOCASE,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  CHECK(length(trim(category)) > 0),
  UNIQUE(tenant_id,id),
  UNIQUE(tenant_id,user_id,category),
  FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,assigned_by) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);

CREATE INDEX user_product_scopes_tenant_category
  ON user_product_scopes(tenant_id,category COLLATE NOCASE);

CREATE TABLE work_jobs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '' COLLATE NOCASE,
  assignee_id TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','completed','failed')),
  report_note TEXT NOT NULL DEFAULT '',
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(tenant_id,id),
  FOREIGN KEY(tenant_id,assignee_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,assigned_by) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);

CREATE INDEX work_jobs_tenant_assignee_status
  ON work_jobs(tenant_id,assignee_id,status);

CREATE INDEX work_jobs_tenant_category
  ON work_jobs(tenant_id,category COLLATE NOCASE);
