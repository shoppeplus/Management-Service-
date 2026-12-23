import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { openDatabase } from './database.mjs'

function withDatabaseEnvironment(nodeEnv, work, allowSqlite = false) {
  const previous = {
    nodeEnv: process.env.NODE_ENV,
    databaseUrl: process.env.DATABASE_URL,
    allowSqlite: process.env.ALLOW_SQLITE_IN_PRODUCTION,
  }
  process.env.NODE_ENV = nodeEnv
  delete process.env.DATABASE_URL
  delete process.env.ALLOW_SQLITE_IN_PRODUCTION
  if (allowSqlite) process.env.ALLOW_SQLITE_IN_PRODUCTION = 'true'
  try {
    return work()
  } finally {
    if (previous.nodeEnv === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previous.nodeEnv
    if (previous.databaseUrl === undefined) delete process.env.DATABASE_URL
    else process.env.DATABASE_URL = previous.databaseUrl
    if (previous.allowSqlite === undefined) delete process.env.ALLOW_SQLITE_IN_PRODUCTION
    else process.env.ALLOW_SQLITE_IN_PRODUCTION = previous.allowSqlite
  }
}

describe('Inventory schema upgrades', () => {
  it('rejects tenantless AI inbox settings', () => {
    const db = openDatabase()
    try {
      expect(() =>
        db.prepare('INSERT INTO ai_inbox_settings(tenant_id) VALUES(NULL)').run(),
      ).toThrow()
    } finally {
      db.close()
    }
  })

  it.each(['staging', 'production'])(
    'rejects DATABASE_URL in %s even with SQLite opt-in',
    (mode) => {
      withDatabaseEnvironment(mode, () => {
        process.env.DATABASE_URL = 'postgresql://localhost/smartsales'
        expect(() => openDatabase(':memory:', { allowSqliteInProduction: true }).close()).toThrow(
          /PostgreSQL adapter/,
        )
      })
    },
  )

  it('blocks SQLite startup in production until PostgreSQL is configured', () => {
    withDatabaseEnvironment('production', () => {
      expect(() => openDatabase()).toThrow(
        'Production startup blocked: PostgreSQL is required for staging/production',
      )
    })
  })

  it('blocks SQLite startup in staging until PostgreSQL is configured', () => {
    withDatabaseEnvironment('staging', () => {
      expect(() => openDatabase()).toThrow(
        'Production startup blocked: PostgreSQL is required for staging/production',
      )
    })
  })

  it.each(['production', 'staging'])('rejects legacy SQLite overrides in %s', (mode) => {
    withDatabaseEnvironment(
      mode,
      () => {
        expect(() => openDatabase().close()).toThrow(/PostgreSQL/)
      },
      true,
    )
    withDatabaseEnvironment(mode, () => {
      expect(() => openDatabase(':memory:', { allowSqliteInProduction: true }).close()).toThrow(
        /PostgreSQL/,
      )
    })
  })

  it('backfills first inbound timestamps while preserving customer profiles', () => {
    const directory = mkdtempSync(join(tmpdir(), 'customer-classification-upgrade-'))
    const path = join(directory, 'inventory.sqlite')
    let db = new DatabaseSync(path)
    try {
      db.exec(`PRAGMA foreign_keys=ON;
        CREATE TABLE schema_migrations(version TEXT PRIMARY KEY,checksum TEXT NOT NULL,applied_at TEXT NOT NULL);`)
      const migrations = readdirSync(new URL('./migrations/', import.meta.url))
        .filter((file) => /^\d+.*\.sql$/.test(file) && file < '034_customer_classification.sql')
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
            '2026-01-01T00:00:00.000Z',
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
        INSERT INTO tenants(id,name,created_at) VALUES('tenant-a','Tenant A','2026-01-01T00:00:00.000Z');
        INSERT INTO users(id,tenant_id,name,role) VALUES('owner-a','tenant-a','Owner','owner');
        INSERT INTO customers(id,tenant_id,name,created_at,updated_at)
          VALUES('customer-a','tenant-a','Customer','2026-01-01T00:00:00.000Z','2026-01-01T00:00:00.000Z');
        INSERT INTO customer_profiles(tenant_id,customer_id,status,source,created_at,updated_at)
          VALUES('tenant-a','customer-a','active','manual','2026-01-01T00:00:00.000Z','2026-01-01T00:00:00.000Z');
        INSERT INTO conversations(
          id,tenant_id,customer_id,channel,subject,last_message_at,due_at,created_at,updated_at
        ) VALUES('conversation-a','tenant-a','customer-a','livechat','Customer chat',
          '2026-01-03T00:00:00.000Z','2026-01-04T00:00:00.000Z',
          '2026-01-02T00:00:00.000Z','2026-01-03T00:00:00.000Z');
        INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
          VALUES('outgoing-a','tenant-a','conversation-a','outgoing','Reply',
            '2026-01-02T00:00:00.000Z','2026-01-02T00:00:00.000Z');
        INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
          VALUES('incoming-later','tenant-a','conversation-a','incoming','Later',
            '2026-01-03T00:00:00.000Z','2026-01-03T00:00:00.000Z');
        INSERT INTO messages(id,tenant_id,conversation_id,type,text,sent_at,created_at)
          VALUES('incoming-earlier','tenant-a','conversation-a','incoming','Earlier',
            '2026-01-02T12:00:00.000Z','2026-01-03T00:00:00.000Z');
      `)
      db.close()
      db = openDatabase(path)

      expect(
        db
          .prepare(
            `SELECT status,source,first_inbound_at,potential_status
             FROM customer_profiles WHERE tenant_id=? AND customer_id=?`,
          )
          .get('tenant-a', 'customer-a'),
      ).toEqual({
        status: 'active',
        source: 'manual',
        first_inbound_at: '2026-01-02T12:00:00.000Z',
        potential_status: 'unrated',
      })
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([])
    } finally {
      db.close()
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('removes legacy SerpAPI credentials when upgrading', () => {
    const directory = mkdtempSync(join(tmpdir(), 'integration-upgrade-'))
    const path = join(directory, 'inventory.sqlite')
    let db = openDatabase(path)
    try {
      db.prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)').run(
        'tenant',
        'Existing company',
        '2026-01-01T00:00:00Z',
      )
      db.prepare(
        `INSERT INTO integration_credentials(
          tenant_id,provider,ciphertext,nonce,auth_tag,account_name,created_at,updated_at
        ) VALUES('tenant','serpapi','ciphertext','nonce','tag','SerpAPI','2026-01-01T00:00:00Z','2026-01-01T00:00:00Z')`,
      ).run()
      db.prepare(
        "DELETE FROM schema_migrations WHERE version='015_remove_serpapi_credentials.sql'",
      ).run()
      db.close()
      db = openDatabase(path)

      expect(db.prepare('SELECT COUNT(*) AS total FROM integration_credentials').get().total).toBe(
        0,
      )
    } finally {
      db.close()
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('upgrades existing v1 balances and journal without resetting stock or identity', () => {
    const directory = mkdtempSync(join(tmpdir(), 'inventory-upgrade-'))
    const path = join(directory, 'inventory.sqlite')
    let db = new DatabaseSync(path)
    try {
      const sql = readFileSync(new URL('./migrations/001_inventory.sql', import.meta.url), 'utf8')
      db.exec(`PRAGMA foreign_keys=ON;
        CREATE TABLE schema_migrations(version TEXT PRIMARY KEY,checksum TEXT NOT NULL,applied_at TEXT NOT NULL);`)
      db.exec(sql)
      db.prepare('INSERT INTO schema_migrations VALUES(?,?,?)').run(
        '001_inventory.sql',
        createHash('sha256').update(sql).digest('hex'),
        '2026-01-01T00:00:00Z',
      )
      db.exec(`
        INSERT INTO tenants(id,name,created_at) VALUES('tenant','Existing company','2026-01-01T00:00:00Z');
        INSERT INTO users(id,tenant_id,name,role) VALUES('user','tenant','Owner','owner');
        INSERT INTO warehouses(id,tenant_id,code,name,created_at) VALUES('warehouse','tenant','OLD','Existing warehouse','2026-01-01T00:00:00Z');
        INSERT INTO locations(id,tenant_id,warehouse_id,code,name,is_default) VALUES('location','tenant','warehouse','DEFAULT','Existing location',1);
        INSERT INTO inventory_skus(id,tenant_id,sku,name,created_at) VALUES('sku','tenant','OLD-SKU','Existing item','2026-01-01T00:00:00Z');
        INSERT INTO inventory_skus(id,tenant_id,sku,name,price,created_at) VALUES('priced-sku','tenant','PRICED-SKU','Existing priced item',150000,'2026-01-01T00:00:00Z');
        INSERT INTO stock_documents(id,tenant_id,number,type,status,warehouse_id,created_by,created_at) VALUES('document','tenant','PN-OLD','receipt','posted','warehouse','user','2026-01-01T00:00:00Z');
        INSERT INTO stock_document_lines(id,tenant_id,document_id,sku_id,location_id,quantity,unit_cost) VALUES('immutable-line','tenant','document','sku','location',7,100);
        INSERT INTO balances(tenant_id,warehouse_id,location_id,sku_id,on_hand,reserved,inventory_value,updated_at) VALUES('tenant','warehouse','location','sku',7,2,700,'2026-01-01T00:00:00Z');
        INSERT INTO reservations(id,tenant_id,warehouse_id,location_id,sku_id,quantity,reference,status,created_at,created_by) VALUES('active-reservation','tenant','warehouse','location','sku',2,'SO-EXISTING','active','2026-01-01T00:00:00Z','user');
        INSERT INTO reservations(id,tenant_id,warehouse_id,location_id,sku_id,quantity,reference,status,created_at,released_at,created_by) VALUES('released-reservation','tenant','warehouse','location','sku',3,'SO-RELEASED','released','2026-01-01T00:00:00Z','2026-01-02T00:00:00Z','user');
        INSERT INTO ledger(id,tenant_id,warehouse_id,location_id,sku_id,document_id,kind,quantity,value_change,on_hand_after,value_after,actor_id,created_at)
          VALUES('ledger-original','tenant','warehouse','location','sku','document','receipt',7,700,7,700,'user','2026-01-01T00:00:00Z');
      `)
      db.close()
      db = openDatabase(path)
      expect(() =>
        db
          .prepare("UPDATE stock_documents SET status='draft' WHERE tenant_id=? AND id=?")
          .run('tenant', 'document'),
      ).toThrow(/immutable/)
      expect(() =>
        db
          .prepare('DELETE FROM stock_documents WHERE tenant_id=? AND id=?')
          .run('tenant', 'document'),
      ).toThrow(/immutable/)
      expect(() =>
        db
          .prepare('UPDATE stock_document_lines SET quantity=1 WHERE tenant_id=? AND id=?')
          .run('tenant', 'immutable-line'),
      ).toThrow(/immutable/)
      expect(() =>
        db
          .prepare('DELETE FROM stock_document_lines WHERE tenant_id=? AND id=?')
          .run('tenant', 'immutable-line'),
      ).toThrow(/immutable/)
      expect(() =>
        db
          .prepare(
            'INSERT INTO stock_document_lines(id,tenant_id,document_id,sku_id,location_id,quantity,unit_cost) VALUES(?,?,?,?,?,?,?)',
          )
          .run('another-line', 'tenant', 'document', 'sku', 'location', 1, 100),
      ).toThrow(/immutable/)
      for (const table of ['sales_orders', 'customers']) {
        expect(db.prepare(`PRAGMA table_info(${table})`).all()).toContainEqual(
          expect.objectContaining({
            name: 'metadata_json',
            type: 'TEXT',
            notnull: 1,
            dflt_value: "'{}'",
          }),
        )
      }
      expect(
        db.prepare('SELECT on_hand,reserved,inventory_value,damaged,warranty FROM balances').get(),
      ).toMatchObject({ on_hand: 7, reserved: 2, inventory_value: 700, damaged: 0, warranty: 0 })
      expect(db.prepare('SELECT id,sequence,quantity,value_after FROM ledger').get()).toMatchObject(
        { id: 'ledger-original', sequence: 1, quantity: 7, value_after: 700 },
      )
      expect(
        db
          .prepare(
            "SELECT quantity,quantity_remaining,consumed_quantity,released_quantity,status FROM reservations WHERE id='active-reservation'",
          )
          .get(),
      ).toMatchObject({
        quantity: 2,
        quantity_remaining: 2,
        consumed_quantity: 0,
        released_quantity: 0,
        status: 'active',
      })
      expect(
        db
          .prepare(
            "SELECT quantity,quantity_remaining,consumed_quantity,released_quantity,status FROM reservations WHERE id='released-reservation'",
          )
          .get(),
      ).toMatchObject({
        quantity: 3,
        quantity_remaining: 0,
        consumed_quantity: 0,
        released_quantity: 3,
        status: 'released',
      })
      expect(
        db.prepare('SELECT id,price,price_known FROM inventory_skus ORDER BY id').all(),
      ).toEqual([
        { id: 'priced-sku', price: 150000, price_known: 1 },
        { id: 'sku', price: 0, price_known: 0 },
      ])
      const expectedMigrations = readdirSync(new URL('./migrations/', import.meta.url))
        .filter((file) => file.endsWith('.sql'))
        .sort()
      expect(db.prepare('SELECT COUNT(*) AS total FROM schema_migrations').get().total).toBe(
        expectedMigrations.length,
      )
      expect(
        db
          .prepare('SELECT version FROM schema_migrations ORDER BY version')
          .all()
          .map((row) => row.version),
      ).toEqual(expectedMigrations)
      expect(
        db
          .prepare(
            "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('ai_inbox_conversation_settings','employee_plan_jobs','employee_plans','purchase_orders','purchase_order_lines','reservation_allocations','sales_orders','sales_order_lines','sales_order_shop_sources','stock_restock_requests','stock_restock_request_lines','tiktokshop_account_categories','tiktokshop_catalog_products','tiktokshop_catalog_skus','tiktokshop_inventory_policies','tiktokshop_order_imports','tiktokshop_product_assignments','tiktokshop_shop_registry','tiktokshop_sku_stocks','tiktokshop_sync_state','tiktokshop_user_assignments','user_assignments','user_product_scopes','work_jobs') ORDER BY name",
          )
          .all()
          .map((row) => row.name),
      ).toEqual([
        'ai_inbox_conversation_settings',
        'employee_plan_jobs',
        'employee_plans',
        'purchase_order_lines',
        'purchase_orders',
        'reservation_allocations',
        'sales_order_lines',
        'sales_order_shop_sources',
        'sales_orders',
        'stock_restock_request_lines',
        'stock_restock_requests',
        'tiktokshop_account_categories',
        'tiktokshop_catalog_products',
        'tiktokshop_catalog_skus',
        'tiktokshop_inventory_policies',
        'tiktokshop_order_imports',
        'tiktokshop_product_assignments',
        'tiktokshop_shop_registry',
        'tiktokshop_sku_stocks',
        'tiktokshop_sync_state',
        'tiktokshop_user_assignments',
        'user_assignments',
        'user_product_scopes',
        'work_jobs',
      ])
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([])
      for (const table of [
        'tiktokshop_catalog_products',
        'tiktokshop_catalog_skus',
        'tiktokshop_inventory_policies',
        'tiktokshop_order_imports',
        'tiktokshop_sku_stocks',
        'tiktokshop_sync_state',
      ]) {
        expect(
          db
            .prepare(`PRAGMA foreign_key_list(${table})`)
            .all()
            .some(
              (foreignKey) => foreignKey.table === 'tenants' && foreignKey.from === 'tenant_id',
            ),
        ).toBe(true)
      }
      expect(() =>
        db.prepare("UPDATE ledger SET quantity=1 WHERE id='ledger-original'").run(),
      ).toThrow('immutable')
      db.close()
      db = openDatabase(path)
      const journal = db
        .prepare('SELECT * FROM ledger WHERE tenant_id=? ORDER BY sequence')
        .all('tenant')
      expect(journal).toHaveLength(2)
      expect(journal[0]).toMatchObject({ id: 'ledger-original', quantity: 7, reserved_delta: 0 })
      const opening = journal[1]
      expect(opening.kind).toBe('reservation_opening')
      expect(opening.reservation_id).toBe('active-reservation')
      expect(opening).toMatchObject({ quantity: 0, value_change: 0 })
      expect(opening).toMatchObject({ reserved_delta: 2, reserved_after: 2 })
    } finally {
      db.close()
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('refuses a changed migration checksum instead of running against an unknown schema', () => {
    const directory = mkdtempSync(join(tmpdir(), 'inventory-checksum-'))
    const path = join(directory, 'inventory.sqlite')
    const db = openDatabase(path)
    db.prepare(
      "UPDATE schema_migrations SET checksum='changed' WHERE version='001_inventory.sql'",
    ).run()
    db.close()
    try {
      expect(() => openDatabase(path)).toThrow('Migration checksum mismatch')
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })
})
