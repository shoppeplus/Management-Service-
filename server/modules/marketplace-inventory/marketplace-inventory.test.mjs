import { describe, expect, it } from 'vitest'
import { calculatePublishableStock, classifyStockDrift, groupMarketplaceSkus } from './service.mjs'
import { fixture, test as fixtureTest } from '../inventory/test-fixture.mjs'

describe('marketplace inventory calculations', () => {
  it('groups matching seller SKUs across shops and applies the selected quantity rule', () => {
    const variants = [
      {
        shopId: 'shop-a',
        productId: 'product-a',
        externalSkuId: 'sku-a',
        sellerSku: 'shared-01',
        title: 'Product A',
        remoteQuantity: 4,
      },
      {
        shopId: 'shop-b',
        productId: 'product-b',
        externalSkuId: 'sku-b',
        sellerSku: 'SHARED-01',
        title: 'Product B',
        remoteQuantity: 7,
      },
    ]

    expect(groupMarketplaceSkus(variants, { rule: 'max' })[0]).toMatchObject({
      sku: 'SHARED-01',
      quantity: 7,
      marketplaceSkus: [
        { shopId: 'shop-a', productId: 'product-a', externalSkuId: 'sku-a' },
        { shopId: 'shop-b', productId: 'product-b', externalSkuId: 'sku-b' },
      ],
    })

    expect(
      groupMarketplaceSkus(variants, { rule: 'primary_shop', primaryShopId: 'shop-a' })[0].quantity,
    ).toBe(4)
    expect(groupMarketplaceSkus(variants, { rule: 'sum' })[0].quantity).toBe(11)
  })

  it('computes buffered allocation and flags overselling risk', () => {
    const publishable = calculatePublishableStock(15, 3, 80)
    expect(publishable).toBe(9)
    expect(classifyStockDrift(10, publishable, 'warehouse_master')).toBe('OVERSOLD_RISK')
    expect(classifyStockDrift(8, publishable, 'warehouse_master')).toBe('UNDER_PUBLISHED')
    expect(classifyStockDrift(9, publishable, 'warehouse_master')).toBe('IN_SYNC')
    expect(classifyStockDrift(100, 0, 'mirror')).toBe('IN_SYNC')
  })
})

fixtureTest(
  'staging a marketplace bootstrap posts opening stock and links the remote SKU',
  async (t) => {
    const { db, inventory, actor, warehouse } = await fixture(t)
    const { createMarketplaceInventory } = await import('./service.mjs')
    const marketplace = createMarketplaceInventory(db, inventory)
    const timestamp = new Date().toISOString()
    db.prepare(
      `INSERT INTO tiktokshop_shop_registry(
      tenant_id,shop_id,shop_name,first_connected_at,last_connected_at
    ) VALUES(?,?,?,?,?)`,
    ).run(actor.tenantId, 'shop-a', 'Shop A', timestamp, timestamp)
    db.prepare(
      `INSERT INTO tiktokshop_catalog_products(
      tenant_id,shop_id,product_id,title,status,last_seen_at
    ) VALUES(?,?,?,?,?,?)`,
    ).run(actor.tenantId, 'shop-a', 'product-a', 'Remote product', 'ACTIVATE', timestamp)
    db.prepare(
      `INSERT INTO tiktokshop_catalog_skus(
      tenant_id,shop_id,product_id,external_sku_id,seller_sku,status,last_seen_at
    ) VALUES(?,?,?,?,?,?,?)`,
    ).run(actor.tenantId, 'shop-a', 'product-a', 'external-a', 'REMOTE-1', 'ACTIVATE', timestamp)
    db.prepare(
      `INSERT INTO tiktokshop_sku_stocks(
      tenant_id,shop_id,product_id,external_sku_id,remote_quantity,synced_at
    ) VALUES(?,?,?,?,?,?)`,
    ).run(actor.tenantId, 'shop-a', 'product-a', 'external-a', 5, timestamp)

    const preview = await marketplace.bootstrapPreview(actor, { mergeRule: 'sum' })
    expect(preview.products[0]).toMatchObject({ sku: 'REMOTE-1', quantity: 5 })
    const batch = await marketplace.bootstrapStage(actor, {
      warehouseId: warehouse,
      mergeRule: 'sum',
      products: [
        {
          sku: 'REMOTE-1',
          name: 'Imported product',
          category: 'Điện tử',
          subCategory: 'Camera & An ninh',
          cost: 50,
          price: 100,
        },
      ],
    })
    expect(batch.status).toBe('pending_review')
    const { createInventoryStaging } = await import('../inventory-staging/service.mjs')
    await createInventoryStaging(db, inventory).approveBatch(
      actor,
      batch.id,
      'marketplace-bootstrap-1',
    )

    const mapped = db
      .prepare(
        `SELECT c.internal_sku_id AS skuId FROM tiktokshop_catalog_skus c
       WHERE c.tenant_id=? AND c.shop_id=? AND c.product_id=? AND c.external_sku_id=?`,
      )
      .get(actor.tenantId, 'shop-a', 'product-a', 'external-a')
    const balance = db
      .prepare('SELECT on_hand FROM balances WHERE tenant_id=? AND warehouse_id=? AND sku_id=?')
      .get(actor.tenantId, warehouse, mapped.skuId)
    const ledger = db
      .prepare(
        'SELECT COALESCE(SUM(quantity),0) AS quantity FROM ledger WHERE tenant_id=? AND sku_id=?',
      )
      .get(actor.tenantId, mapped.skuId)
    expect(balance.on_hand).toBe(5)
    expect(ledger.quantity).toBe(5)
    expect(
      db
        .prepare(
          'SELECT sku_id FROM tiktokshop_product_assignments WHERE tenant_id=? AND shop_id=?',
        )
        .get(actor.tenantId, 'shop-a').sku_id,
    ).toBe(mapped.skuId)
  },
)

fixtureTest('reconciliation applies safety buffer and flags remote overselling', async (t) => {
  const { db, inventory, actor, warehouse, sku, receipt } = await fixture(t)
  await inventory.command(
    actor,
    'sku.update',
    { id: sku, category: 'Điện tử', subCategory: 'Camera & An ninh' },
    'marketplace-categorize-sku-1',
  )
  const { createMarketplaceInventory } = await import('./service.mjs')
  const marketplace = createMarketplaceInventory(db, inventory)
  const timestamp = new Date().toISOString()
  db.prepare(
    `INSERT INTO tiktokshop_shop_registry(
      tenant_id,shop_id,shop_name,first_connected_at,last_connected_at
    ) VALUES(?,?,?,?,?)`,
  ).run(actor.tenantId, 'shop-a', 'Shop A', timestamp, timestamp)
  db.prepare(
    `INSERT INTO tiktokshop_catalog_products(
      tenant_id,shop_id,product_id,title,status,last_seen_at
    ) VALUES(?,?,?,?,?,?)`,
  ).run(actor.tenantId, 'shop-a', 'product-a', 'Remote product', 'ACTIVATE', timestamp)
  db.prepare(
    `INSERT INTO tiktokshop_catalog_skus(
      tenant_id,shop_id,product_id,external_sku_id,seller_sku,status,internal_sku_id,last_seen_at
    ) VALUES(?,?,?,?,?,?,?,?)`,
  ).run(actor.tenantId, 'shop-a', 'product-a', 'external-a', 'LUMI-HC', 'ACTIVATE', sku, timestamp)
  db.prepare(
    `INSERT INTO tiktokshop_sku_stocks(
      tenant_id,shop_id,product_id,external_sku_id,remote_quantity,synced_at
    ) VALUES(?,?,?,?,?,?)`,
  ).run(actor.tenantId, 'shop-a', 'product-a', 'external-a', 10, timestamp)
  await receipt(15)
  await marketplace.updatePolicy(actor, 'shop-a', {
    syncMode: 'warehouse_master',
    defaultWarehouseId: warehouse,
    safetyBuffer: 3,
    allocationPercent: 80,
  })

  expect((await marketplace.reconciliation(actor)).variants[0]).toMatchObject({
    internalAvailable: 15,
    remoteQuantity: 10,
    publishableStock: 9,
    driftStatus: 'OVERSOLD_RISK',
  })
  const batch = await marketplace.stageReconciliation(actor, {
    shopId: 'shop-a',
    warehouseId: warehouse,
  })
  expect(batch.status).toBe('pending_review')
  expect(
    db
      .prepare('SELECT SUM(on_hand) AS onHand FROM balances WHERE tenant_id=? AND sku_id=?')
      .get(actor.tenantId, sku).onHand,
  ).toBe(15)
  const { createInventoryStaging } = await import('../inventory-staging/service.mjs')
  await createInventoryStaging(db, inventory).approveBatch(
    actor,
    batch.id,
    'marketplace-reconcile-1',
  )
  expect(
    db
      .prepare('SELECT SUM(on_hand) AS onHand FROM balances WHERE tenant_id=? AND sku_id=?')
      .get(actor.tenantId, sku).onHand,
  ).toBe(10)
  expect(
    db
      .prepare('SELECT SUM(quantity) AS quantity FROM ledger WHERE tenant_id=? AND sku_id=?')
      .get(actor.tenantId, sku).quantity,
  ).toBe(10)
})
