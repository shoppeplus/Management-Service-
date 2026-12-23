PRAGMA foreign_keys = OFF;
-- The migration runner restores FK enforcement and checks all references before commit.
CREATE TABLE ledger_next (
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  warehouse_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  document_id TEXT,
  count_id TEXT,
  kind TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  value_change INTEGER NOT NULL,
  on_hand_after INTEGER NOT NULL CHECK(on_hand_after >= 0),
  value_after INTEGER NOT NULL CHECK(value_after >= 0),
  actor_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  quality_from TEXT,
  quality_to TEXT,
  quality_quantity INTEGER,
  reservation_id TEXT,
  reserved_delta INTEGER NOT NULL DEFAULT 0 CHECK(typeof(reserved_delta)='integer'),
  reserved_after INTEGER CHECK(reserved_after IS NULL OR typeof(reserved_after)='integer'),
  CHECK (
    (reservation_id IS NULL AND reserved_delta = 0 AND reserved_after IS NULL
      AND kind NOT IN ('reserved','released','reservation_expired','reservation_consumed','reservation_opening')
      AND (quantity <> 0 OR kind = 'quality_reclassify'))
    OR
    (reservation_id IS NOT NULL AND quantity = 0 AND value_change = 0
      AND reserved_after IS NOT NULL AND reserved_after BETWEEN 0 AND on_hand_after
      AND ((kind IN ('reserved','reservation_opening') AND reserved_delta > 0)
        OR (kind IN ('released','reservation_expired','reservation_consumed') AND reserved_delta < 0)))
  ),
  UNIQUE(tenant_id,id),
  FOREIGN KEY(tenant_id,warehouse_id,location_id) REFERENCES locations(tenant_id,warehouse_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,sku_id) REFERENCES inventory_skus(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,document_id) REFERENCES stock_documents(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,count_id) REFERENCES stock_counts(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,actor_id) REFERENCES users(tenant_id,id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id,reservation_id) REFERENCES reservations(tenant_id,id) ON DELETE RESTRICT
);

INSERT INTO ledger_next (
  sequence,id,tenant_id,warehouse_id,location_id,sku_id,document_id,count_id,kind,
  quantity,value_change,on_hand_after,value_after,actor_id,created_at,quality_from,quality_to,quality_quantity
)
SELECT sequence,id,tenant_id,warehouse_id,location_id,sku_id,document_id,count_id,kind,
  quantity,value_change,on_hand_after,value_after,actor_id,created_at,quality_from,quality_to,quality_quantity
FROM ledger;

DROP TABLE ledger;
ALTER TABLE ledger_next RENAME TO ledger;
CREATE INDEX ledger_tenant_created ON ledger(tenant_id,sequence);
CREATE INDEX ledger_balance ON ledger(tenant_id,warehouse_id,sku_id,sequence);
CREATE INDEX ledger_reservation ON ledger(tenant_id,reservation_id,sequence) WHERE reservation_id IS NOT NULL;
CREATE TRIGGER ledger_no_update BEFORE UPDATE ON ledger BEGIN SELECT RAISE(ABORT,'Ledger is immutable'); END;
CREATE TRIGGER ledger_no_delete BEFORE DELETE ON ledger BEGIN SELECT RAISE(ABORT,'Ledger is immutable'); END;

-- Carry only outstanding units. The actor is the original reservation creator.
INSERT INTO ledger (
  id,tenant_id,warehouse_id,location_id,sku_id,kind,quantity,value_change,
  on_hand_after,value_after,actor_id,created_at,reservation_id,reserved_delta,reserved_after
)
SELECT 'opening-' || r.id,r.tenant_id,r.warehouse_id,r.location_id,r.sku_id,
  'reservation_opening',0,0,b.on_hand,b.inventory_value,r.created_by,
  strftime('%Y-%m-%dT%H:%M:%fZ','now'),r.id,r.quantity_remaining,
  SUM(r.quantity_remaining) OVER (
    PARTITION BY r.tenant_id,r.warehouse_id,r.location_id,r.sku_id
    ORDER BY r.created_at,r.id ROWS UNBOUNDED PRECEDING
  )
FROM reservations r JOIN balances b
  ON b.tenant_id=r.tenant_id AND b.warehouse_id=r.warehouse_id
  AND b.location_id=r.location_id AND b.sku_id=r.sku_id
WHERE r.status IN ('active','partial') AND r.quantity_remaining>0
ORDER BY r.tenant_id,r.warehouse_id,r.location_id,r.sku_id,r.created_at,r.id;
