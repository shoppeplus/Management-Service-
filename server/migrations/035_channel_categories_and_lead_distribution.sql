CREATE TABLE channel_connection_categories (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  connection_id TEXT NOT NULL,
  category TEXT NOT NULL COLLATE NOCASE CHECK(length(trim(category)) BETWEEN 1 AND 120),
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,connection_id,category),
  FOREIGN KEY(tenant_id,connection_id)
    REFERENCES channel_connections(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,assigned_by)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);

CREATE INDEX channel_connection_categories_tenant_category
  ON channel_connection_categories(tenant_id,category COLLATE NOCASE);

CREATE TABLE channel_lead_allocations (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  connection_id TEXT NOT NULL,
  leader_id TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,connection_id,leader_id),
  FOREIGN KEY(tenant_id,connection_id)
    REFERENCES channel_connections(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,leader_id)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,assigned_by)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);

CREATE INDEX channel_lead_allocations_tenant_leader
  ON channel_lead_allocations(tenant_id,leader_id,connection_id);

CREATE TABLE channel_sale_assignments (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  connection_id TEXT NOT NULL,
  leader_id TEXT NOT NULL,
  sale_id TEXT NOT NULL,
  round_robin_order INTEGER NOT NULL CHECK(round_robin_order>=0),
  assigned_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,connection_id,leader_id,sale_id),
  UNIQUE(tenant_id,connection_id,leader_id,round_robin_order),
  FOREIGN KEY(tenant_id,connection_id,leader_id)
    REFERENCES channel_lead_allocations(tenant_id,connection_id,leader_id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,sale_id)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,assigned_by)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);

CREATE INDEX channel_sale_assignments_tenant_sale
  ON channel_sale_assignments(tenant_id,sale_id,connection_id);

CREATE TABLE channel_distribution_cursors (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  connection_id TEXT NOT NULL,
  last_sale_id TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,connection_id),
  FOREIGN KEY(tenant_id,connection_id)
    REFERENCES channel_connections(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,last_sale_id)
    REFERENCES users(tenant_id,id) ON DELETE RESTRICT
);
