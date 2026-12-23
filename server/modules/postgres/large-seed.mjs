import { randomUUID } from 'node:crypto'
import { createAccounts } from '../accounts/service.mjs'
import { migrate } from './migrate.mjs'

export async function seedLarge(client, source, actionAt, withManager = false) {
  const accounts = createAccounts(source)
  const users = Array.from({ length: 50 }, (_, i) => ({
    email: 'bench' + i + '@example.test',
    password: randomUUID() + 'Aa1!',
  }))
  const { actor } = await accounts.register({
    ...users[0],
    name: 'Chủ kho',
    companyName: 'Kho thử tải',
  })
  for (const [i, login] of users.entries()) {
    if (!i) continue
    const { user } = await accounts.createUser(actor, {
      ...login,
      name: 'Quản lý ' + i,
      role: 'admin',
    })
    if (actionAt(i) === 'confirm') {
      await accounts.updateUserPermissions(actor, user.id, {
        overrides: ['salesOrder.confirm', 'reservation.create'].map((permission) => ({
          permission,
          granted: true,
        })),
      })
    }
  }
  const manager = { email: 'restricted@example.test', password: randomUUID() + 'Aa1!' }
  if (withManager)
    await accounts.createUser(actor, { ...manager, name: 'Restricted manager', role: 'manager' })
  const { tenantId, userId } = actor
  await migrate(client, { source, tenantIds: [tenantId] })
  const {
    rows: [location],
  } = await client.query(
    'SELECT id,warehouse_id FROM locations WHERE tenant_id=$1 AND is_default=1',
    [tenantId],
  )
  await client.query("SET TIME ZONE 'UTC'")
  const sql = (query) => client.query(query, [tenantId])
  await client.query('BEGIN')
  try {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('smartsales:writer'))")
    await sql(`INSERT INTO inventory_skus (tenant_id,id,sku,name,cost,price,price_known,created_at)
      SELECT tenant_id,'S'||i,'SP-'||i,
        (ARRAY['Đèn LED','Cảm biến','Camera','Ổ cắm','Công tắc'])[1+i%5]||' '||i,
        50000+i%100*10000,65000+i%100*13000,1,
        to_char(now()-interval '180 days','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      FROM locations CROSS JOIN generate_series(1,10000) i WHERE tenant_id=$1 AND is_default=1`)
    await client.query(
      `INSERT INTO stock_documents
      (tenant_id,id,number,type,warehouse_id,created_by,created_at)
      SELECT tenant_id,'R'||i,'PN-'||i,'receipt',$2,$3,created_at
      FROM inventory_skus CROSS JOIN generate_series(1,200) i WHERE tenant_id=$1 AND id='S1'`,
      [tenantId, location.warehouse_id, userId],
    )
    await client.query(
      `INSERT INTO stock_document_lines
      (tenant_id,id,document_id,sku_id,location_id,quantity,unit_cost,inventory_value)
      SELECT tenant_id,'L'||id,'R'||((substr(id,2)::int-1)/50+1),id,$2,100,cost,100*cost
      FROM inventory_skus WHERE tenant_id=$1`,
      [tenantId, location.id],
    )
    await client.query(
      `INSERT INTO stock_documents
      (tenant_id,id,number,type,warehouse_id,created_by,created_at)
      SELECT tenant_id,'D'||i,'PX-'||i,'issue',$2,$3,
        to_char(now()-(50001-i)*interval '5 minutes','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      FROM inventory_skus CROSS JOIN generate_series(1,45000) i WHERE tenant_id=$1 AND id='S1'`,
      [tenantId, location.warehouse_id, userId],
    )
    await client.query('ANALYZE inventory_skus, stock_documents')
    await client.query(
      `INSERT INTO sales_orders (tenant_id,id,number,warehouse_id,customer_reference,
      status,fulfillment_document_id,created_by,created_at,updated_at,confirmed_at,fulfilled_at)
      SELECT s.tenant_id,'O'||i,'DH-'||i,$2,'KH-'||(i%31001),
        CASE WHEN d.id IS NULL THEN 'draft' ELSE 'fulfilled' END,d.id,$3,stamp,stamp,d.created_at,d.created_at
      FROM inventory_skus s CROSS JOIN generate_series(1,50000) i
      CROSS JOIN LATERAL (SELECT to_char(now()-(50001-i)*interval '5 minutes','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS stamp) t
      LEFT JOIN stock_documents d ON d.tenant_id=s.tenant_id AND d.id='D'||i
      WHERE s.tenant_id=$1 AND s.id='S1'`,
      [tenantId, location.warehouse_id, userId],
    )
    await client.query('ANALYZE sales_orders')
    // One to three distinct lines per order. The first 45,000 orders generate exactly 90,000 issues.
    await client.query(
      `INSERT INTO sales_order_lines
      (tenant_id,id,sales_order_id,warehouse_id,location_id,sku_id,sku_snapshot,name_snapshot,quantity,unit_price)
      SELECT o.tenant_id,o.id||'-'||j,o.id,o.warehouse_id,$2,s.id,s.sku,s.name,1+(i+j)%3,s.price
      FROM generate_series(1,50000) i CROSS JOIN LATERAL generate_series(1,1+(i-1)%3) j
      JOIN sales_orders o ON o.id='O'||i
      JOIN inventory_skus s ON s.tenant_id=o.tenant_id AND s.id='S'||(1+(i*37+j*193)%10000)
      WHERE o.tenant_id=$1`,
      [tenantId, location.id],
    )
    await client.query('ANALYZE sales_order_lines')
    await sql(`INSERT INTO stock_document_lines
      (tenant_id,id,document_id,sku_id,location_id,quantity,unit_cost,inventory_value)
      SELECT l.tenant_id,l.id,o.fulfillment_document_id,l.sku_id,l.location_id,l.quantity,s.cost,l.quantity*s.cost
      FROM sales_order_lines l JOIN sales_orders o ON o.tenant_id=l.tenant_id AND o.id=l.sales_order_id
      JOIN inventory_skus s ON s.tenant_id=l.tenant_id AND s.id=l.sku_id
      WHERE l.tenant_id=$1 AND o.status='fulfilled'`)
    await sql(`UPDATE stock_documents SET status='posted',approved_by=created_by,posted_by=created_by,
      approved_at=created_at,posted_at=created_at WHERE tenant_id=$1`)
    await sql(`INSERT INTO reservations (tenant_id,id,warehouse_id,location_id,sku_id,quantity,quantity_remaining,
      consumed_quantity,reference,status,created_at,expires_at,consumed_at,created_by)
      SELECT l.tenant_id,l.id,l.warehouse_id,l.location_id,l.sku_id,l.quantity,0,l.quantity,o.number,
      'consumed',o.created_at,o.updated_at,o.fulfilled_at,o.created_by
      FROM sales_order_lines l JOIN sales_orders o ON o.tenant_id=l.tenant_id AND o.id=l.sales_order_id
      WHERE l.tenant_id=$1 AND o.status='fulfilled'`)
    await sql(`INSERT INTO sales_order_line_reservations (tenant_id,sales_order_line_id,reservation_id,created_at)
      SELECT tenant_id,id,id,created_at FROM reservations WHERE tenant_id=$1`)
    await sql(`INSERT INTO reservation_allocations (tenant_id,document_line_id,reservation_id,quantity,consumed_at)
      SELECT tenant_id,id,id,quantity,consumed_at FROM reservations WHERE tenant_id=$1`)
    await client.query('ANALYZE stock_document_lines, stock_documents')
    await sql(`INSERT INTO ledger (tenant_id,id,warehouse_id,location_id,sku_id,document_id,kind,quantity,
      value_change,on_hand_after,value_after,actor_id,created_at)
      SELECT l.tenant_id,l.id,d.warehouse_id,l.location_id,l.sku_id,d.id,d.type,
        delta,delta*l.unit_cost,sum(delta) OVER w,(sum(delta) OVER w)*l.unit_cost,d.created_by,d.created_at
      FROM stock_document_lines l JOIN stock_documents d ON d.tenant_id=l.tenant_id AND d.id=l.document_id
      CROSS JOIN LATERAL (SELECT CASE WHEN d.type='receipt' THEN l.quantity ELSE -l.quantity END AS delta) q
      WHERE l.tenant_id=$1 WINDOW w AS (PARTITION BY l.sku_id ORDER BY d.created_at,l.id)
      ORDER BY d.created_at,l.id`)
    await sql(`INSERT INTO balances (tenant_id,warehouse_id,location_id,sku_id,on_hand,inventory_value,updated_at)
      SELECT tenant_id,warehouse_id,location_id,sku_id,sum(quantity),sum(value_change),max(created_at)
      FROM ledger WHERE tenant_id=$1 GROUP BY tenant_id,warehouse_id,location_id,sku_id`)
    await client.query('ANALYZE ledger, balances')
    await sql(`INSERT INTO stock_lots (tenant_id,id,sku_id,warehouse_id,location_id,source_document_id,
      source_line_id,received_at,quantity_received,quantity_remaining,created_at)
      SELECT b.tenant_id,b.sku_id,b.sku_id,b.warehouse_id,b.location_id,l.document_id,l.id,
        l.created_at,l.quantity,b.on_hand,l.created_at
      FROM balances b JOIN ledger l ON l.tenant_id=b.tenant_id AND l.sku_id=b.sku_id
      WHERE b.tenant_id=$1 AND l.kind='receipt'`)
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  }
  await client.query(
    'ANALYZE reservations, sales_order_line_reservations, stock_lots, reservation_allocations',
  )
  return { tenantId, users, manager }
}
