import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createInventoryServer, hashToken } from '../../http.mjs'
import { fixture, test } from './test-fixture.mjs'

test('workspace pages respect tenant, filters, ordering and full counters; retries return a fresh page', async (t) => {
  const f = await fixture(t)
  const { db, inventory, actor, sku, warehouse } = f
  const token = randomUUID()
  db.prepare(
    'INSERT INTO access_tokens(token_hash,user_id,tenant_id,expires_at,created_at) VALUES(?,?,?,?,?)',
  ).run(
    hashToken(token),
    actor.userId,
    actor.tenantId,
    '2099-01-01T00:00:00Z',
    new Date().toISOString(),
  )
  const server = createInventoryServer({ db, inventory })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const key = randomUUID()
  async function get(query, body, expected = 200) {
    const response = await fetch(
      'http://127.0.0.1:' + server.address().port + '/api/v1/inventory/workspace?' + query,
      {
        method: body ? 'POST' : 'GET',
        headers: {
          authorization: 'Bearer ' + token,
          'content-type': 'application/json',
          'idempotency-key': key,
        },
        body: JSON.stringify(body),
      },
    )
    assert.equal(response.status, expected)
    return response.json()
  }
  for (const query of [
    'view=documents&page=0',
    'view=stock&view=orders',
    'view=orders&tenantId=other',
    'view=missing',
  ])
    await get(query, undefined, 400)
  await f.command('sku.update', { id: sku, price: 100 })
  await f.receipt(50)
  const second = (await f.command('warehouse.create', { code: 'HN', name: 'Kho Hà Nội' })).result.id
  for (let i = 0; i < 21; i++) {
    await f.command('salesOrder.create', {
      warehouseId: warehouse,
      customerReference: i === 1 ? 'Đặng Hòa' : 'Test',
      lines: [{ skuId: sku, quantity: 1 }],
    })
    if (i < 10)
      await f.document('receipt', [{ skuId: sku, quantity: 1, unitCost: 100 }], {
        warehouseId: second,
      })
  }
  const full = await inventory.snapshot(actor)
  const first = await get('view=orders')
  const last = await get('view=orders&page=2')
  assert.equal(first.salesOrders.length, 20)
  assert.deepEqual([...first.salesOrders, ...last.salesOrders], full.salesOrders)
  assert.equal(last.workspace.counts.draft, 21)
  assert.equal(last.ledger.length, 0)
  const match = await get('view=orders&search=dang+hoa&page=2')
  assert.equal(match.workspace.page, 1)
  assert.equal(match.salesOrders[0].customerReference, 'Đặng Hòa')
  const searched = await get('view=orders&search=lumi-hc+bo+dieu+khien&page=2')
  assert.equal(searched.workspace.total, 21)
  assert.deepEqual(searched.salesOrders, last.salesOrders)
  assert.equal((await get('view=orders&search=%25')).workspace.total, 0)
  const docs = await get('view=documents')
  const older = await get('view=documents&page=2')
  assert.equal(docs.documents.length, 10)
  assert.deepEqual(
    [...docs.documents, ...older.documents].map((d) => d.id),
    full.documents.map((d) => d.id),
  )
  assert.equal((await get('view=documents&warehouse=' + warehouse)).workspace.total, 1)
  assert.equal((await get('view=documents&to=2000-01-01')).workspace.total, 0)
  const confirm = { action: 'salesOrder.confirm', input: { id: last.salesOrders[0].id } }
  await get('view=orders', confirm)
  const retry = await get('view=fulfillment', confirm)
  assert.equal(retry.salesOrders.length, 1)
  assert.equal(retry.salesOrders[0].status, 'confirmed')
  const overview = await get('view=overview')
  assert.equal(overview.workspace.counts.confirmed, 1)
  assert.equal(overview.workspace.counts.documents, 10)
  assert.equal(overview.balances[0].reserved, 1)
  assert.deepEqual(overview.salesOrders, [])
  assert.deepEqual(overview.documents, [])
  const issued = (await f.command('salesOrder.fulfill', { id: confirm.input.id })).result.documentId
  const sources = await get('view=returns')
  assert.equal(sources.documents.length, 0)
  assert.equal(sources.workspace.issues[0].id, issued)
  const detail = await get('view=returns&source=' + issued)
  assert.equal(detail.documents.length, 1)
  assert.equal(detail.documents[0].lines[0].inventoryValue, 100)
  assert.equal((await get('view=returns&search=missing')).workspace.total, 0)
  const shipped = await get('view=orders&status=fulfilled')
  assert.equal(shipped.salesOrders[0].fulfillmentDocumentId, issued)
  assert.equal((await get('view=serials')).salesOrders.length, 0)
  const item = shipped.salesOrders[0].lines[0]
  await f.command('salesOrder.return', {
    id: confirm.input.id,
    reason: 'Khách trả lại hàng',
    lines: [{ lineId: item.id, quantity: 1 }],
  })
  assert.equal((await get('view=orders&status=fulfilled')).workspace.total, 0)
  assert.equal((await get('view=orders&status=returned')).workspace.total, 1)
  const returned = (await get('view=orders&page=2')).salesOrders[0]
  assert.equal(returned.lines[0].returnedQuantity, 1)
  assert.deepEqual(returned.lines[0].reservationIds, item.reservationIds)
  const other = { tenantId: 'tenant-b', userId: 'tenant-b-owner', role: 'owner' }
  assert.equal((await inventory.snapshot(other, {}, { view: 'orders' })).workspace.total, 0)
  assert.equal((await inventory.snapshot(other, {}, { view: 'documents' })).workspace.total, 0)
})

test('stock, lots and purchasing retain their data without leaking cost to a receiver', async (t) => {
  const f = await fixture(t)
  await f.receipt(4)
  const receiver = { ...f.actor, userId: 'tenant-a-receiver', role: 'receiver' }
  const stock = await f.inventory.snapshot(receiver, {}, { view: 'stock' })
  assert.equal(stock.balances[0].onHand, 4)
  assert.equal('inventoryValue' in stock.balances[0], false)
  assert.equal('cost' in stock.skus[0], false)
  assert.equal(stock.balances[0].lots, undefined)
  const { locationId, lotCount } = stock.balances[0]
  const lots = await f.inventory.snapshot(
    f.actor,
    {},
    { view: 'lots', sku: f.sku, location: locationId, warehouse: f.warehouse },
  )
  assert.ok(lotCount > 0)
  assert.equal(lots.balances[0].lots.length, lotCount)
  assert.equal(lots.documents[0].id, lots.balances[0].lots[0].sourceDocumentId)
  assert.equal(
    (await f.inventory.snapshot(f.actor, {}, { view: 'purchasing' })).balances[0].available,
    4,
  )
})

test('workspace slices stock after filtering, resolves all pages and limits references', async (t) => {
  const { inventory, actor, warehouse, sku, receipt, command } = await fixture(t)
  await receipt(5)
  const run = async (action, input) =>
    (await inventory.executeInTransaction(actor, action, input)).id
  const lines = []
  for (let i = 0; i < 100; i++) {
    lines.push({
      skuId: await run('sku.create', { sku: 'A-' + i, name: 'S' + i, cost: 25, price: 50 }),
      quantity: 3,
      unitCost: 25,
    })
  }
  const id = await run('document.create', { type: 'receipt', warehouseId: warehouse, lines })
  await run('document.approve', { id })
  await run('document.post', { id })
  const read = (view, options = {}) => inventory.snapshot(actor, {}, { view, ...options })
  const first = await read('stock')
  const last = await read('stock', { page: 999 })
  assert.equal(first.balances.length, 100)
  assert.equal(first.workspace.total, 101)
  assert.equal(last.workspace.page, 2)
  assert.equal(new Set([...first.balances, ...last.balances].map((b) => b.skuId)).size, 101)
  assert.equal((await read('stock', { search: 'dieu khien' })).balances[0].skuId, sku)
  assert.equal((await read('stock', { warehouse: 'other' })).workspace.total, 0)
  assert.equal((await read('stock', { sku })).balances[0].available, 5)
  assert.equal((await read('orders')).skus.length, 0)
  assert.equal((await read('stock', { sku, warehouse })).workspace.available, 5)
  assert.equal((await read('settings', { page: 2 })).skus.length, 1)
  assert.equal((await read('catalog', { availability: '1' })).balances.length, 101)
  assert.equal((await read('catalog')).balances.length, 0)
  assert.equal((await read('overview')).workspace.summary.onHand, 305)
  assert.equal((await read('overview', { warehouse: 'other' })).workspace.summary.available, 0)
  for (const view of ['catalog', 'stock', 'settings']) {
    const viewer = { ...actor, userId: 'tenant-a-viewer', role: 'viewer' }
    const data = await inventory.snapshot(viewer, {}, { view })
    assert.equal(data.workspace.total, 0)
    assert.deepEqual(data.skus, [])
  }
  await command('sku.update', { id: sku, price: 50 })
  await command('salesOrder.create', {
    warehouseId: warehouse,
    customerReference: 'TEST',
    lines: [{ skuId: sku, quantity: 1 }],
  })
  assert.deepEqual(
    (await read('orders')).skus.map((s) => s.id),
    [sku],
  )
  assert.equal((await read('orders')).balances.length, 1)
  assert.equal((await read('history')).skus.length, 101)
  assert.equal(
    (await inventory.snapshot(actor, { beforeSequence: 2 }, { view: 'history' })).skus.length,
    1,
  )
})
