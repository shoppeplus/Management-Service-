PRAGMA foreign_keys = OFF;

ALTER TABLE reservation_allocations RENAME TO reservation_allocations_039;
ALTER TABLE sales_order_line_reservations RENAME TO sales_order_line_reservations_039;
ALTER TABLE reservations RENAME TO reservations_039;

CREATE TABLE reservations (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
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
  UNIQUE(tenant_id,id),
  FOREIGN KEY(tenant_id,warehouse_id,location_id) REFERENCES locations(tenant_id,warehouse_id,id),
  FOREIGN KEY(tenant_id,sku_id) REFERENCES inventory_skus(tenant_id,id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES users(tenant_id,id)
);

INSERT INTO reservations(
  id,tenant_id,warehouse_id,location_id,sku_id,quantity,quantity_remaining,
  consumed_quantity,released_quantity,reference,status,created_at,expires_at,
  released_at,consumed_at,created_by
)
SELECT r.id,r.tenant_id,r.warehouse_id,r.location_id,r.sku_id,r.quantity,
  r.quantity_remaining,r.consumed_quantity,r.released_quantity,r.reference,r.status,
  r.created_at,
  strftime(
    '%Y-%m-%dT%H:%M:%fZ',
    r.created_at,
    printf(
      '+%d hours',
      COALESCE(
        (SELECT CAST(json_extract(t.config_json,'$.reservationExpiryHours') AS INTEGER)
         FROM tenants t WHERE t.id=r.tenant_id),
        24
      )
    )
  ),
  r.released_at,r.consumed_at,r.created_by
FROM reservations_039 r;

CREATE TABLE reservation_allocations (
  tenant_id TEXT NOT NULL,
  document_line_id TEXT NOT NULL,
  reservation_id TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity>0),
  consumed_at TEXT,
  PRIMARY KEY(tenant_id,document_line_id,reservation_id),
  FOREIGN KEY(tenant_id,document_line_id) REFERENCES stock_document_lines(tenant_id,id),
  FOREIGN KEY(tenant_id,reservation_id) REFERENCES reservations(tenant_id,id)
);
INSERT INTO reservation_allocations
SELECT tenant_id,document_line_id,reservation_id,quantity,consumed_at
FROM reservation_allocations_039;

CREATE TABLE sales_order_line_reservations (
  tenant_id TEXT NOT NULL,
  sales_order_line_id TEXT NOT NULL,
  reservation_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,sales_order_line_id,reservation_id),
  UNIQUE(tenant_id,reservation_id),
  FOREIGN KEY(tenant_id,sales_order_line_id) REFERENCES sales_order_lines(tenant_id,id),
  FOREIGN KEY(tenant_id,reservation_id) REFERENCES reservations(tenant_id,id)
);
INSERT INTO sales_order_line_reservations
SELECT tenant_id,sales_order_line_id,reservation_id,created_at
FROM sales_order_line_reservations_039;

DROP TABLE reservation_allocations_039;
DROP TABLE sales_order_line_reservations_039;
DROP TABLE reservations_039;
CREATE INDEX reservation_allocation_reservation ON reservation_allocations(tenant_id,reservation_id);
CREATE INDEX reservations_expiry ON reservations(tenant_id,status,expires_at);

ALTER TABLE sales_order_lines
  ADD COLUMN shortage_quantity INTEGER NOT NULL DEFAULT 0 CHECK(shortage_quantity>=0);
