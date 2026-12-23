// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { Client } from 'pg'
import { expect, it, vi } from 'vitest'
import { openDatabase } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { createInventory } from '../inventory/service.mjs'
import { seedLarge } from './large-seed.mjs'
import { recoveryCluster } from './recovery-cluster.mjs'
import { openPostgres } from './service.mjs'

const bin = process.env.SMARTSALES_PG_BIN
const orderId = 'O45003' // Three distinct SKUs, six units.
const tables = [
  'users',
  'inventory_skus',
  'balances',
  'sales_orders',
  'sales_order_lines',
  'stock_documents',
  'stock_document_lines',
  'ledger',
  'stock_lots',
  'stock_lot_movements',
  'reservations',
  'reservation_allocations',
  'sales_order_line_reservations',
  'audit_events',
  'idempotency_keys',
]

// Hash every row, including nulls, then sort fixed-size hashes independently of physical row order.
function fingerprint(db, tenantId) {
  return Object.fromEntries(
    tables.map((table) => [
      table,
      db
        .prepare(
          `SELECT count(*) AS n,
      encode(sha256(string_agg(h, ''::bytea ORDER BY h)),'hex') AS digest
      FROM (SELECT sha256(convert_to(row_to_json(t)::text,'UTF8')) AS h
        FROM ` +
            table +
            ` t WHERE tenant_id=?) rows_to_check`,
        )
        .get(tenantId),
    ]),
  )
}

function reconcile(db, tenantId, reserved, movements) {
  const totals = db
    .prepare(
      `WITH stock AS (
    SELECT warehouse_id,location_id,sku_id,on_hand,inventory_value,reserved FROM balances WHERE tenant_id=?
  ), entries AS (
    SELECT warehouse_id,location_id,sku_id,sum(quantity) AS units,sum(value_change) AS amount,
      sum(reserved_delta) AS journal_held,count(*) AS lines
    FROM ledger WHERE tenant_id=? GROUP BY warehouse_id,location_id,sku_id
  ), holds AS (
    SELECT warehouse_id,location_id,sku_id,sum(quantity_remaining) AS held
    FROM reservations WHERE tenant_id=? GROUP BY warehouse_id,location_id,sku_id
  ), lots AS (
    SELECT warehouse_id,location_id,sku_id,sum(quantity_remaining) AS remaining
    FROM stock_lots WHERE tenant_id=? GROUP BY warehouse_id,location_id,sku_id
  )
  SELECT count(*) AS skus,sum(reserved) AS reserved,sum(lines) AS movements,
    count(*) FILTER (WHERE on_hand IS NULL OR on_hand IS DISTINCT FROM units
      OR inventory_value IS DISTINCT FROM amount OR on_hand IS DISTINCT FROM remaining
      OR reserved<>coalesce(held,0) OR reserved<>journal_held OR reserved>on_hand OR reserved<0) AS mismatches
  FROM stock FULL JOIN entries USING(warehouse_id,location_id,sku_id)
  FULL JOIN holds USING(warehouse_id,location_id,sku_id)
  FULL JOIN lots USING(warehouse_id,location_id,sku_id)`,
    )
    .get(tenantId, tenantId, tenantId, tenantId)
  expect(totals).toEqual({ skus: 10000, reserved, movements, mismatches: 0 })
  console.log('Stock reconciliation', totals)
}

function state(db, tenantId, key) {
  return db
    .prepare(
      `SELECT status,fulfillment_document_id,
    (SELECT count(*) FROM ledger WHERE tenant_id=?) AS lines,
    (SELECT count(*) FROM idempotency_keys WHERE tenant_id=? AND key=?) AS retries
    FROM sales_orders WHERE tenant_id=? AND id=?`,
    )
    .get(tenantId, tenantId, key, tenantId, orderId)
}

async function fulfill(db, actor, key) {
  return (
    await createInventory(db).command(actor, 'salesOrder.fulfill', { id: orderId }, key, {
      view: 'history',
    })
  ).result
}

async function disconnect(url, observer, actor, key, afterCommit) {
  const writer = openPostgres(url)
  try {
    const tag = 'recovery-' + randomUUID()
    const { pid } = writer
      .prepare("SELECT pg_backend_pid() AS pid,set_config('application_name',?,false)")
      .get(tag)
    const exec = writer.exec
    let killed = false
    writer.exec = (sql, ...args) => {
      if (sql !== 'COMMIT' || killed) return exec(sql, ...args)
      expect(state(writer, actor.tenantId, key)).toMatchObject({
        status: 'fulfilled',
        lines: 100009,
        retries: 1,
      })
      expect(state(observer, actor.tenantId, key)).toMatchObject({
        status: 'confirmed',
        lines: 100003,
        retries: 0,
      })
      if (afterCommit) exec(sql, ...args)
      const result = observer
        .prepare(
          `SELECT pg_terminate_backend(pid,5000) AS stopped
        FROM pg_stat_activity WHERE datname=current_database() AND usename=current_user
        AND pid=? AND application_name=? AND state=?`,
        )
        .get(pid, tag, afterCommit ? 'idle' : 'idle in transaction')
      killed = result?.stopped === true
      if (!killed) throw new Error('Expected the tagged test session')
      if (!afterCommit) exec(sql, ...args)
    }
    await expect(fulfill(writer, actor, key)).rejects.toThrow(
      afterCommit
        ? expect.objectContaining({ status: 503, code: 'SNAPSHOT_UNAVAILABLE' })
        : /PostgreSQL operation failed/,
    )
    expect(killed).toBe(true)
  } finally {
    writer.close()
  }
}

it.runIf(bin)(
  'restores a physical backup and survives disconnects around inventory commit',
  async ({ onTestFinished }) => {
    vi.stubEnv('NODE_ENV', 'test')
    vi.stubEnv('ALLOW_PUBLIC_REGISTRATION', 'true')
    const cluster = recoveryCluster(bin)
    onTestFinished(() => {
      vi.unstubAllEnvs()
      cluster.dispose()
    })
    const sourceURL = await cluster.init()
    const client = new Client({ connectionString: sourceURL })
    const source = openDatabase()
    let tenantId
    try {
      await client.connect()
      const seeded = await seedLarge(client, source, () => 'read')
      tenantId = seeded.tenantId
    } finally {
      source.close()
      await client.end()
    }
    const original = openPostgres(sourceURL)
    const confirmKey = randomUUID()
    const key = randomUUID()
    let actor
    let before
    const confirm = (db) =>
      createInventory(db).command(actor, 'salesOrder.confirm', { id: orderId }, confirmKey, {
        view: 'history',
      })
    try {
      const owner = original
        .prepare("SELECT id FROM users WHERE tenant_id=? AND role='owner'")
        .get(tenantId)
      actor = { tenantId, userId: owner.id, role: 'owner' }
      expect((await confirm(original)).result.id).toBe(orderId)
      reconcile(original, tenantId, 6, 100003)
      before = fingerprint(original, tenantId)
      expect(before.sales_orders.n).toBe(50000)
      expect(before.inventory_skus.n).toBe(10000)
    } finally {
      original.close()
    }
    const checksum = await cluster.backup()
    await expect(cluster.restore('0'.repeat(64))).rejects.toThrow(/checksum mismatch/)
    const url = await cluster.restore(checksum)
    const db = openPostgres(url)
    try {
      expect(fingerprint(db, tenantId)).toEqual(before)
      expect((await confirm(db)).result.id).toBe(orderId)
      reconcile(db, tenantId, 6, 100003)
      console.log('Restored and verified tables', tables.length)

      // Fail a real check constraint after posting, then prove that the whole transaction rolled back.
      const inventory = createInventory(db)
      const asyncDb = createAsyncDatabase(db)
      await expect(
        asyncDb.tenantWriter(tenantId).transaction(async () => {
          await inventory.executeInTransaction(actor, 'salesOrder.fulfill', { id: orderId })
          await asyncDb
            .prepare("UPDATE balances SET reserved=on_hand+1 WHERE tenant_id=? AND sku_id='S1'")
            .run(tenantId)
        }),
      ).rejects.toThrow(expect.objectContaining({ code: '23514' }))
      expect(fingerprint(db, tenantId)).toEqual(before)
      console.log('Constraint failure rolled back')

      await disconnect(url, db, actor, key, false)
      expect(fingerprint(db, tenantId)).toEqual(before)
      reconcile(db, tenantId, 6, 100003)
      console.log('Pre-commit disconnect rolled back')

      // The retry commits but loses the connection before the response snapshot.
      await disconnect(url, db, actor, key, true)
      const committed = state(db, tenantId, key)
      expect(committed).toMatchObject({ status: 'fulfilled', lines: 100009, retries: 1 })
      const after = fingerprint(db, tenantId)
      expect(after.stock_documents.n).toBe(before.stock_documents.n + 1)
      expect(await fulfill(db, actor, key)).toEqual({
        id: orderId,
        documentId: committed.fulfillment_document_id,
      })
      expect(fingerprint(db, tenantId)).toEqual(after)
      reconcile(db, tenantId, 0, 100009)
      console.log('Post-commit retry did not duplicate the issue')
    } finally {
      db.close()
    }
  },
  420000,
)
