CREATE UNIQUE INDEX IF NOT EXISTS ledger_tenant_id_uidx ON ledger(tenant_id, id);

CREATE TABLE stock_lots (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  sku_id TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  source_document_id TEXT,
  source_line_id TEXT,
  received_at TEXT NOT NULL,
  warranty_months INTEGER CHECK(warranty_months IS NULL OR (warranty_months >= 0 AND warranty_months <= 1200)),
  warranty_ends_at TEXT,
  quantity_received INTEGER NOT NULL CHECK(quantity_received > 0),
  quantity_remaining INTEGER NOT NULL CHECK(quantity_remaining >= 0 AND quantity_remaining <= quantity_received),
  origin_lot_id TEXT,
  provenance TEXT NOT NULL DEFAULT 'receipt' CHECK(provenance IN ('receipt','transfer','return','adjustment','count','backfill_estimated')),
  source_movement_id TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id, id),
  FOREIGN KEY(tenant_id, sku_id) REFERENCES inventory_skus(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id, warehouse_id, location_id) REFERENCES locations(tenant_id, warehouse_id, id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id, source_document_id) REFERENCES stock_documents(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id, source_line_id) REFERENCES stock_document_lines(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id, origin_lot_id) REFERENCES stock_lots(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id, source_movement_id) REFERENCES stock_lot_movements(tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE stock_lot_movements (
  id TEXT NOT NULL,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  lot_id TEXT NOT NULL,
  ledger_id TEXT,
  document_id TEXT,
  count_id TEXT,
  source_movement_id TEXT,
  quantity INTEGER NOT NULL CHECK(quantity != 0),
  kind TEXT NOT NULL CHECK(kind IN ('receipt','issue','transfer_dispatch','transfer_receive','return','adjustment','count_adjustment')),
  created_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id, id),
  FOREIGN KEY(tenant_id, lot_id) REFERENCES stock_lots(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id, ledger_id) REFERENCES ledger(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id, document_id) REFERENCES stock_documents(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id, count_id) REFERENCES stock_counts(tenant_id, id) ON DELETE RESTRICT,
  FOREIGN KEY(tenant_id, source_movement_id) REFERENCES stock_lot_movements(tenant_id, id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX stock_lot_movement_ledger_uidx
  ON stock_lot_movements(tenant_id, ledger_id, lot_id, kind)
  WHERE ledger_id IS NOT NULL;
CREATE INDEX stock_lots_sku_warehouse_warranty
  ON stock_lots(tenant_id, sku_id, warehouse_id, warranty_ends_at);
CREATE INDEX stock_lots_warranty_remaining
  ON stock_lots(tenant_id, warranty_ends_at)
  WHERE quantity_remaining > 0;
CREATE INDEX stock_lots_balance_fefo
  ON stock_lots(tenant_id, warehouse_id, location_id, sku_id, warranty_ends_at, received_at, id)
  WHERE quantity_remaining > 0;
CREATE INDEX stock_lot_movements_source
  ON stock_lot_movements(tenant_id, source_movement_id);

CREATE TRIGGER stock_lot_movements_no_update
BEFORE UPDATE ON stock_lot_movements
BEGIN
  SELECT RAISE(ABORT, 'Stock lot movements are immutable');
END;

CREATE TRIGGER stock_lot_movements_no_delete
BEFORE DELETE ON stock_lot_movements
BEGIN
  SELECT RAISE(ABORT, 'Stock lot movements are immutable');
END;

ALTER TABLE serials ADD COLUMN warranty_ends_at TEXT;

WITH incoming AS (
  SELECT l.id AS ledger_id, l.tenant_id, l.sku_id, l.warehouse_id, l.location_id,
         l.document_id, l.count_id, l.quantity, l.created_at,
         b.on_hand, s.warranty_months,
         COALESCE(d.received_at, d.posted_at, l.created_at) AS received_at,
         CASE
           WHEN l.kind = 'transfer_receive' THEN 'transfer'
           WHEN l.kind = 'adjustment' THEN 'adjustment'
           WHEN l.kind = 'count_adjustment' THEN 'count'
           ELSE 'receipt'
         END AS provenance,
         (
           SELECT line.id
           FROM stock_document_lines line
           WHERE line.tenant_id = l.tenant_id
             AND line.document_id = l.document_id
             AND line.sku_id = l.sku_id
             AND line.location_id = l.location_id
           ORDER BY line.id
           LIMIT 1
         ) AS source_line_id,
         COALESCE(SUM(l.quantity) OVER (
           PARTITION BY l.tenant_id, l.warehouse_id, l.location_id, l.sku_id
           ORDER BY l.sequence DESC
           ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
         ), 0) AS newer_quantity
  FROM ledger l
  JOIN balances b
    ON b.tenant_id = l.tenant_id
   AND b.warehouse_id = l.warehouse_id
   AND b.location_id = l.location_id
   AND b.sku_id = l.sku_id
  JOIN inventory_skus s ON s.tenant_id = l.tenant_id AND s.id = l.sku_id
  LEFT JOIN stock_documents d ON d.tenant_id = l.tenant_id AND d.id = l.document_id
  LEFT JOIN stock_counts c ON c.tenant_id = l.tenant_id AND c.id = l.count_id
  WHERE l.quantity > 0
    AND s.serial_tracked = 0
    AND (
      (l.kind = 'receipt' AND d.status = 'posted')
      OR (l.kind = 'adjustment' AND d.status = 'posted')
      OR (l.kind = 'transfer_receive' AND d.status = 'received')
      OR (l.kind = 'count_adjustment' AND c.status = 'approved')
    )
),
allocated AS (
  SELECT *, MIN(quantity, MAX(0, on_hand - newer_quantity)) AS remaining_quantity
  FROM incoming
)
INSERT INTO stock_lots(
  id, tenant_id, sku_id, warehouse_id, location_id, source_document_id, source_line_id,
  received_at, warranty_months, warranty_ends_at, quantity_received, quantity_remaining,
  provenance, created_at
)
SELECT 'lot-' || ledger_id, tenant_id, sku_id, warehouse_id, location_id, document_id, source_line_id,
       received_at, warranty_months,
       CASE
         WHEN warranty_months IS NULL OR warranty_months = 0 THEN NULL
         ELSE date(
           received_at,
           'start of month',
           printf('+%d months', warranty_months),
           printf(
             '+%d days',
             MIN(
               CAST(strftime('%d', received_at) AS INTEGER) - 1,
               CAST(strftime('%d', date(
                 received_at, 'start of month', printf('+%d months', warranty_months),
                 '+1 month', '-1 day'
               )) AS INTEGER) - 1
             )
           )
         ) || 'T' || substr(received_at, 12)
       END,
       remaining_quantity, remaining_quantity, provenance, created_at
FROM allocated
WHERE remaining_quantity > 0
  AND NOT EXISTS (
    SELECT 1 FROM stock_lots existing
    WHERE existing.tenant_id = allocated.tenant_id
      AND existing.id = 'lot-' || allocated.ledger_id
  );

INSERT INTO stock_lot_movements(
  id, tenant_id, lot_id, ledger_id, document_id, count_id, quantity, kind, created_at
)
SELECT 'lot-movement-' || l.id, l.tenant_id, 'lot-' || l.id, l.id, l.document_id, l.count_id,
       MIN(l.quantity, MAX(0, b.on_hand - COALESCE((
         SELECT SUM(newer.quantity) FROM ledger newer
         WHERE newer.tenant_id = l.tenant_id
           AND newer.warehouse_id = l.warehouse_id
           AND newer.location_id = l.location_id
           AND newer.sku_id = l.sku_id
           AND newer.sequence > l.sequence
           AND newer.quantity > 0
           AND (
             newer.kind = 'receipt'
             OR newer.kind = 'adjustment'
             OR newer.kind = 'transfer_receive'
             OR newer.kind = 'count_adjustment'
           )
       ), 0))),
       CASE
         WHEN l.kind = 'transfer_receive' THEN 'transfer_receive'
         WHEN l.kind = 'adjustment' THEN 'adjustment'
         WHEN l.kind = 'count_adjustment' THEN 'count_adjustment'
         ELSE 'receipt'
       END,
       l.created_at
FROM ledger l
JOIN balances b
  ON b.tenant_id = l.tenant_id
 AND b.warehouse_id = l.warehouse_id
 AND b.location_id = l.location_id
 AND b.sku_id = l.sku_id
JOIN inventory_skus s ON s.tenant_id = l.tenant_id AND s.id = l.sku_id
LEFT JOIN stock_documents d ON d.tenant_id = l.tenant_id AND d.id = l.document_id
LEFT JOIN stock_counts c ON c.tenant_id = l.tenant_id AND c.id = l.count_id
WHERE l.quantity > 0
  AND s.serial_tracked = 0
  AND (
    (l.kind = 'receipt' AND d.status = 'posted')
    OR (l.kind = 'adjustment' AND d.status = 'posted')
    OR (l.kind = 'transfer_receive' AND d.status = 'received')
    OR (l.kind = 'count_adjustment' AND c.status = 'approved')
  )
  AND EXISTS (
    SELECT 1 FROM stock_lots lot
    WHERE lot.tenant_id = l.tenant_id AND lot.id = 'lot-' || l.id
  )
  AND NOT EXISTS (
    SELECT 1 FROM stock_lot_movements existing
    WHERE existing.tenant_id = l.tenant_id AND existing.ledger_id = l.id
  );

INSERT INTO stock_lots(
  id, tenant_id, sku_id, warehouse_id, location_id, received_at, warranty_months,
  warranty_ends_at, quantity_received, quantity_remaining, provenance, created_at
)
SELECT 'backfill-' || lower(hex(randomblob(16))), b.tenant_id, b.sku_id, b.warehouse_id,
       b.location_id, b.updated_at, s.warranty_months,
       CASE
         WHEN s.warranty_months IS NULL OR s.warranty_months = 0 THEN NULL
         ELSE date(
           b.updated_at, 'start of month', printf('+%d months', s.warranty_months),
           printf(
             '+%d days',
             MIN(
               CAST(strftime('%d', b.updated_at) AS INTEGER) - 1,
               CAST(strftime('%d', date(
                 b.updated_at, 'start of month', printf('+%d months', s.warranty_months),
                 '+1 month', '-1 day'
               )) AS INTEGER) - 1
             )
           )
         ) || 'T' || substr(b.updated_at, 12)
       END,
       b.on_hand - COALESCE((
         SELECT SUM(lot.quantity_remaining)
         FROM stock_lots lot
         WHERE lot.tenant_id = b.tenant_id
           AND lot.warehouse_id = b.warehouse_id
           AND lot.location_id = b.location_id
           AND lot.sku_id = b.sku_id
       ), 0),
       b.on_hand - COALESCE((
         SELECT SUM(lot.quantity_remaining)
         FROM stock_lots lot
         WHERE lot.tenant_id = b.tenant_id
           AND lot.warehouse_id = b.warehouse_id
           AND lot.location_id = b.location_id
           AND lot.sku_id = b.sku_id
       ), 0),
       'backfill_estimated', b.updated_at
FROM balances b
JOIN inventory_skus s ON s.tenant_id = b.tenant_id AND s.id = b.sku_id
WHERE b.on_hand > 0
  AND s.serial_tracked = 0
  AND b.on_hand > COALESCE((
    SELECT SUM(lot.quantity_remaining)
    FROM stock_lots lot
    WHERE lot.tenant_id = b.tenant_id
      AND lot.warehouse_id = b.warehouse_id
      AND lot.location_id = b.location_id
      AND lot.sku_id = b.sku_id
  ), 0);

UPDATE serials
SET warranty_ends_at = (
  SELECT CASE
    WHEN sku.warranty_months IS NULL OR sku.warranty_months = 0 THEN NULL
    ELSE date(
      serials.received_at,
      'start of month',
      printf('+%d months', sku.warranty_months),
      printf(
        '+%d days',
        MIN(
          CAST(strftime('%d', serials.received_at) AS INTEGER) - 1,
          CAST(strftime('%d', date(
            serials.received_at, 'start of month', printf('+%d months', sku.warranty_months),
            '+1 month', '-1 day'
          )) AS INTEGER) - 1
        )
      )
    ) || 'T' || substr(serials.received_at, 12)
  END
  FROM inventory_skus sku
  WHERE sku.tenant_id = serials.tenant_id AND sku.id = serials.sku_id
)
WHERE tenant_id IN (SELECT id FROM tenants);

UPDATE serial_issues
SET warranty_ends_at = (
  SELECT serial.warranty_ends_at
  FROM serials serial
  WHERE serial.tenant_id = serial_issues.tenant_id AND serial.id = serial_issues.serial_id
)
WHERE tenant_id IN (SELECT id FROM tenants);

UPDATE warranties
SET warranty_ends_at = (
      SELECT issue.warranty_ends_at
      FROM serial_issues issue
      WHERE issue.tenant_id = warranties.tenant_id
        AND issue.serial_id = warranties.serial_id
        AND (
          warranties.source_issue_document_id IS NULL
          OR issue.document_id = warranties.source_issue_document_id
        )
      ORDER BY issue.sequence DESC
      LIMIT 1
    ),
    warranty_valid_at_intake = CASE
      WHEN warranties.received_from_customer_at IS NOT NULL
       AND warranties.received_from_customer_at <= (
         SELECT issue.warranty_ends_at
         FROM serial_issues issue
         WHERE issue.tenant_id = warranties.tenant_id
           AND issue.serial_id = warranties.serial_id
           AND (
             warranties.source_issue_document_id IS NULL
             OR issue.document_id = warranties.source_issue_document_id
           )
         ORDER BY issue.sequence DESC
         LIMIT 1
       )
      THEN 1 ELSE 0
    END
WHERE tenant_id IN (SELECT id FROM tenants);
