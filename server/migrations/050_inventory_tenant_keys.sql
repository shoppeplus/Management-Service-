PRAGMA foreign_keys = OFF;
-- Preserve rowids and references from existing triggers during each swap.
-- The migration runner verifies foreign keys before committing.
PRAGMA legacy_alter_table = ON;

CREATE TABLE next_warehouses (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,code)
);
INSERT INTO next_warehouses(rowid,id,tenant_id,code,name,address,active,created_at)
  SELECT rowid,* FROM warehouses WHERE tenant_id IS NOT NULL;
DROP TABLE warehouses;
ALTER TABLE next_warehouses RENAME TO warehouses;

CREATE TABLE next_locations (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  warehouse_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0 CHECK(is_default IN (0,1)),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,warehouse_id,id),
  UNIQUE(tenant_id,warehouse_id,code),
  FOREIGN KEY(tenant_id,warehouse_id) REFERENCES warehouses(tenant_id,id)
);
INSERT INTO next_locations(rowid,id,tenant_id,warehouse_id,code,name,is_default)
  SELECT rowid,* FROM locations WHERE tenant_id IS NOT NULL;
DROP TABLE locations;
ALTER TABLE next_locations RENAME TO locations;
CREATE UNIQUE INDEX one_default_location ON locations(tenant_id,warehouse_id) WHERE is_default = 1;

CREATE TABLE next_suppliers (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,code)
);
INSERT INTO next_suppliers(rowid,id,tenant_id,code,name,phone,email,address,active)
  SELECT rowid,* FROM suppliers WHERE tenant_id IS NOT NULL;
DROP TABLE suppliers;
ALTER TABLE next_suppliers RENAME TO suppliers;

CREATE TABLE next_inventory_skus (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  product_id TEXT,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT 'cái',
  serial_tracked INTEGER NOT NULL DEFAULT 0 CHECK(serial_tracked IN (0,1)),
  reorder_point INTEGER NOT NULL DEFAULT 5 CHECK(reorder_point >= 0),
  max_stock INTEGER NOT NULL DEFAULT 100 CHECK(max_stock >= 0),
  lead_time_days INTEGER NOT NULL DEFAULT 7 CHECK(lead_time_days >= 0),
  price INTEGER NOT NULL DEFAULT 0 CHECK(price >= 0),
  cost INTEGER NOT NULL DEFAULT 0 CHECK(cost >= 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL, warranty_months INTEGER CHECK(warranty_months IS NULL OR (warranty_months>=0 AND warranty_months<=1200)), price_known INTEGER NOT NULL DEFAULT 0 CHECK(price_known IN (0,1)), sub_category TEXT NOT NULL DEFAULT '', fulfillment_mode TEXT NOT NULL DEFAULT 'stocked'
  CHECK(fulfillment_mode IN ('stocked', 'bundle', 'preorder', 'gift')),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,sku)
);
INSERT INTO next_inventory_skus(rowid,id,tenant_id,product_id,sku,name,category,unit,serial_tracked,reorder_point,max_stock,lead_time_days,price,cost,active,metadata_json,created_at,warranty_months,price_known,sub_category,fulfillment_mode)
  SELECT rowid,* FROM inventory_skus WHERE tenant_id IS NOT NULL;
DROP TABLE inventory_skus;
ALTER TABLE next_inventory_skus RENAME TO inventory_skus;

CREATE TABLE next_stock_documents (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  number TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('receipt','issue','transfer','adjustment')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','posted','in_transit','received','cancelled')),
  warehouse_id TEXT NOT NULL,
  target_warehouse_id TEXT,
  supplier_id TEXT,
  reference TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  approved_by TEXT,
  posted_by TEXT,
  created_at TEXT NOT NULL,
  approved_at TEXT,
  posted_at TEXT,
  received_at TEXT, return_to_stock INTEGER NOT NULL DEFAULT 0 CHECK(return_to_stock IN (0,1)),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,number),
  FOREIGN KEY(tenant_id,warehouse_id) REFERENCES warehouses(tenant_id,id),
  FOREIGN KEY(tenant_id,target_warehouse_id) REFERENCES warehouses(tenant_id,id),
  FOREIGN KEY(tenant_id,supplier_id) REFERENCES suppliers(tenant_id,id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id),
  FOREIGN KEY(tenant_id,approved_by) REFERENCES users(tenant_id,id),
  FOREIGN KEY(tenant_id,posted_by) REFERENCES users(tenant_id,id)
);
INSERT INTO next_stock_documents(rowid,id,tenant_id,number,type,status,warehouse_id,target_warehouse_id,supplier_id,reference,reason,created_by,approved_by,posted_by,created_at,approved_at,posted_at,received_at,return_to_stock)
  SELECT rowid,* FROM stock_documents WHERE tenant_id IS NOT NULL;
DROP TABLE stock_documents;
ALTER TABLE next_stock_documents RENAME TO stock_documents;
CREATE TRIGGER stock_documents_no_posted_update
BEFORE UPDATE ON stock_documents
WHEN OLD.status IN ('posted','received')
BEGIN
  SELECT RAISE(ABORT, 'Posted stock document is immutable');
END;
CREATE TRIGGER stock_documents_no_posted_delete
BEFORE DELETE ON stock_documents
WHEN OLD.status IN ('posted','received')
BEGIN
  SELECT RAISE(ABORT, 'Posted stock document is immutable');
END;

CREATE TABLE next_stock_document_lines (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  document_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  target_location_id TEXT,
  quantity INTEGER NOT NULL CHECK(quantity != 0),
  unit_cost INTEGER NOT NULL CHECK(unit_cost >= 0),
  inventory_value INTEGER,
  serial_numbers_json TEXT NOT NULL DEFAULT '[]', supplier_warranty_ends_at TEXT,
  PRIMARY KEY(tenant_id,id),
  FOREIGN KEY(tenant_id,document_id) REFERENCES stock_documents(tenant_id,id),
  FOREIGN KEY(tenant_id,sku_id) REFERENCES inventory_skus(tenant_id,id),
  FOREIGN KEY(tenant_id,location_id) REFERENCES locations(tenant_id,id),
  FOREIGN KEY(tenant_id,target_location_id) REFERENCES locations(tenant_id,id)
);
INSERT INTO next_stock_document_lines(rowid,id,tenant_id,document_id,sku_id,location_id,target_location_id,quantity,unit_cost,inventory_value,serial_numbers_json,supplier_warranty_ends_at)
  SELECT rowid,* FROM stock_document_lines WHERE tenant_id IS NOT NULL;
DROP TABLE stock_document_lines;
ALTER TABLE next_stock_document_lines RENAME TO stock_document_lines;
CREATE TRIGGER stock_lines_no_posted_insert
BEFORE INSERT ON stock_document_lines
WHEN EXISTS (
  SELECT 1 FROM stock_documents
  WHERE tenant_id = NEW.tenant_id AND id = NEW.document_id AND status IN ('posted','received')
)
BEGIN
  SELECT RAISE(ABORT, 'Posted stock document is immutable');
END;
CREATE TRIGGER stock_lines_no_posted_update
BEFORE UPDATE ON stock_document_lines
WHEN EXISTS (
  SELECT 1 FROM stock_documents
  WHERE tenant_id = OLD.tenant_id AND id = OLD.document_id AND status IN ('posted','received')
) OR EXISTS (
  SELECT 1 FROM stock_documents
  WHERE tenant_id = NEW.tenant_id AND id = NEW.document_id AND status IN ('posted','received')
)
BEGIN
  SELECT RAISE(ABORT, 'Posted stock document is immutable');
END;
CREATE TRIGGER stock_lines_no_posted_delete
BEFORE DELETE ON stock_document_lines
WHEN EXISTS (
  SELECT 1 FROM stock_documents
  WHERE tenant_id = OLD.tenant_id AND id = OLD.document_id AND status IN ('posted','received')
)
BEGIN
  SELECT RAISE(ABORT, 'Posted stock document is immutable');
END;

CREATE TABLE next_serials (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  sku_id TEXT NOT NULL,
  serial_number TEXT NOT NULL,
  warehouse_id TEXT,
  location_id TEXT,
  status TEXT NOT NULL CHECK(status IN ('in_stock','in_transit','issued')),
  received_at TEXT NOT NULL,
  updated_at TEXT NOT NULL, quality_status TEXT NOT NULL DEFAULT 'available' CHECK(quality_status IN ('available','damaged','warranty')), warranty_ends_at TEXT, supplier_warranty_ends_at TEXT,
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,serial_number),
  FOREIGN KEY(tenant_id,sku_id) REFERENCES inventory_skus(tenant_id,id),
  FOREIGN KEY(tenant_id,warehouse_id,location_id) REFERENCES locations(tenant_id,warehouse_id,id)
);
INSERT INTO next_serials(rowid,id,tenant_id,sku_id,serial_number,warehouse_id,location_id,status,received_at,updated_at,quality_status,warranty_ends_at,supplier_warranty_ends_at)
  SELECT rowid,* FROM serials WHERE tenant_id IS NOT NULL;
DROP TABLE serials;
ALTER TABLE next_serials RENAME TO serials;

CREATE TABLE next_stock_counts (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  warehouse_id TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved')),
  ledger_sequence INTEGER NOT NULL,
  created_by TEXT NOT NULL,
  approved_by TEXT,
  created_at TEXT NOT NULL,
  approved_at TEXT,
  PRIMARY KEY(tenant_id,id),
  FOREIGN KEY(tenant_id,warehouse_id) REFERENCES warehouses(tenant_id,id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id),
  FOREIGN KEY(tenant_id,approved_by) REFERENCES users(tenant_id,id)
);
INSERT INTO next_stock_counts(rowid,id,tenant_id,warehouse_id,name,status,ledger_sequence,created_by,approved_by,created_at,approved_at)
  SELECT rowid,* FROM stock_counts WHERE tenant_id IS NOT NULL;
DROP TABLE stock_counts;
ALTER TABLE next_stock_counts RENAME TO stock_counts;

CREATE TABLE next_stock_restock_requests (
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
  UNIQUE(tenant_id,number),
  FOREIGN KEY(tenant_id,warehouse_id) REFERENCES warehouses(tenant_id,id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id)
);
INSERT INTO next_stock_restock_requests(rowid,id,tenant_id,number,warehouse_id,status,source_reference,note,created_by,created_at,cancelled_at)
  SELECT rowid,* FROM stock_restock_requests WHERE tenant_id IS NOT NULL;
DROP TABLE stock_restock_requests;
ALTER TABLE next_stock_restock_requests RENAME TO stock_restock_requests;
CREATE INDEX stock_restock_requests_tenant_status
  ON stock_restock_requests(tenant_id,status,created_at DESC);

CREATE TABLE next_stock_restock_request_lines (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  request_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  line_number INTEGER NOT NULL CHECK(line_number>=1),
  requested_quantity INTEGER NOT NULL CHECK(requested_quantity>0),
  PRIMARY KEY(tenant_id,id),
  UNIQUE(tenant_id,request_id,line_number),
  UNIQUE(tenant_id,request_id,sku_id),
  FOREIGN KEY(tenant_id,request_id) REFERENCES stock_restock_requests(tenant_id,id),
  FOREIGN KEY(tenant_id,sku_id) REFERENCES inventory_skus(tenant_id,id)
);
INSERT INTO next_stock_restock_request_lines(rowid,id,tenant_id,request_id,sku_id,line_number,requested_quantity)
  SELECT rowid,* FROM stock_restock_request_lines WHERE tenant_id IS NOT NULL;
DROP TABLE stock_restock_request_lines;
ALTER TABLE next_stock_restock_request_lines RENAME TO stock_restock_request_lines;
CREATE INDEX stock_restock_request_lines_request
  ON stock_restock_request_lines(tenant_id,request_id,line_number);

CREATE TABLE next_reservations (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  warehouse_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity>0),
  quantity_remaining INTEGER NOT NULL CHECK(quantity_remaining>=0),
  consumed_quantity INTEGER NOT NULL DEFAULT 0 CHECK(consumed_quantity>=0),
  released_quantity INTEGER NOT NULL DEFAULT 0 CHECK(released_quantity>=0),
  reference TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('active','partial','consumed','released','expired')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  released_at TEXT,
  consumed_at TEXT,
  created_by TEXT NOT NULL,
  CHECK(quantity_remaining+consumed_quantity+released_quantity=quantity),
  CHECK(
    (status='active' AND quantity_remaining=quantity AND consumed_quantity=0 AND released_quantity=0) OR
    (status='partial' AND quantity_remaining>0 AND consumed_quantity>0 AND released_quantity=0) OR
    (status='consumed' AND quantity_remaining=0 AND released_quantity=0) OR
    (status IN ('released','expired') AND quantity_remaining=0 AND released_quantity>0)
  ),
  PRIMARY KEY(tenant_id,id),
  FOREIGN KEY(tenant_id,warehouse_id,location_id) REFERENCES locations(tenant_id,warehouse_id,id),
  FOREIGN KEY(tenant_id,sku_id) REFERENCES inventory_skus(tenant_id,id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id)
);
INSERT INTO next_reservations(rowid,id,tenant_id,warehouse_id,location_id,sku_id,quantity,quantity_remaining,consumed_quantity,released_quantity,reference,status,created_at,expires_at,released_at,consumed_at,created_by)
  SELECT rowid,* FROM reservations WHERE tenant_id IS NOT NULL;
DROP TABLE reservations;
ALTER TABLE next_reservations RENAME TO reservations;
CREATE INDEX reservations_expiry ON reservations(tenant_id,status,expires_at);

CREATE TABLE next_warranties (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  serial_id TEXT,
  sales_order_line_id TEXT,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity > 0),
  customer_name TEXT NOT NULL,
  issue TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received','repairing','completed','returned','rejected')),
  history_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  received_from_customer_at TEXT,
  warranty_valid_at_intake INTEGER CHECK(warranty_valid_at_intake IS NULL OR warranty_valid_at_intake IN (0,1)),
  warranty_ends_at TEXT,
  resolution TEXT NOT NULL DEFAULT '',
  source_issue_document_id TEXT,
  reconciliation_status TEXT NOT NULL DEFAULT 'pending_reconciliation'
    CHECK(reconciliation_status IN ('verified','pending_reconciliation')),
  PRIMARY KEY(tenant_id,id),
  CHECK(serial_id IS NOT NULL OR sales_order_line_id IS NOT NULL),
  FOREIGN KEY(tenant_id,serial_id) REFERENCES serials(tenant_id,id),
  FOREIGN KEY(tenant_id,sales_order_line_id) REFERENCES sales_order_lines(tenant_id,id),
  FOREIGN KEY(tenant_id,source_issue_document_id) REFERENCES stock_documents(tenant_id,id)
);
INSERT INTO next_warranties(rowid,id,tenant_id,serial_id,sales_order_line_id,quantity,customer_name,issue,status,history_json,created_at,updated_at,received_from_customer_at,warranty_valid_at_intake,warranty_ends_at,resolution,source_issue_document_id,reconciliation_status)
  SELECT rowid,* FROM warranties WHERE tenant_id IS NOT NULL;
DROP TABLE warranties;
ALTER TABLE next_warranties RENAME TO warranties;
CREATE INDEX warranties_line_status ON warranties(tenant_id,sales_order_line_id,status);

PRAGMA legacy_alter_table = OFF;
