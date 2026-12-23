import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createInventoryExportService } from './service.mjs'
import { fixture, test } from '../inventory/test-fixture.mjs'

const createProduct = async (f, sku, category) =>
  (
    await f.command('sku.create', {
      sku,
      name: `${sku} sample`,
      category,
      unit: 'Cái',
      cost: 100,
    })
  ).result.id

test('stock preview and download keep FEFO lots out of spreadsheet cells', async (t) => {
  const f = await fixture(t)
  await f.post(await f.document('receipt', [{ skuId: f.sku, quantity: 3, unitCost: 500 }]))
  const service = createInventoryExportService(f.db, f.inventory)
  for (const previewOnly of [true, false]) {
    const result = await service.query(f.actor, {
      datasets: ['stock_balances', 'sku_catalog'],
      previewOnly,
    })
    const row = result.datasets.stock_balances.rows.find((item) => item.skuId === f.sku)
    assert.equal(row.onHand, 3)
    assert.equal(row.inventoryValue, 1500)
    assert.equal('lots' in row, false)
    for (const value of Object.values(JSON.parse(JSON.stringify(row)))) {
      assert.ok(value === null || ['number', 'boolean', 'string'].includes(typeof value))
    }
  }
})

test('exports every matching ledger row beyond the snapshot page and records audit details', async (t) => {
  const f = await fixture(t)
  const locationId = (await f.inventory.snapshot(f.actor)).locations[0].id
  const insert = f.db.prepare(
    `INSERT INTO ledger(id,tenant_id,warehouse_id,location_id,sku_id,document_id,count_id,
      kind,quantity,value_change,on_hand_after,value_after,actor_id,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  )
  for (let index = 0; index < 205; index++)
    insert.run(
      randomUUID(),
      f.actor.tenantId,
      f.warehouse,
      locationId,
      f.sku,
      null,
      null,
      'receipt',
      1,
      100,
      1,
      100,
      f.actor.userId,
      `2026-03-${String((index % 28) + 1).padStart(2, '0')}T12:00:00.000Z`,
    )
  const service = createInventoryExportService(f.db, f.inventory)
  const result = await service.query(f.actor, {
    datasets: ['ledger'],
    filters: { fromDate: '2026-03-01', toDate: '2026-03-31' },
  })
  assert.equal(result.datasets.ledger.totalRows, 205)
  assert.equal(result.datasets.ledger.rows.length, 205)
  assert.equal(result.datasets.ledger.truncated, false)
  const audit = f.db
    .prepare('SELECT details_json FROM audit_events WHERE tenant_id=? AND action=?')
    .get(f.actor.tenantId, 'inventory.export')
  assert.deepEqual(JSON.parse(audit.details_json).rowCounts, { ledger: 205 })
})

test('restricts F1 and F2 exports to assigned product categories', async (t) => {
  const f = await fixture(t)
  await createProduct(f, 'SCOPE-IN', 'Điện tử')
  await createProduct(f, 'SCOPE-OUT', 'Thực phẩm')
  const service = createInventoryExportService(f.db, f.inventory)
  for (const role of ['manager', 'staff']) {
    const userId = `${f.actor.tenantId}-${role}`
    f.db
      .prepare(
        'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES (?,?,?,?,?,?)',
      )
      .run(
        randomUUID(),
        f.actor.tenantId,
        userId,
        'Điện tử',
        f.actor.userId,
        new Date().toISOString(),
      )
    const result = await service.query(
      { tenantId: f.actor.tenantId, userId, role },
      { datasets: ['sku_catalog'], filters: { stockState: 'all' }, previewOnly: true },
    )
    assert.deepEqual(
      result.datasets.sku_catalog.rows.map((row) => row.sku),
      ['SCOPE-IN'],
    )
    assert.equal('metadataJson' in result.datasets.sku_catalog.rows[0], false)
    assert.equal('leadTimeDays' in result.datasets.sku_catalog.rows[0], true)
    assert.equal('serialTracked' in result.datasets.sku_catalog.rows[0], true)
    assert.equal('warrantyMonths' in result.datasets.sku_catalog.rows[0], true)
    assert.equal('imageUrl' in result.datasets.sku_catalog.rows[0], true)
    assert.equal('description' in result.datasets.sku_catalog.rows[0], true)
  }
})

test('redacts every inventory valuation for an actor without cost permission', async (t) => {
  const f = await fixture(t)
  const skuId = await createProduct(f, 'COST-SCOPE', 'Thiết bị')
  f.db
    .prepare(
      'INSERT INTO user_product_scopes(id,tenant_id,user_id,category,assigned_by,created_at) VALUES (?,?,?,?,?,?)',
    )
    .run(
      randomUUID(),
      f.actor.tenantId,
      'tenant-a-manager',
      'Thiết bị',
      f.actor.userId,
      new Date().toISOString(),
    )
  const receipt = await f.document('receipt', [{ skuId, quantity: 3, unitCost: 500 }])
  await f.post(receipt)
  const result = await createInventoryExportService(f.db, f.inventory).query(
    { tenantId: f.actor.tenantId, userId: 'tenant-a-manager', role: 'manager' },
    { datasets: ['stock_balances', 'sku_catalog'], filters: { category: 'Thiết bị' } },
  )
  assert.equal(result.canViewCost, false)
  const serialized = JSON.stringify(result)
  for (const field of [
    'cost',
    'unitCost',
    'averageCost',
    'inventoryValue',
    'valueChange',
    'valueAfter',
  ])
    assert.equal(serialized.includes(`"${field}"`), false)
})

test('rejects purchase-order export when the actor has no matching read permission', async (t) => {
  const f = await fixture(t)
  const service = createInventoryExportService(f.db, f.inventory)
  await assert.rejects(
    () =>
      service.query(
        { tenantId: f.actor.tenantId, userId: 'tenant-a-viewer', role: 'viewer' },
        { datasets: ['purchase_orders'] },
      ),
    (error) => error.code === 'FORBIDDEN',
  )
})
