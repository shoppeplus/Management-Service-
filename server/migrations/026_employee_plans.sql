CREATE TABLE employee_plans (
  id TEXT PRIMARY KEY,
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
  UNIQUE(tenant_id,id),
  UNIQUE(tenant_id,leader_id,period_type,period_start),
  FOREIGN KEY(tenant_id,leader_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,parent_plan_id) REFERENCES employee_plans(tenant_id,id) ON DELETE RESTRICT
);

CREATE INDEX employee_plans_tenant_period
  ON employee_plans(tenant_id,period_type,period_start);

CREATE TABLE employee_plan_jobs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  plan_id TEXT NOT NULL,
  work_job_id TEXT NOT NULL,
  due_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(tenant_id,id),
  UNIQUE(tenant_id,work_job_id),
  FOREIGN KEY(tenant_id,plan_id) REFERENCES employee_plans(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,work_job_id) REFERENCES work_jobs(tenant_id,id) ON DELETE RESTRICT
);

CREATE INDEX employee_plan_jobs_tenant_plan
  ON employee_plan_jobs(tenant_id,plan_id);
