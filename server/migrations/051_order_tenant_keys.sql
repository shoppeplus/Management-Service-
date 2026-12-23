PRAGMA foreign_keys = OFF;
-- Preserve rowids and references from existing triggers during each swap.
-- The migration runner verifies foreign keys before committing.
PRAGMA legacy_alter_table = ON;

CREATE TABLE next_purchase_orders (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  number TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  supplier_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','partial','received','cancelled')),
  reference TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  approved_by TEXT,
  created_at TEXT NOT NULL,
  approved_at TEXT,
  completed_at TEXT,
  cancelled_at TEXT, restock_request_id TEXT,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,number),
  FOREIGN KEY(tenant_id,warehouse_id) REFERENCES warehouses(tenant_id,id),
  FOREIGN KEY(tenant_id,supplier_id) REFERENCES suppliers(tenant_id,id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id),
  FOREIGN KEY(tenant_id,approved_by) REFERENCES users(tenant_id,id)
);
INSERT INTO next_purchase_orders(rowid,id,tenant_id,number,warehouse_id,supplier_id,status,reference,note,created_by,approved_by,created_at,approved_at,completed_at,cancelled_at,restock_request_id)
  SELECT rowid,* FROM purchase_orders WHERE tenant_id IS NOT NULL;
DROP TABLE purchase_orders;
ALTER TABLE next_purchase_orders RENAME TO purchase_orders;
CREATE INDEX purchase_orders_tenant_status ON purchase_orders(tenant_id,status);
CREATE INDEX purchase_orders_restock_request
  ON purchase_orders(tenant_id,restock_request_id);

CREATE TABLE next_purchase_order_lines (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  purchase_order_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  line_number INTEGER NOT NULL CHECK(line_number>=1),
  quantity INTEGER NOT NULL CHECK(quantity>0),
  unit_cost INTEGER NOT NULL CHECK(unit_cost>=0),
  received_quantity INTEGER NOT NULL DEFAULT 0 CHECK(received_quantity>=0 AND received_quantity<=quantity),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,purchase_order_id,line_number),
  UNIQUE(tenant_id,purchase_order_id,sku_id,location_id),
  FOREIGN KEY(tenant_id,purchase_order_id) REFERENCES purchase_orders(tenant_id,id),
  FOREIGN KEY(tenant_id,sku_id) REFERENCES inventory_skus(tenant_id,id),
  FOREIGN KEY(tenant_id,location_id) REFERENCES locations(tenant_id,id)
);
INSERT INTO next_purchase_order_lines(rowid,id,tenant_id,purchase_order_id,sku_id,location_id,line_number,quantity,unit_cost,received_quantity)
  SELECT rowid,* FROM purchase_order_lines WHERE tenant_id IS NOT NULL;
DROP TABLE purchase_order_lines;
ALTER TABLE next_purchase_order_lines RENAME TO purchase_order_lines;

CREATE TABLE next_sales_orders (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  number TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  customer_reference TEXT NOT NULL,
  reference TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','confirmed','fulfilled','returned','cancelled')),
  fulfillment_document_id TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  confirmed_at TEXT,
  fulfilled_at TEXT,
  cancelled_at TEXT,
  returned_at TEXT, metadata_json TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,number),
  FOREIGN KEY(tenant_id,warehouse_id) REFERENCES warehouses(tenant_id,id),
  FOREIGN KEY(tenant_id,fulfillment_document_id) REFERENCES stock_documents(tenant_id,id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id)
);
INSERT INTO next_sales_orders(rowid,id,tenant_id,number,warehouse_id,customer_reference,reference,note,status,fulfillment_document_id,created_by,created_at,updated_at,confirmed_at,fulfilled_at,cancelled_at,returned_at,metadata_json)
  SELECT rowid,* FROM sales_orders WHERE tenant_id IS NOT NULL;
DROP TABLE sales_orders;
ALTER TABLE next_sales_orders RENAME TO sales_orders;
CREATE UNIQUE INDEX sales_order_external_reference ON sales_orders(tenant_id,reference) WHERE reference<>'';
CREATE INDEX sales_orders_tenant_status ON sales_orders(tenant_id,status,created_at);

CREATE TABLE next_sales_order_lines (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  sales_order_id TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  sku_snapshot TEXT NOT NULL,
  name_snapshot TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity>0),
  unit_price INTEGER NOT NULL CHECK(unit_price>=0),
  location_id TEXT NOT NULL, shortage_quantity INTEGER NOT NULL DEFAULT 0 CHECK(shortage_quantity>=0), customer_warranty_months INTEGER
  CHECK(customer_warranty_months IS NULL OR (customer_warranty_months >= 0 AND customer_warranty_months <= 1200)), customer_warranty_started_at TEXT, customer_warranty_ends_at TEXT, customer_warranty_status TEXT NOT NULL DEFAULT 'reconciliation_required'
  CHECK(customer_warranty_status IN ('not_applicable','pending_delivery','active','reconciliation_required','expired')),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,sales_order_id,sku_id),
  FOREIGN KEY(tenant_id,sales_order_id) REFERENCES sales_orders(tenant_id,id),
  FOREIGN KEY(tenant_id,sku_id) REFERENCES inventory_skus(tenant_id,id),
  FOREIGN KEY(tenant_id,warehouse_id) REFERENCES warehouses(tenant_id,id),
  FOREIGN KEY(tenant_id,warehouse_id,location_id) REFERENCES locations(tenant_id,warehouse_id,id)
);
INSERT INTO next_sales_order_lines(rowid,id,tenant_id,sales_order_id,warehouse_id,sku_id,sku_snapshot,name_snapshot,quantity,unit_price,location_id,shortage_quantity,customer_warranty_months,customer_warranty_started_at,customer_warranty_ends_at,customer_warranty_status)
  SELECT rowid,* FROM sales_order_lines WHERE tenant_id IS NOT NULL;
DROP TABLE sales_order_lines;
ALTER TABLE next_sales_order_lines RENAME TO sales_order_lines;

CREATE TABLE next_shipments (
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
  PRIMARY KEY(tenant_id,id),
  FOREIGN KEY(tenant_id,sales_order_id) REFERENCES sales_orders(tenant_id,id)
);
INSERT INTO next_shipments(rowid,id,tenant_id,sales_order_id,carrier_id,carrier_name,tracking_number,status,estimated_delivery_at,created_at,updated_at)
  SELECT rowid,* FROM shipments WHERE tenant_id IS NOT NULL;
DROP TABLE shipments;
ALTER TABLE next_shipments RENAME TO shipments;
CREATE UNIQUE INDEX shipments_active_order
  ON shipments(tenant_id,sales_order_id)
  WHERE status<>'cancelled';
CREATE INDEX shipments_tenant_status
  ON shipments(tenant_id,status,created_at DESC);

CREATE TABLE next_shipment_events (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  shipment_id TEXT NOT NULL,
  status TEXT NOT NULL
    CHECK(status IN ('ready','in_transit','delivered','exception','returned','cancelled')),
  description TEXT NOT NULL,
  created_at TEXT NOT NULL, actual_delivered_at TEXT,
  PRIMARY KEY(tenant_id,id),
  FOREIGN KEY(tenant_id,shipment_id) REFERENCES shipments(tenant_id,id)
);
INSERT INTO next_shipment_events(rowid,id,tenant_id,shipment_id,status,description,created_at,actual_delivered_at)
  SELECT rowid,* FROM shipment_events WHERE tenant_id IS NOT NULL;
DROP TABLE shipment_events;
ALTER TABLE next_shipment_events RENAME TO shipment_events;
CREATE INDEX shipment_events_history
  ON shipment_events(tenant_id,shipment_id,created_at,id);

CREATE TABLE next_accounting_accounts (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('asset','liability','equity','revenue','expense')),
  normal_balance TEXT NOT NULL CHECK(normal_balance IN ('debit','credit')),
  description TEXT NOT NULL DEFAULT '',
  is_system INTEGER NOT NULL DEFAULT 0 CHECK(is_system IN (0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,code),
  FOREIGN KEY(tenant_id) REFERENCES tenants(id)
);
INSERT INTO next_accounting_accounts(rowid,id,tenant_id,code,name,category,normal_balance,description,is_system,active,created_at,updated_at)
  SELECT rowid,* FROM accounting_accounts WHERE tenant_id IS NOT NULL;
DROP TABLE accounting_accounts;
ALTER TABLE next_accounting_accounts RENAME TO accounting_accounts;

CREATE TABLE next_accounting_journals (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  number TEXT NOT NULL,
  entry_date TEXT NOT NULL CHECK(entry_date GLOB '????-??-??'),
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
  UNIQUE(tenant_id,reversal_of_id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id),
  FOREIGN KEY(tenant_id,reversal_of_id) REFERENCES accounting_journals(tenant_id,id)
);
INSERT INTO next_accounting_journals(rowid,id,tenant_id,number,entry_date,memo,source_type,source_reference,currency_code,reversal_of_id,created_by,created_at)
  SELECT rowid,* FROM accounting_journals WHERE tenant_id IS NOT NULL;
DROP TABLE accounting_journals;
ALTER TABLE next_accounting_journals RENAME TO accounting_journals;
CREATE INDEX accounting_journals_tenant_date
  ON accounting_journals(tenant_id,entry_date DESC,number DESC);
CREATE TRIGGER accounting_journals_no_update
  BEFORE UPDATE ON accounting_journals
  BEGIN SELECT RAISE(ABORT,'Accounting journals are immutable'); END;
CREATE TRIGGER accounting_journals_no_delete
  BEFORE DELETE ON accounting_journals
  BEGIN SELECT RAISE(ABORT,'Accounting journals are immutable'); END;

CREATE TABLE next_accounting_journal_lines (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  journal_id TEXT NOT NULL,
  line_number INTEGER NOT NULL CHECK(line_number>=1),
  account_id TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  debit_amount INTEGER NOT NULL DEFAULT 0 CHECK(debit_amount>=0),
  credit_amount INTEGER NOT NULL DEFAULT 0 CHECK(credit_amount>=0),
  counterparty_type TEXT CHECK(counterparty_type IN ('customer','supplier','employee','other')),
  counterparty_reference TEXT NOT NULL DEFAULT '',
  tax_code TEXT,
  tax_rate_basis_points INTEGER CHECK(tax_rate_basis_points IS NULL OR tax_rate_basis_points>=0),
  tax_amount INTEGER CHECK(tax_amount IS NULL OR tax_amount BETWEEN -9000000000000000 AND 9000000000000000),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,journal_id,line_number),
  CHECK((debit_amount>0 AND credit_amount=0) OR (credit_amount>0 AND debit_amount=0)),
  FOREIGN KEY(tenant_id,journal_id) REFERENCES accounting_journals(tenant_id,id),
  FOREIGN KEY(tenant_id,account_id) REFERENCES accounting_accounts(tenant_id,id)
);
INSERT INTO next_accounting_journal_lines(rowid,id,tenant_id,journal_id,line_number,account_id,description,debit_amount,credit_amount,counterparty_type,counterparty_reference,tax_code,tax_rate_basis_points,tax_amount)
  SELECT rowid,* FROM accounting_journal_lines WHERE tenant_id IS NOT NULL;
DROP TABLE accounting_journal_lines;
ALTER TABLE next_accounting_journal_lines RENAME TO accounting_journal_lines;
CREATE INDEX accounting_journal_lines_account
  ON accounting_journal_lines(tenant_id,account_id,journal_id);
CREATE TRIGGER accounting_journal_lines_no_update
  BEFORE UPDATE ON accounting_journal_lines
  BEGIN SELECT RAISE(ABORT,'Accounting journal lines are immutable'); END;
CREATE TRIGGER accounting_journal_lines_no_delete
  BEFORE DELETE ON accounting_journal_lines
  BEGIN SELECT RAISE(ABORT,'Accounting journal lines are immutable'); END;

PRAGMA legacy_alter_table = OFF;
