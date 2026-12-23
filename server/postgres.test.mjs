// @vitest-environment node
import { Client } from 'pg'
import { testDatabase, testTarget } from './modules/postgres/test-database.mjs'
import { migrate } from './modules/postgres/migrate.mjs'
import { randomUUID } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { openDatabase, transaction } from './database.mjs'
import { fixture } from './modules/inventory/test-fixture.mjs'
import { createAccounts } from './modules/accounts/service.mjs'
import { createNotificationService } from './modules/notifications/service.mjs'
import { createInventoryExportService } from './modules/inventory-export/service.mjs'

const url = process.env.SMARTSALES_TEST_POSTGRES_URL
describe.runIf(url)('PostgreSQL integration on an isolated empty database', () => {
  async function connection(onTestFinished) {
    const connectionString = await testDatabase(url, onTestFinished)
    const client = new Client({ connectionString })
    await client.connect()
    onTestFinished(() => client.end())
    return client
  }

  it('isolates concurrent writer locks on the same bootstrap URL', async ({ onTestFinished }) => {
    const first = await connection(onTestFinished)
    const second = await connection(onTestFinished)
    const lock = "SELECT pg_try_advisory_xact_lock(hashtext('smartsales:writer')) AS acquired"
    await first.query('BEGIN')
    try {
      expect((await first.query(lock)).rows[0].acquired).toBe(true)
      expect((await second.query(lock)).rows[0].acquired).toBe(true)
    } finally {
      await first.query('ROLLBACK')
    }
  })

  async function snapshot(onTestFinished) {
    const client = await connection(onTestFinished)
    await client.query('CREATE SCHEMA snapshot_test')
    await client.query('SET search_path TO snapshot_test')
    vi.stubEnv('NODE_ENV', 'test')
    onTestFinished(() => vi.unstubAllEnvs())
    const { db, actor, receipt } = await fixture({ after: onTestFinished })
    await receipt(7, 500)
    return { client, db, actor }
  }

  for (const problem of ['tenant', 'ledger']) {
    it('rolls back the entire snapshot on ' + problem + ' mismatch', async ({ onTestFinished }) => {
      const { client, db, actor } = await snapshot(onTestFinished)
      const tenantIds = [problem === 'tenant' ? 'unknown' : actor.tenantId]
      if (problem === 'ledger')
        db.prepare('UPDATE balances SET on_hand=8 WHERE tenant_id=?').run(actor.tenantId)
      await expect(migrate(client, { source: db, tenantIds })).rejects.toThrow(
        problem === 'tenant' ? /tenant/i : /ledger/i,
      )
      const result = await client.query(
        "SELECT to_regclass('snapshot_test.schema_migrations') AS history",
      )
      expect(result.rows[0].history).toBeNull()
    })
  }

  it('copies only requested tenants from an isolated SQLite snapshot and refuses reuse', async ({
    onTestFinished,
  }) => {
    const { client, db, actor } = await snapshot(onTestFinished)
    await migrate(client, { source: db, tenantIds: [actor.tenantId] })
    const rows = await client.query(
      'SELECT on_hand,inventory_value FROM balances WHERE tenant_id=$1',
      [actor.tenantId],
    )
    expect(rows.rows).toEqual([{ on_hand: '7', inventory_value: '3500' }])
    expect((await client.query('SELECT id FROM tenants WHERE id=$1', ['tenant-b'])).rows).toEqual(
      [],
    )
    expect(
      (await client.query('SELECT quantity FROM ledger WHERE tenant_id=$1', [actor.tenantId])).rows,
    ).toEqual([{ quantity: '7' }])
    await expect(migrate(client, { source: db, tenantIds: [actor.tenantId] })).rejects.toThrow(
      /empty/i,
    )
  })

  it('opens a real server, rolls back, preserves aliases and isolates tenants on retry', async ({
    onTestFinished,
  }) => {
    const databaseUrl = await testDatabase(url, onTestFinished)
    onTestFinished(() => vi.unstubAllEnvs())
    vi.stubEnv('NODE_ENV', 'staging')
    vi.stubEnv('DATABASE_URL', databaseUrl)
    vi.stubEnv('ALLOW_SQLITE_IN_PRODUCTION', 'false')
    const f = await fixture({ after: onTestFinished })
    const { db, actor, inventory } = f
    expect(
      db.prepare("SELECT current_setting('server_version') AS serverVersion").get().serverVersion,
    ).toBeTruthy()
    const key = randomUUID()
    const id = await f.document('receipt', [{ skuId: f.sku, quantity: 3, unitCost: 3000000000 }])
    await f.command('document.approve', { id })
    await f.command('document.post', { id }, key)
    expect((await f.command('document.post', { id }, key)).balances[0].inventoryValue).toBe(
      9000000000,
    )
    const other = { tenantId: 'tenant-b', userId: 'tenant-b-owner', role: 'owner' }
    expect((await inventory.snapshot(other)).ledger).toEqual([])
    const ledger = (await inventory.snapshot(actor)).ledger
    expect(ledger).toHaveLength(1)
    expect(() =>
      transaction(db, () => {
        db.prepare('UPDATE balances SET on_hand=5 WHERE tenant_id=?').run(actor.tenantId)
        db.prepare('DELETE FROM ledger WHERE tenant_id=?').run(actor.tenantId)
      }),
    ).toThrow(/immutable/i)
    expect((await inventory.snapshot(actor)).balances[0].onHand).toBe(3)
    expect(() =>
      db
        .prepare("UPDATE stock_documents SET status='draft' WHERE tenant_id=? AND id=?")
        .run(actor.tenantId, id),
    ).toThrow(/immutable/i)
    expect(
      (await createInventoryExportService(db, inventory).query(actor, { datasets: ['ledger'] }))
        .datasets.ledger.totalRows,
    ).toBe(1)
    expect(await createNotificationService(db).list(actor, {})).toBeDefined()
    const second = openDatabase()
    onTestFinished(() => second.close())
    expect(
      second.prepare('SELECT on_hand FROM balances WHERE tenant_id=?').get(actor.tenantId).on_hand,
    ).toBe(3)
    db.exec('BEGIN IMMEDIATE')
    try {
      expect(
        second
          .prepare("SELECT pg_try_advisory_xact_lock(hashtext('smartsales:writer')) AS acquired")
          .get().acquired,
      ).toBe(false)
    } finally {
      db.exec('ROLLBACK')
    }
    expect(
      second
        .prepare("SELECT pg_try_advisory_xact_lock(hashtext('smartsales:writer')) AS acquired")
        .get().acquired,
    ).toBe(true)
    db.prepare('UPDATE inventory_skus SET price_known=1,price=100 WHERE tenant_id=? AND id=?').run(
      actor.tenantId,
      f.sku,
    )
    const order = (
      await f.command('salesOrder.create', {
        warehouseId: f.warehouse,
        customerReference: 'pg-buyer',
        lines: [{ skuId: f.sku, quantity: 2 }],
      })
    ).result
    const confirmed = await f.command('salesOrder.confirm', { id: order.id })
    expect(confirmed.balances[0].reserved).toBe(2)
    const fulfilled = await f.command('salesOrder.fulfill', { id: order.id })
    expect(fulfilled.balances[0].onHand).toBe(1)
    const line = db
      .prepare('SELECT id FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?')
      .get(actor.tenantId, order.id)
    const returned = await f.command('salesOrder.return', {
      id: order.id,
      reason: 'Customer return',
      lines: [{ lineId: line.id, quantity: 1 }],
    })
    expect(returned.balances[0].onHand).toBe(2)
    const accounts = createAccounts(second)
    const registered = await accounts.register({
      name: 'Test Owner',
      companyName: 'Test Company',
      email: 'pg@example.test',
      password: randomUUID() + 'Aa1!',
    })
    expect(registered.actor.role).toBe('owner')
  })
})

it('refuses production startup with only the legacy SQLite flag', () => {
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('DATABASE_URL', '')
  vi.stubEnv('ALLOW_SQLITE_IN_PRODUCTION', 'true')
  try {
    expect(() => openDatabase().close()).toThrow(/PostgreSQL/)
  } finally {
    vi.unstubAllEnvs()
  }
})

it('rejects unsafe bootstrap targets before creating a database', () => {
  for (const unsafe of [
    'postgres://example.test/smartsales_test_ci',
    'postgres://localhost/main',
    'postgres://localhost/smartsales_test_ci?host=example.test',
    'https://localhost/smartsales_test_ci',
  ])
    expect(() => testTarget(unsafe)).toThrow(/disposable/)
})
