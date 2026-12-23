import { watchApi } from './staging-monitor.mjs'
// Run with node --experimental-sqlite and a fresh SMARTSALES_BENCH_URL on loopback.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { performance } from 'node:perf_hooks'
import { isMainThread, Worker, parentPort } from 'node:worker_threads'
import { Client } from 'pg'
import { openDatabase } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { createInventoryServer } from '../../http.mjs'
import { createAccounts } from '../accounts/service.mjs'
import { createInventory } from '../inventory/service.mjs'
import { migrate } from './migrate.mjs'
import { verifyConcurrency } from './concurrency.mjs'
import { largeBenchmark } from './large-benchmark.mjs'

const url = process.env.SMARTSALES_BENCH_URL
const target = new URL(url)
assert(
  target.protocol === 'postgres:' &&
    target.hostname === '127.0.0.1' &&
    /^\/smartsales_bench_[a-z0-9]+$/.test(target.pathname) &&
    !target.search &&
    !target.hash,
)
const origin = 'http://127.0.0.1:5173'
const workspace = process.argv.includes('--workspace')
const large = process.argv.includes('--large')
const round = (n) => Number(n.toFixed(2))
function stats(samples) {
  const times = [...samples].sort((a, b) => a - b)
  const at = (p) => round(times[Math.ceil(p * times.length) - 1])
  return { n: times.length, p50: at(0.5), p95: at(0.95), max: at(1) }
}

async function seed(db, index) {
  const credentials = { email: 'owner' + index + '@example.test', password: randomUUID() + 'Aa1!' }
  const { actor } = await createAccounts(db).register({
    ...credentials,
    companyName: 'Thiết bị số ' + index,
    name: 'Chủ cửa hàng',
  })
  const inventory = createInventory(db)
  const asyncDb = createAsyncDatabase(db)
  const command = async (action, input) =>
    (await inventory.executeInTransaction(actor, action, input)).id
  const warehouses = [(await inventory.snapshot(actor)).warehouses[0].id]
  const drafts = []
  const products = []
  await asyncDb.transaction(async () => {
    warehouses.push(await command('warehouse.create', { code: 'HN', name: 'Kho Hà Nội' }))
    for (let i = 0; i < 300; i++) {
      const cost = 35000 + ((i * 37) % 180) * 10000
      const name = ['Cảm biến', 'Camera', 'Đèn LED', 'Công tắc', 'Bộ điều khiển'][i % 5]
      const skuId = await command('sku.create', {
        sku: 'SP-' + i,
        name: name + ' ' + i,
        cost,
        price: (cost * 13) / 10,
        maxStock: 500,
      })
      products.push({ skuId, quantity: 120 + (i % 80), unitCost: cost })
    }
    for (const warehouseId of warehouses) {
      for (let i = 0; i < products.length; i += 30) {
        const id = await command('document.create', {
          type: 'receipt',
          warehouseId,
          lines: products.slice(i, i + 30),
        })
        await command('document.approve', { id })
        await command('document.post', { id })
      }
    }
    for (let i = 0; i < 300; i++) {
      // Four in five baskets use the top fifth of the catalog.
      const lines = Array.from({ length: 1 + (i % 3) }, (_, j) => ({
        skuId: products[(i * 17 + j * 23) % (i % 5 ? 60 : 300)].skuId,
        quantity: 1 + ((i + j) % 3),
      }))
      const id = await command('salesOrder.create', {
        warehouseId: warehouses[i % 3 === 0 ? 1 : 0],
        customerReference: 'KH-' + (i % 210),
        lines,
      })
      if (i % 5 === 0) drafts.push(id)
      else {
        await command('salesOrder.confirm', { id })
        if (i % 5 !== 1) await command('salesOrder.fulfill', { id })
      }
    }
  })
  return {
    credentials,
    drafts,
    tenantId: actor.tenantId,
    skuId: products[0].skuId,
    warehouseId: warehouses[0],
  }
}

async function serve() {
  process.env.NODE_ENV = 'staging'
  process.env.DATABASE_URL = url
  const db = openDatabase()
  const exec = db.exec
  let write
  db.exec = (sql, ...args) => {
    const start = performance.now()
    exec(sql, ...args)
    const end = performance.now()
    if (sql === 'BEGIN IMMEDIATE') write = { start: end, beginMs: end - start }
    if (write && (sql === 'COMMIT' || sql === 'ROLLBACK')) {
      parentPort.postMessage({ beginMs: write.beginMs, heldMs: end - write.start })
      write = undefined
    }
  }
  const server = createInventoryServer({
    db,
    inventory: createInventory(db),
    allowedOrigins: [origin],
  })
  if (process.argv.includes('--soak')) watchApi(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  parentPort.postMessage('http://127.0.0.1:' + server.address().port + '/api/v1/')
  parentPort.once('message', () => server.close(() => db.close()))
}

function send(base, path, cookie, data, key = randomUUID()) {
  return fetch(base + path, {
    method: data ? 'POST' : 'GET',
    headers: {
      cookie,
      origin,
      connection: 'close',
      'content-type': 'application/json',
      'idempotency-key': key,
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(large ? 240000 : 30000),
    redirect: 'error',
  })
}

async function request(base, path, cookie, data) {
  const response = await send(base, path, cookie, data)
  const bytes = (await response.arrayBuffer()).byteLength
  assert.equal(response.status, 200, path + ' returned ' + response.status)
  return { bytes, cookie: response.headers.get('set-cookie')?.split(';')[0] }
}

async function run() {
  process.env.NODE_ENV = 'test'
  process.env.ALLOW_PUBLIC_REGISTRATION = 'true'
  const source = openDatabase()
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 5000 })
  const workers = []
  const waits = []
  async function startApi() {
    const worker = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) })
    workers.push(worker)
    const [base] = await once(worker, 'message')
    worker.on('message', (timing) => waits.push(timing))
    return base
  }
  try {
    await client.connect()
    if (large) {
      await largeBenchmark({ client, source, startApi, send, request, stats, waits })
      return
    }
    const tenants = [await seed(source, 0), await seed(source, 1)]
    console.log('Seed ready')
    const start = performance.now()
    await migrate(client, { source, tenantIds: tenants.map((t) => t.tenantId) })
    console.log('Migration ms', round(performance.now() - start))
    for (const t of tenants) {
      const counts = {}
      for (const table of [
        'inventory_skus',
        'balances',
        'sales_orders',
        'sales_order_lines',
        'stock_documents',
        'ledger',
        'reservations',
        'audit_events',
      ]) {
        counts[table] = Number(
          (
            await client.query('SELECT count(*) AS n FROM ' + table + ' WHERE tenant_id=$1', [
              t.tenantId,
            ])
          ).rows[0].n,
        )
      }
      console.log(counts)
    }
    const lookup = []
    for (let i = 0; i < 210; i++) {
      const t = tenants[i % 2]
      const now = performance.now()
      const result = await client.query(
        'SELECT on_hand,reserved FROM balances WHERE tenant_id=$1 AND sku_id=$2',
        [t.tenantId, t.skuId],
      )
      assert.equal(result.rowCount, 2)
      if (i >= 10) lookup.push(performance.now() - now)
    }
    console.log('Balance query ms', stats(lookup))
    const bases = []
    for (const t of tenants) {
      const base = await startApi()
      bases.push(base)
      t.cookie = (await request(base, 'auth/login', '', t.credentials)).cookie
      await request(base, 'inventory/snapshot', t.cookie)
      if (workspace && bases.length === 1) {
        for (const view of [
          'overview',
          'stock',
          'documents',
          'documents&page=20',
          'orders',
          'fulfillment',
          'purchasing',
          'settings',
          'channels',
          'counts',
          'reservations',
          'serials',
          'history',
          'returns',
        ]) {
          const { bytes } = await request(base, 'inventory/workspace?view=' + view, t.cookie)
          console.log(view, bytes)
          assert.ok(bytes < 500000, view + ' exceeds 500 KB')
        }
      }
    }
    for (const concurrency of [1, 4, 8]) {
      const reads = []
      const writes = []
      const errors = []
      let bytes = 0
      waits.length = 0
      const start = performance.now()
      await Promise.all(
        Array.from({ length: concurrency }, async (_, slot) => {
          for (let i = slot; i < 100; i += concurrency) {
            const t = tenants[i % 2]
            const write = i % 5 === 0
            const body = write
              ? { action: 'salesOrder.confirm', input: { id: t.drafts.shift() } }
              : undefined
            const now = performance.now()
            let result
            try {
              result = await request(
                bases[i % 2],
                workspace
                  ? 'inventory/workspace?view=orders'
                  : write
                    ? 'inventory/commands'
                    : 'inventory/snapshot',
                t.cookie,
                body,
              )
            } catch (error) {
              errors.push({ i, write, reason: error.cause?.code ?? error.message })
              continue
            }
            const elapsed = performance.now() - now
            if (workspace) assert.ok(result.bytes < 500000)
            if (write) writes.push(elapsed)
            else reads.push(elapsed)
            bytes += result.bytes
          }
        }),
      )
      const elapsed = performance.now() - start
      const successes = reads.length + writes.length
      assert.deepEqual(errors, [])
      assert.equal(waits.length, writes.length)
      console.log(
        JSON.stringify({
          concurrency,
          errors,
          rps: round((successes * 1000) / elapsed),
          avgKiB: round(bytes / successes / 1024),
          readMs: stats(reads),
          confirmMs: stats(writes),
          beginMs: stats(waits.map((w) => w.beginMs)),
          heldMs: stats(waits.map((w) => w.heldMs)),
        }),
      )
    }
    for (const t of tenants) {
      const orders = await client.query(
        "SELECT count(*) AS n FROM sales_orders WHERE tenant_id=$1 AND status='draft'",
        [t.tenantId],
      )
      assert.equal(Number(orders.rows[0].n), 30)
    }
    if (workspace) await verifyConcurrency({ client, bases, tenants, send, url })
  } finally {
    for (const worker of workers) worker.postMessage('close')
    source.close()
    await client.end()
  }
}
if (isMainThread) await run()
else await serve()
