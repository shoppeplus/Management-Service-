// @vitest-environment node
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { openDatabase } from '../../database.mjs'
import { createInventory } from './service.mjs'
import { test, fixture } from './test-fixture.mjs'

async function postInSeparateProcesses(path, actor, documentIds) {
  const databaseUrl = new URL('../../database.mjs', import.meta.url).href
  const inventoryUrl = new URL('./service.mjs', import.meta.url).href
  const workerCode = `import {openDatabase} from ${JSON.stringify(databaseUrl)}; import {createInventory} from ${JSON.stringify(inventoryUrl)};
    const [path,actor,document,key]=process.argv.slice(1); const db=openDatabase(path); const engine=createInventory(db);
    process.on('message',async()=>{let result;try {await engine.command(JSON.parse(actor),'document.post',{id:document},key);result={ok:true}}catch(error){result={ok:false,code:error.code,message:error.message}}finally{db.close()};process.send(result,()=>process.exit(0))});process.send({ready:true});`
  const workers = documentIds.map((documentId) => {
    const child = spawn(
      process.execPath,
      [
        '--experimental-sqlite',
        '--input-type=module',
        '-e',
        workerCode,
        path,
        JSON.stringify(actor),
        documentId,
        randomUUID(),
      ],
      { stdio: ['ignore', 'pipe', 'pipe', 'ipc'] },
    )
    let stderr = ''
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })
    const ready = new Promise((resolve, reject) => {
      child.on('error', reject)
      child.on('message', (message) => {
        if (message.ready) resolve()
      })
      child.on('exit', (code) => {
        if (code !== 0) reject(new Error(`Worker exited ${code}: ${stderr}`))
      })
    })
    const result = new Promise((resolve, reject) => {
      child.on('error', reject)
      child.on('message', (message) => {
        if (!message.ready) resolve(message)
      })
      child.on('exit', (code) => {
        if (code !== 0) reject(new Error(`Worker exited ${code}: ${stderr}`))
      })
    })
    return { child, ready, result }
  })
  await Promise.all(workers.map((worker) => worker.ready))
  for (const worker of workers) worker.child.send('post')
  return Promise.all(workers.map((worker) => worker.result))
}

test('concurrent PO receipt posts serialize without over-receiving ordered quantity', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'smartsales-po-concurrent-'))
  const path = join(folder, 'inventory.sqlite')
  const f = await fixture(t, path)
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  const supplier = (
    await f.command('supplier.create', {
      code: 'CONCURRENT-PO',
      name: 'Nhà cung cấp cạnh tranh',
    })
  ).result.id
  const orderId = (
    await f.command('purchaseOrder.create', {
      warehouseId: f.warehouse,
      supplierId: supplier,
      lines: [{ skuId: f.sku, quantity: 8, unitCost: 90 }],
    })
  ).result.id
  const approved = await f.command('purchaseOrder.approve', { id: orderId })
  const lineId = approved.purchaseOrders.find((item) => item.id === orderId).lines[0].id
  const first = (
    await f.command('purchaseOrder.receive', {
      id: orderId,
      lines: [{ purchaseOrderLineId: lineId, quantity: 4 }],
    })
  ).result.id
  const second = (
    await f.command('purchaseOrder.receive', {
      id: orderId,
      lines: [{ purchaseOrderLineId: lineId, quantity: 4 }],
    })
  ).result.id
  await f.command('document.approve', { id: first })
  await f.command('document.approve', { id: second })
  const results = await postInSeparateProcesses(path, f.actor, [first, second])
  assert.equal(results.filter((result) => result.ok).length, 2)
  const snapshot = await f.inventory.snapshot(f.actor)
  const order = snapshot.purchaseOrders.find((item) => item.id === orderId)
  assert.equal(order.status, 'received')
  assert.equal(order.lines[0].receivedQuantity, 8)
  assert.equal(snapshot.balances[0].onHand, 8)
  assert.equal(snapshot.balances[0].inventoryValue, 720)
  assert.equal(snapshot.ledger.filter((entry) => entry.kind === 'receipt').length, 2)
})

test('concurrent issues cannot consume the same reservation twice', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'smartsales-reservation-concurrent-'))
  const path = join(folder, 'inventory.sqlite')
  const f = await fixture(t, path)
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  await f.receipt(10)
  const held = (
    await f.command('reservation.create', {
      warehouseId: f.warehouse,
      skuId: f.sku,
      quantity: 5,
      reference: 'SO-COMPETING',
    })
  ).result.id
  const line = {
    skuId: f.sku,
    quantity: 3,
    reservationAllocations: [{ reservationId: held, quantity: 3 }],
  }
  const issues = [await f.document('issue', [line]), await f.document('issue', [line])]
  for (const issue of issues) await f.command('document.approve', { id: issue })
  const results = await postInSeparateProcesses(path, f.actor, issues)
  assert.equal(results.filter((result) => result.ok).length, 1)
  assert.equal(results.find((result) => !result.ok).code, 'RESERVATION_UNAVAILABLE')
  const snapshot = await f.inventory.snapshot(f.actor)
  assert.equal(snapshot.reservations[0].quantityRemaining, 2)
  assert.equal(snapshot.reservations[0].consumedQuantity, 3)
  assert.equal(snapshot.balances[0].onHand, 7)
  assert.equal(snapshot.balances[0].reserved, 2)
  assert.equal(snapshot.balances[0].available, 5)
  assert.equal(snapshot.ledger.filter((entry) => entry.kind === 'issue').length, 1)
  assert.deepEqual(
    snapshot.ledger
      .filter((entry) => entry.reservationId === held)
      .map((entry) => [entry.kind, entry.reservedDelta, entry.reservedAfter]),
    [
      ['reservation_consumed', -3, 2],
      ['reserved', 5, 5],
    ],
  )
})

test('file-backed state survives reopening and checksum migrations apply exactly once', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'smartsales-reopen-'))
  const path = join(folder, 'inventory.sqlite')
  let db = openDatabase(path)
  t.after(() => {
    db.close()
    rmSync(folder, { recursive: true, force: true })
  })
  db.prepare('INSERT INTO tenants(id,name,created_at) VALUES (?,?,?)').run(
    'persisted',
    'Doanh nghiệp thật',
    new Date().toISOString(),
  )
  db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES (?,?,?,?)').run(
    'owner',
    'persisted',
    'Owner',
    'owner',
  )
  const actor = { tenantId: 'persisted', userId: 'owner', role: 'owner' }
  const warehouse = (
    await createInventory(db).command(
      actor,
      'warehouse.create',
      { code: 'PERSIST', name: 'Kho lưu bền' },
      randomUUID(),
    )
  ).result.id
  const migrationCount = db.prepare('SELECT COUNT(*) AS total FROM schema_migrations').get().total
  assert.equal(db.prepare('PRAGMA journal_mode').get().journal_mode, 'wal')
  assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys, 1)
  db.close()
  db = openDatabase(path)
  assert.equal(
    db.prepare('SELECT COUNT(*) AS total FROM schema_migrations').get().total,
    migrationCount,
  )
  const snapshot = await createInventory(db).snapshot(actor)
  assert.equal(snapshot.warehouses[0].id, warehouse)
  assert.equal(snapshot.auditEvents[0].action, 'warehouse.create')
})

test('actual independent processes cannot oversell the same file-backed balance', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'smartsales-inventory-'))
  const path = join(folder, 'inventory.sqlite')
  const f = await fixture(t, path)
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  await f.receipt(5)
  const issues = []
  for (let index = 0; index < 2; index++) {
    const document = await f.document('issue', [{ skuId: f.sku, quantity: 4 }])
    await f.command('document.approve', { id: document })
    issues.push(document)
  }
  const databaseUrl = new URL('../../database.mjs', import.meta.url).href
  const inventoryUrl = new URL('./service.mjs', import.meta.url).href
  const workerCode = `import {openDatabase} from ${JSON.stringify(databaseUrl)}; import {createInventory} from ${JSON.stringify(inventoryUrl)};
    const [path,actor,document,key]=process.argv.slice(1); const db=openDatabase(path); const engine=createInventory(db);
    process.on('message',async()=>{let result;try {await engine.command(JSON.parse(actor),'document.post',{id:document},key);result={ok:true}}catch(error){result={ok:false,code:error.code,message:error.message}}finally{db.close()};process.send(result,()=>process.exit(0))});process.send({ready:true});`
  const workers = issues.map((document) => {
    const child = spawn(
      process.execPath,
      [
        '--experimental-sqlite',
        '--input-type=module',
        '-e',
        workerCode,
        path,
        JSON.stringify(f.actor),
        document,
        randomUUID(),
      ],
      { stdio: ['ignore', 'pipe', 'pipe', 'ipc'] },
    )
    t.after(() => {
      if (child.exitCode === null) child.kill()
    })
    let stderr = ''
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })
    const ready = new Promise((resolve, reject) => {
      child.on('error', reject)
      child.on('message', (message) => {
        if (message.ready) resolve()
      })
      child.on('exit', (code) => {
        if (code !== 0) reject(new Error(`Worker exited ${code}: ${stderr}`))
      })
    })
    const result = new Promise((resolve, reject) => {
      child.on('error', reject)
      child.on('message', (message) => {
        if (!message.ready) resolve(message)
      })
      child.on('exit', (code) => {
        if (code !== 0) reject(new Error(`Worker exited ${code}: ${stderr}`))
      })
    })
    return { child, ready, result }
  })
  await Promise.all(workers.map((worker) => worker.ready))
  for (const worker of workers) worker.child.send('post')
  const results = await Promise.all(workers.map((worker) => worker.result))
  assert.equal(results.filter((result) => result.ok).length, 1)
  assert.equal(results.find((result) => !result.ok).code, 'INSUFFICIENT_STOCK')
  const snapshot = await f.inventory.snapshot(f.actor)
  assert.equal(snapshot.balances[0].onHand, 1)
  assert.equal(snapshot.balances[0].inventoryValue, 100)
  assert.equal(snapshot.ledger.length, 2)
  assert.equal(snapshot.documents.filter((document) => document.status === 'posted').length, 2)
})
