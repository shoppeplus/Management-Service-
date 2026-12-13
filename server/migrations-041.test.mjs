import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { openDatabase } from './database.mjs'

describe('migration 041-043 stock lot and warranty backfill', () => {
  it('preserves balances while labeling inferred lots and warranty dates', () => {
    const directory = mkdtempSync(join(tmpdir(), 'migration-041-'))
    const path = join(directory, 'inventory.sqlite')
    let db = new DatabaseSync(path)
    try {
      db.exec(`PRAGMA foreign_keys=ON;
        CREATE TABLE schema_migrations(
          version TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TEXT NOT NULL
        );`)
      const migrations = readdirSync(new URL('./migrations/', import.meta.url))
        .filter(
          (file) =>
            /^\d+.*\.sql$/.test(file) && file < '041_stock_lots_and_warranty_from_receipt.sql',
        )
        .sort()
      for (const file of migrations) {
        const sql = readFileSync(new URL(`./migrations/${file}`, import.meta.url), 'utf8')
        const foreignKeysOff = /^\s*PRAGMA foreign_keys\s*=\s*OFF\s*;/i.test(sql)
        if (foreignKeysOff) db.exec('PRAGMA foreign_keys=OFF')
        try {
          db.exec('BEGIN IMMEDIATE')
          db.exec(sql)
          db.prepare('INSERT INTO schema_migrations VALUES(?,?,?)').run(
            file,
            createHash('sha256').update(sql).digest('hex'),
            '2026-01-01T00:00:00Z',
          )
          db.exec('COMMIT')
          if (foreignKeysOff && db.prepare('PRAGMA foreign_key_check').all().length)
            throw new Error(`Foreign key check failed after migration: ${file}`)
        } catch (error) {
          db.exec('ROLLBACK')
          throw error
        } finally {
          if (foreignKeysOff) db.exec('PRAGMA foreign_keys=ON')
        }
      }

      db.exec(`
        INSERT INTO tenants(id,name,config_json,created_at) VALUES
          ('t','Tenant','{}','2026-01-01T00:00:00Z'),
          ('tb','Other tenant','{}','2026-01-01T00:00:00Z');
        INSERT INTO users(id,tenant_id,name,role) VALUES
          ('u','t','Owner','owner'),('ub','tb','Owner B','owner');
        INSERT INTO warehouses(id,tenant_id,code,name,created_at) VALUES
          ('w','t','MAIN','Main','2026-01-01T00:00:00Z'),
          ('wb','tb','MAIN','Main B','2026-01-01T00:00:00Z');
        INSERT INTO locations(id,tenant_id,warehouse_id,code,name,is_default) VALUES
          ('l','t','w','A1','A1',1),('lb','tb','wb','A1','A1',1);
        INSERT INTO inventory_skus(id,tenant_id,sku,name,warranty_months,cost,created_at) VALUES
          ('s','t','ITEM','Item',12,100,'2026-01-01T00:00:00Z'),
          ('missing','t','MISSING','No ledger source',12,110,'2026-01-01T00:00:00Z'),
          ('serial-sku','t','DEVICE','Issued device',12,500,'2026-01-01T00:00:00Z'),
          ('sb','tb','ITEM','Same SKU in other tenant',12,100,'2026-01-01T00:00:00Z');
        INSERT INTO stock_documents(
          id,tenant_id,number,type,status,warehouse_id,reference,reason,created_by,created_at,
          posted_at,received_at,return_to_stock
        ) VALUES
          ('r1','t','R1','receipt','posted','w','','','u','2024-01-01T00:00:00Z','2024-01-01T00:00:00Z','2024-01-01T00:00:00Z',0),
          ('r2','t','R2','receipt','posted','w','','','u','2024-06-01T00:00:00Z','2024-06-01T00:00:00Z','2024-06-01T00:00:00Z',0),
          ('issue','t','I1','issue','posted','w','','','u','2024-07-01T00:00:00Z','2024-07-01T00:00:00Z',NULL,0),
          ('return','t','RET','receipt','posted','w','I1','Customer return','u','2024-08-01T00:00:00Z','2024-08-01T00:00:00Z','2024-08-01T00:00:00Z',1),
          ('serial-receipt','t','SR','receipt','posted','w','','','u','2024-01-15T00:00:00Z','2024-01-15T00:00:00Z','2024-01-15T00:00:00Z',0),
          ('serial-issue','t','SI','issue','posted','w','','','u','2025-03-01T00:00:00Z','2025-03-01T00:00:00Z',NULL,0),
          ('rb','tb','RB','receipt','posted','wb','','','ub','2024-01-01T00:00:00Z','2024-01-01T00:00:00Z','2024-01-01T00:00:00Z',0);
        INSERT INTO stock_document_lines(
          id,tenant_id,document_id,sku_id,location_id,quantity,unit_cost,inventory_value,serial_numbers_json
        ) VALUES
          ('r1l','t','r1','s','l',3,100,300,'[]'),
          ('r2l','t','r2','s','l',7,100,700,'[]'),
          ('il','t','issue','s','l',4,0,400,'[]'),
          ('retl','t','return','s','l',1,100,100,'[]'),
          ('srl','t','serial-receipt','serial-sku','l',1,500,500,'["SER-1"]'),
          ('sil','t','serial-issue','serial-sku','l',1,0,500,'["SER-1"]'),
          ('rbl','tb','rb','sb','lb',2,100,200,'[]');
        INSERT INTO stock_document_returns(tenant_id,document_id,source_document_id)
          VALUES('t','return','issue');
        INSERT INTO ledger(
          id,tenant_id,warehouse_id,location_id,sku_id,document_id,kind,quantity,value_change,
          on_hand_after,value_after,actor_id,created_at
        ) VALUES
          ('l1','t','w','l','s','r1','receipt',3,300,3,300,'u','2024-01-01T00:00:00Z'),
          ('l2','t','w','l','s','r2','receipt',7,700,10,1000,'u','2024-06-01T00:00:00Z'),
          ('l3','t','w','l','s','issue','issue',-4,-400,6,600,'u','2024-07-01T00:00:00Z'),
          ('l4','t','w','l','s','return','receipt',1,100,7,700,'u','2024-08-01T00:00:00Z'),
          ('ls1','t','w','l','serial-sku','serial-receipt','receipt',1,500,1,500,'u','2024-01-15T00:00:00Z'),
          ('ls2','t','w','l','serial-sku','serial-issue','issue',-1,-500,0,0,'u','2025-03-01T00:00:00Z'),
          ('lb1','tb','wb','lb','sb','rb','receipt',2,200,2,200,'ub','2024-01-01T00:00:00Z');
        INSERT INTO balances(
          tenant_id,warehouse_id,location_id,sku_id,on_hand,reserved,inventory_value,updated_at
        ) VALUES
          ('t','w','l','s',7,4,700,'2024-08-01T00:00:00Z'),
          ('t','w','l','missing',5,0,550,'2024-08-01T00:00:00Z'),
          ('t','w','l','serial-sku',0,0,0,'2025-03-01T00:00:00Z'),
          ('tb','wb','lb','sb',2,0,200,'2024-01-01T00:00:00Z');
        INSERT INTO reservations(
          id,tenant_id,warehouse_id,location_id,sku_id,quantity,quantity_remaining,
          consumed_quantity,released_quantity,reference,status,created_at,expires_at,created_by
        ) VALUES
          ('active','t','w','l','s',2,2,0,0,'SO-A','active','2024-08-01T00:00:00Z','2024-08-03T00:00:00Z','u'),
          ('partial','t','w','l','s',3,2,1,0,'SO-B','partial','2024-08-01T00:00:00Z','2024-08-03T00:00:00Z','u');
        INSERT INTO serials(
          id,tenant_id,sku_id,serial_number,warehouse_id,location_id,status,received_at,updated_at
        ) VALUES('serial','t','serial-sku','SER-1','w','l','issued','2024-01-15T00:00:00Z','2025-03-01T00:00:00Z');
        INSERT INTO serial_issues(
          tenant_id,serial_id,document_id,line_id,unit_value,created_at,warranty_months
        ) VALUES('t','serial','serial-issue','sil',500,'2025-03-01T00:00:00Z',12);
        INSERT INTO warranties(
          id,tenant_id,serial_id,customer_name,issue,status,history_json,created_at,updated_at,
          received_from_customer_at,source_issue_document_id
        ) VALUES('warranty','t','serial','Customer','Failure','received','[]',
          '2025-10-01T00:00:00Z','2025-10-01T00:00:00Z','2025-10-01T00:00:00Z','serial-issue');
      `)
      const before = db
        .prepare(
          'SELECT sku_id,on_hand,reserved,inventory_value FROM balances WHERE tenant_id=? ORDER BY sku_id',
        )
        .all('t')
      db.close()
      db = openDatabase(path)

      expect(
        db
          .prepare(
            'SELECT sku_id,on_hand,reserved,inventory_value FROM balances WHERE tenant_id=? ORDER BY sku_id',
          )
          .all('t'),
      ).toEqual(before)
      expect(
        db
          .prepare(
            'SELECT sku_id,SUM(quantity) AS quantity,SUM(value_change) AS value FROM ledger WHERE tenant_id=? GROUP BY sku_id ORDER BY sku_id',
          )
          .all('t'),
      ).toEqual([
        { sku_id: 's', quantity: 7, value: 700 },
        { sku_id: 'serial-sku', quantity: 0, value: 0 },
      ])
      expect(
        db
          .prepare(
            'SELECT source_document_id,quantity_received,quantity_remaining,provenance FROM stock_lots WHERE tenant_id=? AND sku_id=? ORDER BY source_document_id',
          )
          .all('t', 's'),
      ).toEqual([
        {
          source_document_id: 'r2',
          quantity_received: 6,
          quantity_remaining: 6,
          provenance: 'receipt',
        },
        {
          source_document_id: 'return',
          quantity_received: 1,
          quantity_remaining: 1,
          provenance: 'receipt',
        },
      ])
      expect(
        db
          .prepare(
            'SELECT quantity_received,quantity_remaining,provenance,source_document_id FROM stock_lots WHERE tenant_id=? AND sku_id=?',
          )
          .get('t', 'missing'),
      ).toMatchObject({
        quantity_received: 5,
        quantity_remaining: 5,
        provenance: 'backfill_estimated',
        source_document_id: null,
      })
      expect(
        db
          .prepare(
            'SELECT id,status,quantity_remaining FROM reservations WHERE tenant_id=? ORDER BY id',
          )
          .all('t'),
      ).toEqual([
        { id: 'active', status: 'active', quantity_remaining: 2 },
        { id: 'partial', status: 'partial', quantity_remaining: 2 },
      ])
      expect(
        db
          .prepare(
            'SELECT SUM(quantity_remaining) AS quantity FROM stock_lots WHERE tenant_id=? AND sku_id=?',
          )
          .get('t', 's').quantity,
      ).toBe(7)
      expect(
        db
          .prepare(
            `SELECT COUNT(*) AS count FROM stock_lot_movements movement
             JOIN stock_lots lot ON lot.tenant_id=movement.tenant_id AND lot.id=movement.lot_id
             WHERE movement.tenant_id=? AND lot.sku_id=? AND movement.kind=?`,
          )
          .get('t', 's', 'issue').count,
      ).toBe(0)
      expect(
        db
          .prepare(
            'SELECT quantity_remaining,provenance FROM stock_lots WHERE tenant_id=? AND sku_id=?',
          )
          .get('tb', 'sb'),
      ).toEqual({ quantity_remaining: 2, provenance: 'receipt' })
      expect(
        db
          .prepare(
            'SELECT status,warehouse_id,location_id,warranty_ends_at FROM serials WHERE tenant_id=? AND id=?',
          )
          .get('t', 'serial'),
      ).toEqual({
        status: 'issued',
        warehouse_id: 'w',
        location_id: 'l',
        warranty_ends_at: '2025-01-15T00:00:00Z',
      })
      expect(
        db
          .prepare(
            'SELECT warranty_ends_at,warranty_valid_at_intake,reconciliation_status FROM warranties WHERE tenant_id=? AND id=?',
          )
          .get('t', 'warranty'),
      ).toEqual({
        warranty_ends_at: '2025-01-15T00:00:00Z',
        warranty_valid_at_intake: 0,
        reconciliation_status: 'pending_reconciliation',
      })
      expect(
        db
          .prepare(
            'SELECT warranty_months,warranty_ends_at,sales_order_line_id FROM serial_issues WHERE tenant_id=? AND serial_id=?',
          )
          .get('t', 'serial'),
      ).toEqual({
        warranty_months: 12,
        warranty_ends_at: '2025-01-15T00:00:00Z',
        sales_order_line_id: null,
      })
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([])

      db.close()
      db = openDatabase(path)
      expect(db.prepare('SELECT COUNT(*) AS count FROM stock_lots').get().count).toBe(4)
      expect(
        db
          .prepare('SELECT warranty_ends_at FROM warranties WHERE tenant_id=? AND id=?')
          .get('t', 'warranty').warranty_ends_at,
      ).toBe('2025-01-15T00:00:00Z')
    } finally {
      db.close()
      rmSync(directory, { recursive: true, force: true })
    }
  })
})
