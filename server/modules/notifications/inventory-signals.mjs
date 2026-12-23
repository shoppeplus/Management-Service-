import { eventSchema } from './schema.mjs'

export async function inventorySignals({ scope, all, emit, actor }) {
  const { admin, product, team, permissions } = scope
  const tenant = actor.tenantId
  const stock = await all(
    `WITH stock AS (
  SELECT sku_id,SUM(on_hand-reserved-damaged-warranty) AS qty FROM balances WHERE tenant_id=? GROUP BY sku_id
 ), bundles AS (
  SELECT c.bundle_sku_id,MIN(COALESCE(b.qty,0)/c.quantity) AS qty FROM sku_bundle_components c
  LEFT JOIN inventory_skus p ON p.tenant_id=c.tenant_id AND p.id=c.component_sku_id AND p.active=1
  LEFT JOIN stock b ON b.sku_id=p.id WHERE c.tenant_id=? GROUP BY c.bundle_sku_id
 )
 SELECT * FROM (SELECT s.id,s.sku,s.category,s.sub_category,s.reorder_point,
  CASE WHEN json_valid(s.metadata_json) THEN json_extract(s.metadata_json,'$.imageUrl') END AS image,
  COALESCE(CASE WHEN s.fulfillment_mode='bundle' THEN k.qty ELSE b.qty END,0) AS available
 FROM inventory_skus s LEFT JOIN stock b ON b.sku_id=s.id LEFT JOIN bundles k ON k.bundle_sku_id=s.id
 WHERE s.tenant_id=? AND s.active=1) inventory WHERE available<=reorder_point`,
    tenant,
    tenant,
  )
  for (const row of stock) {
    if (!product(row)) continue
    const out = row.available <= 0
    const image = eventSchema.shape.thumbnailUrl.safeParse(row.image)
    await emit(
      'inventory_alert',
      out ? 'empty' : 'low',
      row.id,
      row.sku,
      out ? 'Đã hết hàng.' : `Sắp hết hàng, còn ${row.available} sản phẩm có thể bán.`,
      out ? 'Out of stock.' : `Low stock, ${row.available} available.`,
      '/inventory/stock',
      undefined,
      image.success ? image.data : null,
    )
  }
  const documents = await all(
    `SELECT d.id,d.number,d.status,d.created_by,d.posted_at,s.category,s.sub_category,'doc' AS kind
 FROM stock_documents d LEFT JOIN stock_document_lines l ON l.tenant_id=d.tenant_id AND l.document_id=d.id
 LEFT JOIN inventory_skus s ON s.tenant_id=l.tenant_id AND s.id=l.sku_id
 WHERE d.tenant_id=? AND (d.status='draft' OR (d.status='posted' AND datetime(d.posted_at)>datetime('now','-7 days')))
 UNION ALL SELECT d.id,d.number,d.status,d.created_by,NULL,s.category,s.sub_category,'po'
 FROM purchase_orders d LEFT JOIN purchase_order_lines l ON l.tenant_id=d.tenant_id AND l.purchase_order_id=d.id
 LEFT JOIN inventory_skus s ON s.tenant_id=l.tenant_id AND s.id=l.sku_id WHERE d.tenant_id=? AND d.status='draft'`,
    tenant,
  )
  const seen = new Set()
  for (const row of documents) {
    if (!product(row) && !team(row.created_by)) continue
    if (seen.has(row.kind + row.id)) continue
    seen.add(row.kind + row.id)
    const po = row.kind === 'po'
    if (row.status === 'posted')
      await emit(
        'inventory_activity',
        'posted',
        row.id,
        row.number,
        'Chứng từ kho đã ghi sổ.',
        'Stock document posted.',
        '/inventory/documents',
        row.posted_at,
      )
    else if (admin || permissions.includes(po ? 'purchaseOrder.approve' : 'document.approve'))
      await emit(
        'inventory_alert',
        row.kind,
        row.id,
        row.number,
        po ? 'Đơn mua hàng đang chờ duyệt.' : 'Chứng từ kho đang chờ duyệt.',
        po ? 'Purchase order awaiting approval.' : 'Stock document awaiting approval.',
        po ? '/inventory/purchasing' : '/inventory/documents',
      )
  }
  const expiring = await all(
    `SELECT r.id,r.serial_number AS title,r.warranty_ends_at AS expiry,s.category,s.sub_category,'serial' AS kind
  FROM serials r JOIN inventory_skus s ON s.tenant_id=r.tenant_id AND s.id=r.sku_id
  WHERE r.tenant_id=? AND r.status='in_stock' AND date(r.warranty_ends_at) BETWEEN date('now') AND date('now','+30 days')
  UNION ALL SELECT r.id,s.sku,r.warranty_ends_at,s.category,s.sub_category,'lot' FROM stock_lots r
  JOIN inventory_skus s ON s.tenant_id=r.tenant_id AND s.id=r.sku_id
  WHERE r.tenant_id=? AND r.quantity_remaining>0 AND s.serial_tracked=0 AND date(r.warranty_ends_at) BETWEEN date('now') AND date('now','+30 days')`,
    tenant,
  )
  for (const row of expiring)
    if (product(row))
      await emit(
        'warranty_alert',
        row.kind,
        row.id,
        row.title,
        'Bảo hành sẽ hết hạn trong 30 ngày tới.',
        'Warranty expires within 30 days.',
        '/inventory/audit?tab=serials',
      )
  const repairs = await all(`SELECT w.id,s.sku,s.category,s.sub_category FROM warranties w
 LEFT JOIN serials r ON r.tenant_id=w.tenant_id AND r.id=w.serial_id
 LEFT JOIN sales_order_lines l ON l.tenant_id=w.tenant_id AND l.id=w.sales_order_line_id
 LEFT JOIN inventory_skus s ON s.tenant_id=w.tenant_id AND s.id=COALESCE(r.sku_id,l.sku_id)
 WHERE w.tenant_id=? AND w.status IN ('received','repairing') AND datetime(w.updated_at)<datetime('now','-7 days')`)
  for (const row of repairs)
    if (product(row))
      await emit(
        'warranty_alert',
        'repair',
        row.id,
        row.sku || row.id,
        'Phiếu bảo hành chưa cập nhật hơn 7 ngày.',
        'Warranty case inactive for over 7 days.',
        '/inventory/audit?tab=serials',
      )
}
