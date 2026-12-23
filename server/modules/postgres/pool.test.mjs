// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { openDatabase, openDatabaseAsync } from '../../database.mjs'
import { createInventoryServer } from '../../http.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { createAccounts } from '../accounts/service.mjs'
import { createInventory } from '../inventory/service.mjs'
import { normalizePostgresError, openPostgresPool } from './pool.mjs'
import { testDatabase } from './test-database.mjs'

describe('Native async pg.Pool adapter and Strangler-Fig async database facade', () => {
  it('wraps SQLite behind the unified async contract with serialized ACID transactions', async ({
    onTestFinished,
  }) => {
    const sqlite = openDatabase()
    onTestFinished(() => sqlite.close())
    const db = createAsyncDatabase(sqlite)

    expect(db.isAsync).toBe(true)
    expect(db.dialect).toBe('sqlite')
    expect(createAsyncDatabase(db)).toBe(db)

    await db
      .prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)')
      .run('tenant-async', 'Async Tenant', '2026-12-20T00:00:00.000Z')

    const found = await db.prepare('SELECT id, name FROM tenants WHERE id=?').get('tenant-async')
    expect(found).toEqual({ id: 'tenant-async', name: 'Async Tenant' })

    await expect(
      db.transaction(async (tx) => {
        await tx
          .prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)')
          .run('tenant-rollback', 'Will Rollback', '2026-12-20T00:00:00.000Z')
        throw new Error('force rollback')
      }),
    ).rejects.toThrow('force rollback')

    expect(
      await db.prepare('SELECT id FROM tenants WHERE id=?').get('tenant-rollback'),
    ).toBeUndefined()

    const results = await Promise.all([
      db.tenantWriter('tenant-async').transaction(async (tx) => {
        await Promise.resolve()
        await tx
          .prepare('INSERT INTO warehouses(id,tenant_id,code,name,created_at) VALUES(?,?,?,?,?)')
          .run('wh-1', 'tenant-async', 'W1', 'Kho 1', '2026-12-20T00:00:00.000Z')
        return 'first'
      }),
      db.tenantWriter('tenant-async').transaction(async (tx) => {
        await tx
          .prepare('INSERT INTO warehouses(id,tenant_id,code,name,created_at) VALUES(?,?,?,?,?)')
          .run('wh-2', 'tenant-async', 'W2', 'Kho 2', '2026-12-20T00:00:00.000Z')
        return 'second'
      }),
    ])
    expect(results).toEqual(['first', 'second'])
    const warehouses = await db
      .prepare('SELECT code FROM warehouses WHERE tenant_id=? ORDER BY code')
      .all('tenant-async')
    expect(warehouses).toEqual([{ code: 'W1' }, { code: 'W2' }])
  })

  it('acquires tenant advisory locks, normalizes lock/immutable errors, and releases pool clients', async () => {
    const queries = []
    const release = vi.fn()
    const end = vi.fn(async () => {})
    const client = {
      query: vi.fn(async (sql, values = []) => {
        queries.push({ sql, values })
        if (sql.includes('FAIL_IMMUTABLE')) {
          throw Object.assign(new Error('ledger is immutable'), { code: '23514' })
        }
        if (sql === 'COMMIT') return { command: 'COMMIT', rows: [], rowCount: 0 }
        return { rows: [{ ok: 1 }], rowCount: 1 }
      }),
      release,
    }
    const fakePool = {
      totalCount: 2,
      idleCount: 1,
      waitingCount: 0,
      on: vi.fn(),
      connect: vi.fn(async () => client),
      query: vi.fn(async (sql, values = []) => {
        queries.push({ sql, values })
        return { rows: [{ id: 'row-1' }], rowCount: 1 }
      }),
      end,
    }

    const db = await openPostgresPool(
      'postgresql://postgres:secret@127.0.0.1:5432/smartsales_test_unit',
      {
        runMigrations: false,
        poolFactory: () => fakePool,
      },
    )

    expect(db.isAsync).toBe(true)
    expect(db.stats()).toEqual({ totalCount: 2, idleCount: 1, waitingCount: 0 })
    expect(await db.prepare('SELECT id FROM tenants WHERE id=?').get('t1')).toEqual({ id: 'row-1' })

    const value = await db.tenantWriter('tenant-1').transaction(async (tx) => {
      expect(db.isTransaction).toBe(true)
      const viaRoot = await db.prepare('SELECT 2 AS nested').get()
      const viaNested = await db.transaction(async () => tx.prepare('SELECT 1 AS ok').get())
      expect(viaRoot).toEqual({ ok: 1 })
      return viaNested
    })
    expect(db.isTransaction).toBe(false)
    expect(value).toEqual({ ok: 1 })
    expect(fakePool.connect).toHaveBeenCalledTimes(1)
    expect(fakePool.query).toHaveBeenCalledTimes(1)
    expect(queries.map((item) => item.sql)).toContain(
      "SELECT pg_advisory_xact_lock_shared(hashtext('smartsales:writer'))",
    )
    expect(queries).toContainEqual({
      sql: "SELECT pg_advisory_xact_lock(hashtext('smartsales:tenant'), hashtext($1))",
      values: ['tenant-1'],
    })
    expect(release).toHaveBeenCalledTimes(1)

    await expect(
      db.transaction(async (tx) => {
        await tx.prepare('DELETE FROM FAIL_IMMUTABLE').run()
      }),
    ).rejects.toThrow('Record is immutable')
    expect(release).toHaveBeenCalledTimes(2)
    expect(queries.map((item) => item.sql)).toContain('ROLLBACK')

    expect(normalizePostgresError({ code: '55P03', message: 'lock_not_available' }).code).toBe(
      '40001',
    )

    await db.close()
    await db.close()
    expect(end).toHaveBeenCalledTimes(1)
    await expect(db.prepare('SELECT 1').get()).rejects.toThrow(/closed/i)
  })

  it('boots openDatabaseAsync with createInventoryServer over async DB and enforces production PG guard', async ({
    onTestFinished,
  }) => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('DATABASE_URL', '')
    vi.stubEnv('ALLOW_SQLITE_IN_PRODUCTION', 'true')
    await expect(openDatabaseAsync()).rejects.toThrow(/PostgreSQL/)
    vi.unstubAllEnvs()

    vi.stubEnv('NODE_ENV', 'test')
    vi.stubEnv('ALLOW_PUBLIC_REGISTRATION', 'true')
    onTestFinished(() => vi.unstubAllEnvs())

    const db = await openDatabaseAsync()
    onTestFinished(() => db.close())
    expect(db.isAsync).toBe(true)

    const origin = 'http://127.0.0.1:5173'
    const server = createInventoryServer({
      db,
      inventory: createInventory(db),
      allowedOrigins: [origin],
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    onTestFinished(() => new Promise((resolve) => server.close(resolve)))

    const base = `http://127.0.0.1:${server.address().port}/api/v1`
    const health = await fetch(`${base}/health`)
    expect(health.status).toBe(200)

    const password = `${randomUUID()}Aa1!`
    const register = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({
        name: 'Async Owner',
        companyName: 'Async Corp',
        email: `async-${randomUUID()}@example.test`,
        password,
      }),
    })
    expect(register.status).toBe(201)
    const cookie = register.headers.get('set-cookie').split(';')[0]

    const me = await fetch(`${base}/auth/me`, { headers: { cookie } })
    expect(me.status).toBe(200)
    expect((await me.json()).actor.role).toBe('owner')

    const logout = await fetch(`${base}/auth/logout`, {
      method: 'POST',
      headers: { origin, cookie },
    })
    expect(logout.status).toBe(200)
    expect((await fetch(`${base}/auth/me`, { headers: { cookie } })).status).toBe(401)
  })
})

const liveUrl = process.env.SMARTSALES_TEST_POSTGRES_URL
describe.runIf(liveUrl)('Native async pg.Pool live PostgreSQL integration', () => {
  it('runs concurrent pooled queries without blocking the event loop and enforces tenant locks + rollback', async ({
    onTestFinished,
  }) => {
    const databaseUrl = await testDatabase(liveUrl, onTestFinished)
    const db = await openPostgresPool(databaseUrl)
    onTestFinished(() => db.close())

    let timerTicks = 0
    const timer = setInterval(() => {
      timerTicks += 1
    }, 5)
    try {
      const [first, second] = await Promise.all([
        db.prepare('SELECT pg_sleep(0.05), 1 AS slot').get(),
        db.prepare('SELECT pg_sleep(0.05), 2 AS slot').get(),
      ])
      expect(first.slot).toBe(1)
      expect(second.slot).toBe(2)
      expect(timerTicks).toBeGreaterThan(0)
    } finally {
      clearInterval(timer)
    }

    const tenantId = `tenant-${randomUUID()}`
    await db
      .prepare('INSERT INTO tenants(id,name,created_at) VALUES(?,?,?)')
      .run(tenantId, 'Pooled Tenant', '2026-12-20T00:00:00.000Z')

    await expect(
      db.tenantWriter(tenantId).transaction(async (tx) => {
        await tx
          .prepare('INSERT INTO warehouses(id,tenant_id,code,name,created_at) VALUES(?,?,?,?,?)')
          .run('wh-abort', tenantId, 'ABORT', 'Abort Warehouse', '2026-12-20T00:00:00.000Z')
        throw new Error('rollback check')
      }),
    ).rejects.toThrow('rollback check')

    expect(
      await db
        .prepare('SELECT id FROM warehouses WHERE tenant_id=? AND id=?')
        .get(tenantId, 'wh-abort'),
    ).toBeUndefined()
  })

  it('boots openDatabaseAsync on native pg.Pool and runs accounts + inventory + sales without Worker', async ({
    onTestFinished,
  }) => {
    const databaseUrl = await testDatabase(liveUrl, onTestFinished)
    onTestFinished(() => vi.unstubAllEnvs())
    vi.stubEnv('NODE_ENV', 'staging')
    vi.stubEnv('DATABASE_URL', databaseUrl)
    vi.stubEnv('ALLOW_SQLITE_IN_PRODUCTION', 'false')
    vi.stubEnv('ALLOW_PUBLIC_REGISTRATION', 'true')

    const db = await openDatabaseAsync()
    onTestFinished(() => db.close())
    expect(db.isAsync).toBe(true)
    expect(db.dialect).toBe('postgres')

    const { actor } = await createAccounts(db).register({
      name: 'Pool Owner',
      companyName: 'Pool Warehouse',
      email: `pool-${randomUUID()}@example.test`,
      password: randomUUID() + 'Aa1!',
    })
    const inventory = createInventory(db)
    const warehouseId = (await inventory.snapshot(actor)).warehouses[0].id
    const skuId = (
      await inventory.command(
        actor,
        'sku.create',
        {
          sku: 'POOL-SKU-1',
          name: 'Pooled Item',
          price: 2500,
          cost: 1000,
        },
        randomUUID(),
      )
    ).result.id
    const receiptId = (
      await inventory.command(
        actor,
        'document.create',
        {
          type: 'receipt',
          warehouseId,
          lines: [{ skuId, quantity: 5, unitCost: 1000 }],
        },
        randomUUID(),
      )
    ).result.id
    await inventory.command(actor, 'document.approve', { id: receiptId }, randomUUID())
    const postKey = randomUUID()
    await inventory.command(actor, 'document.post', { id: receiptId }, postKey)
    const retrySnap = await inventory.command(actor, 'document.post', { id: receiptId }, postKey)
    expect(retrySnap.balances[0]).toMatchObject({ onHand: 5, inventoryValue: 5000 })

    const orderId = (
      await inventory.command(
        actor,
        'salesOrder.create',
        {
          warehouseId,
          customerReference: 'Pool Buyer',
          lines: [{ skuId, quantity: 2 }],
        },
        randomUUID(),
      )
    ).result.id
    await inventory.command(actor, 'salesOrder.confirm', { id: orderId }, randomUUID())
    const fulfilled = await inventory.command(
      actor,
      'salesOrder.fulfill',
      { id: orderId },
      randomUUID(),
    )
    expect(fulfilled.balances[0]).toMatchObject({ onHand: 3, reserved: 0 })
  })
})
