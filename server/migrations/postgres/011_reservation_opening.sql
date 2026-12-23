ALTER TABLE ledger ADD FOREIGN KEY (tenant_id,reservation_id)
  REFERENCES reservations(tenant_id,id) ON DELETE RESTRICT;

-- Carry only outstanding units. The actor is the original reservation creator.
INSERT INTO ledger (
  id,tenant_id,warehouse_id,location_id,sku_id,kind,quantity,value_change,
  on_hand_after,value_after,actor_id,created_at,reservation_id,reserved_delta,reserved_after
)
SELECT 'opening-' || r.id,r.tenant_id,r.warehouse_id,r.location_id,r.sku_id,
  'reservation_opening',0,0,b.on_hand,b.inventory_value,r.created_by,
  to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),r.id,r.quantity_remaining,
  SUM(r.quantity_remaining) OVER (
    PARTITION BY r.tenant_id,r.warehouse_id,r.location_id,r.sku_id
    ORDER BY r.created_at,r.id ROWS UNBOUNDED PRECEDING
  )
FROM reservations r JOIN balances b
  ON b.tenant_id=r.tenant_id AND b.warehouse_id=r.warehouse_id
  AND b.location_id=r.location_id AND b.sku_id=r.sku_id
WHERE r.status IN ('active','partial') AND r.quantity_remaining>0
  AND NOT EXISTS (
    SELECT 1 FROM ledger l WHERE l.tenant_id=r.tenant_id AND l.reservation_id=r.id
  )
ORDER BY r.tenant_id,r.warehouse_id,r.location_id,r.sku_id,r.created_at,r.id;
