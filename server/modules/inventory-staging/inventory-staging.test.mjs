import { describe, expect, it } from 'vitest'
import { openDatabase } from '../../database.mjs'
import { fixture, test as fixtureTest } from '../inventory/test-fixture.mjs'

describe('inventory import staging migration', () => {
  it('creates tenant-scoped batch and row tables', () => {
    const db = openDatabase()
    try {
      const tables = db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'inventory_import_%'",
        )
        .all()
        .map((row) => row.name)
      expect(tables).toContain('inventory_import_batches')
      expect(tables).toContain('inventory_import_batch_rows')
    } finally {
      db.close()
    }
  })
})

fixtureTest('creating a staging batch leaves stock balances unchanged', async (testContext) => {
  const context = await fixture(testContext)
  const { createInventoryStaging } = await import('./service.mjs')
  const staging = createInventoryStaging(context.db, context.inventory)
  const zeroStockBatch = await staging.createBatch(context.actor, {
    warehouseId: context.warehouse,
    fileName: 'zero-stock.xlsx',
    importMode: 'opening_stock',
    rows: [
      {
        sku: 'ZERO-1',
        name: 'Zero stock product',
        category: 'Điện tử',
        subCategory: 'Camera & An ninh',
        quantity: 0,
        cost: null,
        price: 0,
      },
    ],
  })
  expect(
    (await staging.approveBatch(context.actor, zeroStockBatch.id, 'zero-stock-opening-key')).status,
  ).toBe('approved')
  const zeroSku = context.db
    .prepare('SELECT id FROM inventory_skus WHERE tenant_id=? AND sku=?')
    .get(context.actor.tenantId, 'ZERO-1')
  expect(
    context.db
      .prepare('SELECT COUNT(*) AS count FROM ledger WHERE tenant_id=? AND sku_id=?')
      .get(context.actor.tenantId, zeroSku.id).count,
  ).toBe(0)
  const before =
    context.db
      .prepare('SELECT on_hand FROM balances WHERE tenant_id=? AND sku_id=? AND warehouse_id=?')
      .get(context.actor.tenantId, context.sku, context.warehouse)?.on_hand ?? 0
  const batch = await staging.createBatch(context.actor, {
    warehouseId: context.warehouse,
    fileName: 'stock.xlsx',
    importMode: 'opening_stock',
    note: '',
    rows: [
      {
        sku: 'NEW-1',
        name: 'New product',
        category: 'Điện tử',
        subCategory: 'Camera & An ninh',
        fulfillmentMode: 'stocked',
        unit: 'piece',
        price: 0,
        quantity: 2,
        cost: 100,
        serialTracked: false,
        warrantyMonths: 0,
        reorderPoint: 0,
        maxStock: 10,
        leadTimeDays: 0,
      },
    ],
  })
  const afterStock =
    context.db
      .prepare('SELECT on_hand FROM balances WHERE tenant_id=? AND sku_id=? AND warehouse_id=?')
      .get(context.actor.tenantId, context.sku, context.warehouse)?.on_hand ?? 0
  expect(afterStock).toBe(before)
  const pending = context.db
    .prepare('SELECT status FROM inventory_import_batches WHERE tenant_id=? AND id=?')
    .get(context.actor.tenantId, batch.id)
  expect(pending.status).toBe('pending_review')
  const newSkuBefore = context.db
    .prepare('SELECT id FROM inventory_skus WHERE tenant_id=? AND sku=?')
    .get(context.actor.tenantId, 'NEW-1')
  expect(newSkuBefore).toBeUndefined()
  const approved = await staging.approveBatch(context.actor, batch.id, 'opening-stock-key-1')
  expect(approved.status).toBe('approved')
  expect((await staging.approveBatch(context.actor, batch.id, 'opening-stock-key-1')).id).toBe(
    batch.id,
  )
  const newBalance = context.db
    .prepare(
      `SELECT b.on_hand FROM balances b JOIN inventory_skus s
        ON s.tenant_id=b.tenant_id AND s.id=b.sku_id
        WHERE b.tenant_id=? AND s.sku=? AND b.warehouse_id=?`,
    )
    .get(context.actor.tenantId, 'NEW-1', context.warehouse)
  expect(newBalance?.on_hand).toBe(2)
  const newSku = context.db
    .prepare('SELECT id FROM inventory_skus WHERE tenant_id=? AND sku=?')
    .get(context.actor.tenantId, 'NEW-1')
  const newLedger = context.db
    .prepare(
      'SELECT COALESCE(SUM(quantity),0) AS quantity FROM ledger WHERE tenant_id=? AND sku_id=? AND warehouse_id=?',
    )
    .get(context.actor.tenantId, newSku.id, context.warehouse)
  expect(newLedger.quantity).toBe(newBalance.on_hand)
})

fixtureTest(
  'catalog updates preserve balances and reconciliation posts only the delta',
  async (testContext) => {
    const context = await fixture(testContext)
    const { createInventoryStaging } = await import('./service.mjs')
    const staging = createInventoryStaging(context.db, context.inventory)
    await context.command('sku.update', {
      id: context.sku,
      category: 'Điện tử',
      subCategory: 'Camera & An ninh',
    })
    const secondLocation = (
      await context.command('location.create', {
        warehouseId: context.warehouse,
        code: 'BACK',
        name: 'Back shelf',
      })
    ).result.id
    await context.receipt(5, 100, { locationId: secondLocation })
    const common = {
      sku: 'LUMI-HC',
      name: 'Updated product',
      category: 'Điện tử',
      subCategory: 'Camera & An ninh',
      fulfillmentMode: 'stocked',
      unit: 'Cái',
      price: 200,
      quantity: 0,
      cost: 100,
      serialTracked: false,
      warrantyMonths: 0,
      reorderPoint: 2,
      maxStock: 10,
      leadTimeDays: 7,
    }
    const update = await staging.createBatch(context.actor, {
      warehouseId: context.warehouse,
      fileName: 'catalog.xlsx',
      importMode: 'update_catalog',
      note: '',
      rows: [common],
    })
    await staging.approveBatch(context.actor, update.id, 'catalog-update-key-1')
    expect(
      context.db
        .prepare(
          'SELECT COALESCE(SUM(on_hand),0) AS on_hand FROM balances WHERE tenant_id=? AND sku_id=? AND warehouse_id=?',
        )
        .get(context.actor.tenantId, context.sku, context.warehouse).on_hand,
    ).toBe(5)
    const reconcile = await staging.createBatch(context.actor, {
      warehouseId: context.warehouse,
      fileName: 'count.xlsx',
      importMode: 'reconcile_stock',
      note: '',
      rows: [{ ...common, quantity: 2 }],
    })
    const detail = await staging.getBatch(context.actor, reconcile.id)
    expect(detail.rows[0].reconciliation).toEqual({
      currentQuantity: 5,
      targetQuantity: 2,
      delta: -3,
    })
    await staging.approveBatch(context.actor, reconcile.id, 'stock-count-key-1')
    const balance = context.db
      .prepare(
        'SELECT COALESCE(SUM(on_hand),0) AS on_hand FROM balances WHERE tenant_id=? AND sku_id=? AND warehouse_id=?',
      )
      .get(context.actor.tenantId, context.sku, context.warehouse)
    const ledger = context.db
      .prepare(
        'SELECT COALESCE(SUM(quantity),0) AS quantity FROM ledger WHERE tenant_id=? AND sku_id=? AND warehouse_id=?',
      )
      .get(context.actor.tenantId, context.sku, context.warehouse)
    expect(balance.on_hand).toBe(2)
    expect(ledger.quantity).toBe(balance.on_hand)
    const completed = await staging.getBatch(context.actor, reconcile.id)
    expect(completed.rows[0].reconciliation).toEqual({
      currentQuantity: 5,
      targetQuantity: 2,
      delta: -3,
    })
  },
)

fixtureTest('rejecting a batch does not create products or move stock', async (testContext) => {
  const context = await fixture(testContext)
  const { createInventoryStaging } = await import('./service.mjs')
  const staging = createInventoryStaging(context.db, context.inventory)
  const uncategorizedBatch = await staging.createBatch(context.actor, {
    warehouseId: context.warehouse,
    fileName: 'uncategorized.xlsx',
    importMode: 'opening_stock',
    note: '',
    rows: [
      {
        sku: 'UNCAT-1',
        name: 'Uncategorized product',
        category: '',
        subCategory: 'Camera & An ninh',
        fulfillmentMode: 'stocked',
        unit: 'Cái',
        price: 150,
        quantity: 3,
        cost: 80,
        serialTracked: false,
        warrantyMonths: 0,
        reorderPoint: 0,
        maxStock: 10,
        leadTimeDays: 0,
      },
      {
        sku: 'UNCAT-2',
        name: 'Unknown category product',
        category: 'Danh mục ngoài cây',
        subCategory: '',
        fulfillmentMode: 'stocked',
        unit: 'Cái',
        price: 150,
        quantity: 1,
        cost: 80,
        serialTracked: false,
        warrantyMonths: 0,
        reorderPoint: 0,
        maxStock: 10,
        leadTimeDays: 0,
      },
    ],
  })
  expect(uncategorizedBatch.rows[0].severity).toBe('valid')
  expect(uncategorizedBatch.rows[0].warnings).toHaveLength(0)
  expect(uncategorizedBatch.rows[1].severity).toBe('valid')
  await staging.approveBatch(context.actor, uncategorizedBatch.id, 'uncat-approve-key-1')
  const createdUncat = context.db
    .prepare('SELECT category,sub_category FROM inventory_skus WHERE tenant_id=? AND sku=?')
    .get(context.actor.tenantId, 'UNCAT-1')
  expect(createdUncat).toEqual({ category: '', sub_category: '' })
  const createdUnknown = context.db
    .prepare('SELECT category,sub_category FROM inventory_skus WHERE tenant_id=? AND sku=?')
    .get(context.actor.tenantId, 'UNCAT-2')
  expect(createdUnknown).toEqual({ category: '', sub_category: '' })

  await context.command('sku.update', {
    id: context.sku,
    category: 'Điện tử',
    subCategory: 'Camera & An ninh',
  })
  const keepCategoryUpdate = await staging.createBatch(context.actor, {
    warehouseId: context.warehouse,
    fileName: 'price-only.xlsx',
    importMode: 'update_catalog',
    note: '',
    rows: [
      {
        sku: 'LUMI-HC',
        name: 'Price updated only',
        category: '',
        subCategory: '',
        price: 250,
        quantity: 0,
      },
    ],
  })
  await staging.approveBatch(context.actor, keepCategoryUpdate.id, 'keep-cat-update-key-1')
  const preserved = context.db
    .prepare('SELECT category,sub_category,price FROM inventory_skus WHERE tenant_id=? AND id=?')
    .get(context.actor.tenantId, context.sku)
  expect(preserved).toEqual({
    category: 'Điện tử',
    sub_category: 'Camera & An ninh',
    price: 250,
  })

  const batch = await staging.createBatch(context.actor, {
    warehouseId: context.warehouse,
    fileName: 'reject.xlsx',
    importMode: 'opening_stock',
    note: '',
    rows: [
      {
        sku: 'REJECT-1',
        name: 'Pending product',
        category: 'Điện tử',
        subCategory: 'Camera & An ninh',
        fulfillmentMode: 'stocked',
        unit: 'Cái',
        price: 100,
        quantity: 0,
        cost: 0,
        serialTracked: false,
        warrantyMonths: 0,
        reorderPoint: 0,
        maxStock: 10,
        leadTimeDays: 0,
      },
    ],
  })
  expect(
    (await staging.rejectBatch(context.actor, batch.id, { reason: 'Wrong import file' })).status,
  ).toBe('rejected')
  expect(
    context.db
      .prepare('SELECT 1 FROM inventory_skus WHERE tenant_id=? AND sku=?')
      .get(context.actor.tenantId, 'REJECT-1'),
  ).toBeUndefined()
})

fixtureTest(
  'inventory staging route validates and accepts a pending batch',
  async (testContext) => {
    const context = await fixture(testContext)
    const { handleRoute } = await import('./inventory-staging.routes.mjs')
    let status = 0
    let response = null
    const body = {
      warehouseId: context.warehouse,
      fileName: 'route.xlsx',
      importMode: 'opening_stock',
      note: '',
      rows: [
        {
          sku: 'ROUTE-1',
          name: 'Route product',
          category: 'Điện tử',
          subCategory: 'Camera & An ninh',
          fulfillmentMode: 'stocked',
          unit: 'Cái',
          price: 100,
          quantity: 0,
          cost: 0,
          reorderPoint: 0,
          maxStock: 10,
          leadTimeDays: 0,
          serialTracked: false,
          warrantyMonths: 0,
        },
      ],
    }
    const handled = await handleRoute({
      request: { method: 'POST', headers: {} },
      url: new URL('http://inventory.local/api/v1/inventory/import-batches'),
      db: context.db,
      actor: context.actor,
      inventory: context.inventory,
      pathId: (value) => value,
      readJson: async () => body,
      send: (code, payload) => {
        status = code
        response = payload
      },
    })
    expect(handled).toBe(true)
    expect(status).toBe(201)
    expect(response.status).toBe('pending_review')
  },
)
