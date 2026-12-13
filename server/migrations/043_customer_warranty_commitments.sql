PRAGMA foreign_keys=OFF;

ALTER TABLE sales_order_lines
  ADD COLUMN customer_warranty_months INTEGER
  CHECK(customer_warranty_months IS NULL OR (customer_warranty_months >= 0 AND customer_warranty_months <= 1200));
ALTER TABLE sales_order_lines ADD COLUMN customer_warranty_started_at TEXT;
ALTER TABLE sales_order_lines ADD COLUMN customer_warranty_ends_at TEXT;
ALTER TABLE sales_order_lines
  ADD COLUMN customer_warranty_status TEXT NOT NULL DEFAULT 'reconciliation_required'
  CHECK(customer_warranty_status IN ('not_applicable','pending_delivery','active','reconciliation_required','expired'));
ALTER TABLE shipment_events ADD COLUMN actual_delivered_at TEXT;
ALTER TABLE serial_issues RENAME TO serial_issues_legacy;
CREATE TABLE serial_issues (
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_id TEXT NOT NULL,
  serial_id TEXT NOT NULL,
  document_id TEXT NOT NULL,
  line_id TEXT NOT NULL,
  unit_value INTEGER NOT NULL CHECK(unit_value >= 0),
  returned_by_document_id TEXT,
  created_at TEXT NOT NULL,
  warranty_months INTEGER CHECK(warranty_months IS NULL OR (warranty_months >= 0 AND warranty_months <= 1200)),
  warranty_ends_at TEXT,
  sales_order_line_id TEXT,
  UNIQUE(tenant_id,serial_id,document_id),
  FOREIGN KEY(tenant_id,serial_id) REFERENCES serials(tenant_id,id),
  FOREIGN KEY(tenant_id,document_id) REFERENCES stock_documents(tenant_id,id),
  FOREIGN KEY(tenant_id,line_id) REFERENCES stock_document_lines(tenant_id,id),
  FOREIGN KEY(tenant_id,returned_by_document_id) REFERENCES stock_documents(tenant_id,id),
  FOREIGN KEY(tenant_id,sales_order_line_id) REFERENCES sales_order_lines(tenant_id,id)
);
INSERT INTO serial_issues(
  sequence,tenant_id,serial_id,document_id,line_id,unit_value,returned_by_document_id,
  created_at,warranty_months,warranty_ends_at
)
SELECT sequence,tenant_id,serial_id,document_id,line_id,unit_value,returned_by_document_id,
       created_at,warranty_months,warranty_ends_at
FROM serial_issues_legacy;
DROP TABLE serial_issues_legacy;

ALTER TABLE warranties RENAME TO warranties_legacy;
CREATE TABLE warranties (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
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
  UNIQUE(tenant_id,id),
  CHECK(serial_id IS NOT NULL OR sales_order_line_id IS NOT NULL),
  FOREIGN KEY(tenant_id,serial_id) REFERENCES serials(tenant_id,id),
  FOREIGN KEY(tenant_id,sales_order_line_id) REFERENCES sales_order_lines(tenant_id,id),
  FOREIGN KEY(tenant_id,source_issue_document_id) REFERENCES stock_documents(tenant_id,id)
);
INSERT INTO warranties(
  id,tenant_id,serial_id,customer_name,issue,status,history_json,created_at,updated_at,
  received_from_customer_at,warranty_valid_at_intake,warranty_ends_at,resolution,
  source_issue_document_id,reconciliation_status
)
SELECT id,tenant_id,serial_id,customer_name,issue,status,history_json,created_at,updated_at,
       received_from_customer_at,warranty_valid_at_intake,warranty_ends_at,resolution,
       source_issue_document_id,'pending_reconciliation'
FROM warranties_legacy;
DROP TABLE warranties_legacy;
CREATE INDEX warranties_line_status ON warranties(tenant_id,sales_order_line_id,status);
CREATE INDEX serial_issues_sales_line ON serial_issues(tenant_id,sales_order_line_id,sequence);
