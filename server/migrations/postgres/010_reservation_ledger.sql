-- Also applied before copying SQLite rows into a fresh PostgreSQL database.
ALTER TABLE ledger
  DROP CONSTRAINT IF EXISTS ledger_quantity_check,
  DROP CONSTRAINT IF EXISTS ledger_check,
  ADD COLUMN reservation_id TEXT,
  ADD COLUMN reserved_delta BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN reserved_after BIGINT,
  ADD CONSTRAINT ledger_movement_check CHECK (
    (reservation_id IS NULL AND reserved_delta = 0 AND reserved_after IS NULL
      AND kind NOT IN ('reserved','released','reservation_expired','reservation_consumed','reservation_opening')
      AND (quantity <> 0 OR kind = 'quality_reclassify'))
    OR
    (reservation_id IS NOT NULL AND quantity = 0 AND value_change = 0
      AND reserved_after IS NOT NULL AND reserved_after BETWEEN 0 AND on_hand_after
      AND ((kind IN ('reserved','reservation_opening') AND reserved_delta > 0)
        OR (kind IN ('released','reservation_expired','reservation_consumed') AND reserved_delta < 0)))
  );
CREATE INDEX ledger_reservation ON ledger(tenant_id,reservation_id,sequence) WHERE reservation_id IS NOT NULL;
