PRAGMA foreign_keys = OFF;
-- Preserve rowids and references from existing triggers during each swap.
-- The migration runner verifies foreign keys before committing.
PRAGMA legacy_alter_table = ON;

CREATE TABLE next_teams (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,name)
);
INSERT INTO next_teams(rowid,id,tenant_id,name,active,created_at)
  SELECT rowid,* FROM teams WHERE tenant_id IS NOT NULL;
DROP TABLE teams;
ALTER TABLE next_teams RENAME TO teams;

CREATE TABLE next_tickets (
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
  UNIQUE(tenant_id,number),
  FOREIGN KEY(tenant_id,customer_id) REFERENCES customers(tenant_id,id),
  FOREIGN KEY(tenant_id,sales_order_id) REFERENCES sales_orders(tenant_id,id),
  FOREIGN KEY(tenant_id,conversation_id) REFERENCES conversations(tenant_id,id),
  FOREIGN KEY(tenant_id,assignee_id) REFERENCES users(tenant_id,id)
);
INSERT INTO next_tickets(rowid,id,tenant_id,number,customer_id,sales_order_id,conversation_id,subject,description,category,status,priority,assignee_id,due_at,resolution,created_at,updated_at,resolved_at)
  SELECT rowid,* FROM tickets WHERE tenant_id IS NOT NULL;
DROP TABLE tickets;
ALTER TABLE next_tickets RENAME TO tickets;
CREATE INDEX tickets_tenant_status
  ON tickets(tenant_id,status,priority,due_at);

CREATE TABLE next_ticket_comments (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  ticket_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  FOREIGN KEY(tenant_id,ticket_id) REFERENCES tickets(tenant_id,id),
  FOREIGN KEY(tenant_id,author_id) REFERENCES users(tenant_id,id)
);
INSERT INTO next_ticket_comments(rowid,id,tenant_id,ticket_id,author_id,text,created_at)
  SELECT rowid,* FROM ticket_comments WHERE tenant_id IS NOT NULL;
DROP TABLE ticket_comments;
ALTER TABLE next_ticket_comments RENAME TO ticket_comments;
CREATE INDEX ticket_comments_history
  ON ticket_comments(tenant_id,ticket_id,created_at,id);

CREATE TABLE next_market_research_runs (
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
  UNIQUE(tenant_id,idempotency_key),
  FOREIGN KEY(tenant_id,requested_by) REFERENCES users(tenant_id,id)
);
INSERT INTO next_market_research_runs(rowid,id,tenant_id,requested_by,idempotency_key,request_hash,industry,market,question,status,model,sources_json,analysis_json,error_code,created_at,finished_at)
  SELECT rowid,* FROM market_research_runs WHERE tenant_id IS NOT NULL;
DROP TABLE market_research_runs;
ALTER TABLE next_market_research_runs RENAME TO market_research_runs;
CREATE INDEX market_research_tenant_history
  ON market_research_runs(tenant_id,created_at DESC,id);

CREATE TABLE next_user_assignments (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL,
  leader_id TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  CHECK(user_id <> leader_id),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,user_id),
  FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,leader_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,assigned_by) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);
INSERT INTO next_user_assignments(rowid,id,tenant_id,user_id,leader_id,assigned_by,created_at)
  SELECT rowid,* FROM user_assignments WHERE tenant_id IS NOT NULL;
DROP TABLE user_assignments;
ALTER TABLE next_user_assignments RENAME TO user_assignments;
CREATE INDEX user_assignments_tenant_leader
  ON user_assignments(tenant_id,leader_id);

CREATE TABLE next_user_product_scopes (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id TEXT NOT NULL,
  category TEXT NOT NULL COLLATE NOCASE,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  CHECK(length(trim(category)) > 0),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,user_id,category),
  FOREIGN KEY(tenant_id,user_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,assigned_by) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);
INSERT INTO next_user_product_scopes(rowid,id,tenant_id,user_id,category,assigned_by,created_at)
  SELECT rowid,* FROM user_product_scopes WHERE tenant_id IS NOT NULL;
DROP TABLE user_product_scopes;
ALTER TABLE next_user_product_scopes RENAME TO user_product_scopes;
CREATE INDEX user_product_scopes_tenant_category
  ON user_product_scopes(tenant_id,category COLLATE NOCASE);

CREATE TABLE next_work_jobs (
  id TEXT NOT NULL,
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
  PRIMARY KEY(tenant_id,id),
  FOREIGN KEY(tenant_id,assignee_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,assigned_by) REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);
INSERT INTO next_work_jobs(rowid,id,tenant_id,title,description,category,assignee_id,assigned_by,status,report_note,metadata_json,created_at,updated_at)
  SELECT rowid,* FROM work_jobs WHERE tenant_id IS NOT NULL;
DROP TABLE work_jobs;
ALTER TABLE next_work_jobs RENAME TO work_jobs;
CREATE INDEX work_jobs_tenant_assignee_status
  ON work_jobs(tenant_id,assignee_id,status);
CREATE INDEX work_jobs_tenant_category
  ON work_jobs(tenant_id,category COLLATE NOCASE);

CREATE TABLE next_employee_plans (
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
  UNIQUE(tenant_id,leader_id,period_type,period_start),
  FOREIGN KEY(tenant_id,leader_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,parent_plan_id) REFERENCES employee_plans(tenant_id,id) ON DELETE RESTRICT
);
INSERT INTO next_employee_plans(rowid,id,tenant_id,leader_id,parent_plan_id,period_type,period_start,period_end,title,note,created_at,updated_at)
  SELECT rowid,* FROM employee_plans WHERE tenant_id IS NOT NULL;
DROP TABLE employee_plans;
ALTER TABLE next_employee_plans RENAME TO employee_plans;
CREATE INDEX employee_plans_tenant_period
  ON employee_plans(tenant_id,period_type,period_start);

CREATE TABLE next_employee_plan_jobs (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  plan_id TEXT NOT NULL,
  work_job_id TEXT NOT NULL,
  due_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,work_job_id),
  FOREIGN KEY(tenant_id,plan_id) REFERENCES employee_plans(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,work_job_id) REFERENCES work_jobs(tenant_id,id) ON DELETE RESTRICT
);
INSERT INTO next_employee_plan_jobs(rowid,id,tenant_id,plan_id,work_job_id,due_at,created_at)
  SELECT rowid,* FROM employee_plan_jobs WHERE tenant_id IS NOT NULL;
DROP TABLE employee_plan_jobs;
ALTER TABLE next_employee_plan_jobs RENAME TO employee_plan_jobs;
CREATE INDEX employee_plan_jobs_tenant_plan
  ON employee_plan_jobs(tenant_id,plan_id);

PRAGMA legacy_alter_table = OFF;
