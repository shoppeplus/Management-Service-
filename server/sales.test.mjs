// @vitest-environment node
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createInventory } from './modules/inventory/service.mjs'
import { openDatabase } from './database.mjs'
import { createAsyncDatabase } from './lib/async-database.mjs'
import { createSales, salesPermissions } from './modules/sales/service.mjs'

async function fixture({ stock = 5, secondStock = 0, serialTracked = false } = {}) {
  const db = openDatabase()
  for (const tenantId of ['tenant-a', 'tenant-b']) {
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES (?,?,?)').run(
      tenantId,
      tenantId,
      new Date().toISOString(),
    )
    for (const role of ['owner', 'staff', 'issuer', 'viewer'])
      db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES (?,?,?,?)').run(
        `${tenantId}-${role}`,
        tenantId,
        role,
        role,
      )
  }

  const inventory = createInventory(db)
  const asyncDb = createAsyncDatabase(db)
  const actor = { tenantId: 'tenant-a', userId: 'tenant-a-owner', role: 'owner' }
  const command = async (who, action, input) =>
    (await inventory.command(who, action, input, randomUUID())).result
  const warehouseId = (
    await command(actor, 'warehouse.create', {
      code: 'MAIN',
      name: 'Kho chính',
    })
  ).id
  const createSku = async (sku, name, tracksSerials = false, price = 100) =>
    (
      await command(actor, 'sku.create', {
        sku,
        name,
        price,
        reorderPoint: 0,
        serialTracked: tracksSerials,
      })
    ).id
  const skuId = await createSku('LUMI-SW-01', 'Công tắc thông minh', serialTracked)
  const secondSkuId = await createSku('LUMI-SW-02', 'Cảm biến cửa')
  const receive = async (sku, quantity, serialNumbers = []) => {
    if (!quantity) return
    const documentId = (
      await command(actor, 'document.create', {
        type: 'receipt',
        warehouseId,
        lines: [{ skuId: sku, quantity, unitCost: 100, serialNumbers }],
      })
    ).id
    await command(actor, 'document.approve', { id: documentId })
    await command(actor, 'document.post', { id: documentId })
  }
  await receive(skuId, stock, serialTracked ? ['DEVICE-0001'] : [])
  await receive(secondSkuId, secondStock)

  const sales = createSales(db, {
    executeInventory: (who, action, input) => inventory.executeInTransaction(who, action, input),
  })
  const execute = (who, action, input) =>
    asyncDb.transaction(() => sales.execute(who, action, input))

  return { db, actor, inventory, sales, execute, warehouseId, skuId, secondSkuId }
}

const withFixture = async (options, work) => {
  const f = await fixture(options)
  try {
    await work(f)
  } finally {
    f.db.close()
  }
}

test('sales reserves stock, fulfills through an allocated issue, and tracks partial and complete returns', async () => {
  await withFixture({}, async ({ db, actor, sales, execute, warehouseId, skuId }) => {
    const created = await execute(actor, 'salesOrder.create', {
      warehouseId,
      customerReference: 'customer-104',
      reference: 'web-104',
      lines: [{ skuId, quantity: 2 }],
    })
    await execute(actor, 'salesOrder.confirm', { id: created.id })

    const confirmed = (await sales.snapshot(actor)).salesOrders[0]
    assert.equal(confirmed.status, 'confirmed')
    assert.equal(confirmed.lines[0].quantity, 2)
    assert.ok(confirmed.lines[0].reservationId)
    assert.equal(
      db
        .prepare('SELECT reserved FROM balances WHERE tenant_id=? AND sku_id=?')
        .get(actor.tenantId, skuId).reserved,
      2,
    )

    const fulfilled = await execute(actor, 'salesOrder.fulfill', { id: created.id })
    const posted = (await sales.snapshot(actor)).salesOrders[0]
    assert.equal(posted.status, 'fulfilled')
    assert.equal(posted.fulfillmentDocumentId, fulfilled.documentId)
    assert.equal(posted.lines[0].returnableQuantity, 2)
    assert.equal(
      db
        .prepare('SELECT status,quantity_remaining FROM reservations WHERE tenant_id=? AND id=?')
        .get(actor.tenantId, posted.lines[0].reservationId).status,
      'consumed',
    )
    assert.equal(
      db
        .prepare(
          `SELECT COUNT(*) AS count FROM reservation_allocations a
            JOIN stock_document_lines l ON l.tenant_id=a.tenant_id AND l.id=a.document_line_id
            WHERE a.tenant_id=? AND l.document_id=? AND a.consumed_at IS NOT NULL`,
        )
        .get(actor.tenantId, fulfilled.documentId).count,
      1,
    )
    assert.equal(
      db
        .prepare('SELECT on_hand,reserved FROM balances WHERE tenant_id=? AND sku_id=?')
        .get(actor.tenantId, skuId).on_hand,
      3,
    )

    await execute(actor, 'salesOrder.return', {
      id: created.id,
      reason: 'Khách đổi ý',
      lines: [{ lineId: posted.lines[0].id, quantity: 1 }],
    })
    assert.equal((await sales.snapshot(actor)).salesOrders[0].lines[0].returnableQuantity, 1)
    assert.equal(
      db
        .prepare('SELECT on_hand FROM balances WHERE tenant_id=? AND sku_id=?')
        .get(actor.tenantId, skuId).on_hand,
      4,
    )

    await execute(actor, 'salesOrder.return', {
      id: created.id,
      reason: 'Trả phần còn lại',
      lines: [{ lineId: posted.lines[0].id, quantity: 1 }],
    })
    const returned = (await sales.snapshot(actor)).salesOrders[0]
    assert.equal(returned.status, 'returned')
    assert.equal(returned.lines[0].returnableQuantity, 0)
    assert.equal(
      db
        .prepare('SELECT on_hand FROM balances WHERE tenant_id=? AND sku_id=?')
        .get(actor.tenantId, skuId).on_hand,
      5,
    )
  })
})

test('a failed multi-line confirmation rolls back earlier reservations and inventory audit rows', async () => {
  await withFixture({}, async ({ db, actor, execute, warehouseId, skuId, secondSkuId }) => {
    const order = await execute(actor, 'salesOrder.create', {
      warehouseId,
      customerReference: 'customer-205',
      lines: [
        { skuId, quantity: 1 },
        { skuId: secondSkuId, quantity: 1 },
      ],
    })
    const auditCount = db
      .prepare("SELECT COUNT(*) AS count FROM audit_events WHERE action='reservation.create'")
      .get().count

    await assert.rejects(
      () => execute(actor, 'salesOrder.confirm', { id: order.id }),
      (error) => error.code === 'INSUFFICIENT_STOCK',
    )
    assert.equal(
      db
        .prepare('SELECT COUNT(*) AS count FROM sales_order_line_reservations WHERE tenant_id=?')
        .get(actor.tenantId).count,
      0,
    )
    assert.equal(
      db.prepare('SELECT COUNT(*) AS count FROM reservations WHERE tenant_id=?').get(actor.tenantId)
        .count,
      0,
    )
    assert.equal(
      db
        .prepare("SELECT COUNT(*) AS count FROM audit_events WHERE action='reservation.create'")
        .get().count,
      auditCount,
    )
    assert.equal(
      db
        .prepare('SELECT status FROM sales_orders WHERE tenant_id=? AND id=?')
        .get(actor.tenantId, order.id).status,
      'draft',
    )
  })
})

test('cancelling a confirmed order releases its reservation and serial-tracked fulfillment requires device IDs', async () => {
  await withFixture(
    { stock: 1, serialTracked: true },
    async ({ actor, execute, sales, warehouseId, skuId, db }) => {
      const order = await execute(actor, 'salesOrder.create', {
        warehouseId,
        customerReference: 'customer-407',
        lines: [{ skuId, quantity: 1 }],
      })
      await execute(actor, 'salesOrder.confirm', { id: order.id })
      const line = (await sales.snapshot(actor)).salesOrders[0].lines[0]

      await assert.rejects(
        () => execute(actor, 'salesOrder.fulfill', { id: order.id }),
        (error) => error.code === 'SERIAL_REQUIRED',
      )
      assert.equal((await sales.snapshot(actor)).salesOrders[0].status, 'confirmed')
      assert.equal(
        db
          .prepare('SELECT status FROM reservations WHERE tenant_id=? AND id=?')
          .get(actor.tenantId, line.reservationId).status,
        'active',
      )

      await execute(actor, 'salesOrder.cancel', { id: order.id, reason: 'Khách hủy đơn' })
      assert.equal((await sales.snapshot(actor)).salesOrders[0].status, 'cancelled')
      const reservation = db
        .prepare('SELECT status,quantity_remaining FROM reservations WHERE tenant_id=? AND id=?')
        .get(actor.tenantId, line.reservationId)
      assert.equal(reservation.status, 'released')
      assert.equal(reservation.quantity_remaining, 0)
      assert.equal(
        db
          .prepare('SELECT reserved FROM balances WHERE tenant_id=? AND sku_id=?')
          .get(actor.tenantId, skuId).reserved,
        0,
      )
    },
  )
})

test('sales records and snapshots stay tenant-scoped and composite actions respect inventory roles', async () => {
  await withFixture({}, async ({ actor, sales, execute, warehouseId, skuId }) => {
    const order = await execute(actor, 'salesOrder.create', {
      warehouseId,
      customerReference: 'customer-306',
      lines: [{ skuId, quantity: 1 }],
    })
    const otherTenant = {
      tenantId: 'tenant-b',
      userId: 'tenant-b-owner',
      role: 'owner',
    }

    assert.deepEqual((await sales.snapshot(otherTenant)).salesOrders, [])
    await assert.rejects(
      () => execute(otherTenant, 'salesOrder.confirm', { id: order.id }),
      (error) => error.code === 'NOT_FOUND',
    )
    assert.deepEqual(salesPermissions('issuer'), [
      'salesOrder.create',
      'salesOrder.confirm',
      'salesOrder.cancel',
    ])
    assert.equal(salesPermissions('staff').includes('salesOrder.fulfill'), false)
    await assert.rejects(
      () =>
        execute(
          { tenantId: actor.tenantId, userId: 'tenant-a-staff', role: 'staff' },
          'salesOrder.fulfill',
          { id: order.id },
        ),
      (error) => error.code === 'FORBIDDEN',
    )
  })
})

test('sales snapshots remain readable when the inventory module is disabled while mutations stop', async () => {
  await withFixture({}, async ({ db, actor, sales, execute, warehouseId, skuId }) => {
    const config = JSON.parse(
      db.prepare('SELECT config_json FROM tenants WHERE id=?').get(actor.tenantId).config_json,
    )
    config.inventoryEnabled = false
    db.prepare('UPDATE tenants SET config_json=? WHERE id=?').run(
      JSON.stringify(config),
      actor.tenantId,
    )

    assert.deepEqual((await sales.snapshot(actor)).salesOrders, [])
    await assert.rejects(
      () =>
        execute(actor, 'salesOrder.create', {
          warehouseId,
          customerReference: 'customer-disabled',
          lines: [{ skuId, quantity: 1 }],
        }),
      (error) => error.code === 'MODULE_DISABLED',
    )
  })
})

test('public inventory commands apply idempotency and return sales state alongside stock changes', async () => {
  await withFixture({}, async ({ inventory, actor, warehouseId, skuId }) => {
    const key = randomUUID()
    const input = {
      warehouseId,
      customerReference: 'customer-retry',
      lines: [{ skuId, quantity: 2 }],
    }
    const created = await inventory.command(actor, 'salesOrder.create', input, key)
    const replayed = await inventory.command(actor, 'salesOrder.create', input, key)
    assert.equal(created.salesOrders.length, 1)
    assert.deepEqual(replayed.result, created.result)
    assert.equal(replayed.salesOrders.length, 1)

    const confirmationKey = randomUUID()
    const confirmed = await inventory.command(
      actor,
      'salesOrder.confirm',
      { id: created.result.id },
      confirmationKey,
    )
    const confirmedRetry = await inventory.command(
      actor,
      'salesOrder.confirm',
      { id: created.result.id },
      confirmationKey,
    )
    assert.equal(confirmed.reservations.length, 1)
    assert.equal(confirmedRetry.reservations.length, 1)
    const fulfillmentKey = randomUUID()
    const fulfilled = await inventory.command(
      actor,
      'salesOrder.fulfill',
      { id: created.result.id },
      fulfillmentKey,
    )
    const fulfilledRetry = await inventory.command(
      actor,
      'salesOrder.fulfill',
      { id: created.result.id },
      fulfillmentKey,
    )
    assert.equal(fulfilled.salesOrders[0].status, 'fulfilled')
    assert.equal(fulfilledRetry.salesOrders[0].status, 'fulfilled')
    assert.equal(fulfilledRetry.documents.filter((document) => document.type === 'issue').length, 1)
    assert.equal(fulfilledRetry.balances[0].onHand, 3)
  })
})

test('serial issue records the sold line and its customer warranty month snapshot', async () => {
  await withFixture(
    { stock: 1, serialTracked: true },
    async ({ db, actor, inventory, sales, execute, warehouseId, skuId }) => {
      const created = await execute(actor, 'salesOrder.create', {
        warehouseId,
        customerReference: 'serial-warranty-customer',
        lines: [{ skuId, quantity: 1, customerWarrantyMonths: 24 }],
      })
      const line = (await sales.snapshot(actor)).salesOrders.find(
        (order) => order.id === created.id,
      ).lines[0]
      await execute(actor, 'salesOrder.confirm', { id: created.id })
      const fulfilled = await execute(actor, 'salesOrder.fulfill', {
        id: created.id,
        lines: [{ lineId: line.id, serialNumbers: ['DEVICE-0001'] }],
      })
      const issue = db
        .prepare(
          'SELECT warranty_months,warranty_ends_at,sales_order_line_id FROM serial_issues WHERE tenant_id=? AND document_id=?',
        )
        .get(actor.tenantId, fulfilled.documentId)

      assert.equal(issue.sales_order_line_id, line.id)
      assert.equal(issue.warranty_months, 24)
      assert.equal(issue.warranty_ends_at, null)
      const serial = (await inventory.snapshot(actor)).serials.find(
        (row) => row.serialNumber === 'DEVICE-0001',
      )
      const warranty = await inventory.command(
        actor,
        'warranty.create',
        {
          serialId: serial.id,
          customerName: 'Serial warranty customer',
          issue: 'Device fails to start',
        },
        randomUUID(),
      )
      assert.equal(warranty.warranties[0].salesOrderLineId, line.id)
      assert.equal(warranty.warranties[0].reconciliationStatus, 'pending_reconciliation')
    },
  )
})

test('sales returns reconcile manual posted receipts and preserve rounded original carrying value', async () => {
  await withFixture({ stock: 0 }, async ({ inventory, actor, warehouseId, skuId }) => {
    const command = (action, input) => inventory.command(actor, action, input, randomUUID())
    for (const [quantity, unitCost] of [
      [1, 1],
      [2, 0],
    ]) {
      const receipt = (
        await command('document.create', {
          type: 'receipt',
          warehouseId,
          lines: [{ skuId, quantity, unitCost }],
        })
      ).result.id
      await command('document.approve', { id: receipt })
      await command('document.post', { id: receipt })
    }
    const created = await command('salesOrder.create', {
      warehouseId,
      customerReference: 'return-reconciliation',
      lines: [{ skuId, quantity: 3 }],
    })
    const id = created.result.id
    await command('salesOrder.confirm', { id })
    const issued = await command('salesOrder.fulfill', { id })
    const sourceDocumentId = issued.result.documentId
    const lineId = issued.salesOrders[0].lines[0].id
    const receipt = (
      await command('document.create', {
        type: 'receipt',
        warehouseId,
        returnToStock: true,
        sourceDocumentId,
        reference: 'MANUAL-RETURN',
        reason: 'Khách trả tại kho',
        lines: [{ skuId, quantity: 1, unitCost: 0 }],
      })
    ).result.id
    await command('document.approve', { id: receipt })
    const manuallyReturned = await command('document.post', { id: receipt })
    assert.equal(manuallyReturned.salesOrders[0].lines[0].returnedQuantity, 1)
    assert.equal(manuallyReturned.salesOrders[0].lines[0].returnableQuantity, 2)
    const completed = await command('salesOrder.return', {
      id,
      reason: 'Trả hai thiết bị còn lại',
      lines: [{ lineId, quantity: 2 }],
    })
    assert.equal(completed.salesOrders[0].status, 'returned')
    assert.equal(completed.salesOrders[0].lines[0].returnedQuantity, 3)
    assert.equal(completed.balances[0].onHand, 3)
    assert.equal(completed.balances[0].inventoryValue, 1)
  })
})

test('sales rejects unsafe order amounts before any order line is persisted', async () => {
  await withFixture({}, async ({ inventory, actor, warehouseId, skuId }) => {
    await inventory.command(
      actor,
      'sku.update',
      { id: skuId, price: Number.MAX_SAFE_INTEGER },
      randomUUID(),
    )
    await assert.rejects(
      () =>
        inventory.command(
          actor,
          'salesOrder.create',
          {
            warehouseId,
            customerReference: 'oversized-order',
            lines: [{ skuId, quantity: 2 }],
          },
          randomUUID(),
        ),
      (error) => error.code === 'AMOUNT_OVERFLOW',
    )
    assert.equal((await inventory.snapshot(actor)).salesOrders.length, 0)
  })
})

test('sales orders use the tenant inventory price and reject missing or tampered client prices', async () => {
  await withFixture({}, async ({ actor, execute, inventory, sales, warehouseId, skuId }) => {
    const unknownPriceSku = (
      await inventory.command(
        actor,
        'sku.create',
        { sku: 'NO-PRICE', name: 'No price' },
        randomUUID(),
      )
    ).result.id
    await execute(actor, 'salesOrder.create', {
      warehouseId,
      customerReference: 'customer-price',
      lines: [{ skuId, quantity: 2 }],
    })
    assert.equal((await sales.snapshot(actor)).salesOrders[0].lines[0].unitPrice, 100)
    await assert.rejects(
      () =>
        execute(actor, 'salesOrder.create', {
          warehouseId,
          customerReference: 'customer-tampered',
          lines: [{ skuId, quantity: 1, unitPrice: 1 }],
        }),
      (error) => error.code === 'PRICE_MISMATCH',
    )
    await assert.rejects(
      () =>
        execute(actor, 'salesOrder.create', {
          warehouseId,
          customerReference: 'customer-unknown-price',
          lines: [{ skuId: unknownPriceSku, quantity: 1 }],
        }),
      (error) => error.code === 'PRICE_NOT_SET',
    )
    assert.equal((await sales.snapshot(actor)).salesOrders.length, 1)
  })
})

test('allows multiple orders for the same conversation and SKU while keeping external references unique', async () => {
  await withFixture({}, async ({ actor, inventory, warehouseId, skuId }) => {
    const first = await inventory.command(
      actor,
      'salesOrder.create',
      {
        warehouseId,
        customerReference: 'Khách A (cust-1)',
        reference: 'conversation:conv-1',
        lines: [{ skuId, quantity: 1 }],
      },
      randomUUID(),
    )
    const second = await inventory.command(
      actor,
      'salesOrder.create',
      {
        warehouseId,
        customerReference: 'Khách A (cust-1)',
        reference: 'conversation:conv-1',
        lines: [{ skuId, quantity: 2 }],
      },
      randomUUID(),
    )
    assert.notEqual(first.result.id, second.result.id)
    assert.equal(
      second.salesOrders.filter((order) => order.reference === 'conversation:conv-1').length,
      2,
    )

    await inventory.command(
      actor,
      'salesOrder.create',
      {
        warehouseId,
        customerReference: 'Khách A (cust-1)',
        reference: 'EXT-ORDER-1',
        lines: [{ skuId, quantity: 1 }],
      },
      randomUUID(),
    )
    await assert.rejects(
      () =>
        inventory.command(
          actor,
          'salesOrder.create',
          {
            warehouseId,
            customerReference: 'Khách A (cust-1)',
            reference: 'EXT-ORDER-1',
            lines: [{ skuId, quantity: 1 }],
          },
          randomUUID(),
        ),
      (error) => error.code === 'DUPLICATE_RECORD',
    )
  })
})

test('reserves available stock (10 of 20), alerts warehouse staff to restock shortage, and fulfills after replenishment', async () => {
  await withFixture({ stock: 10 }, async ({ db, actor, inventory, warehouseId, skuId }) => {
    const receiverId = randomUUID()
    db.prepare(
      "INSERT INTO users(id,tenant_id,name,role,active,status) VALUES(?,?,?,'receiver',1,'active')",
    ).run(receiverId, actor.tenantId, 'Quản kho nhập hàng')

    const created = await inventory.command(
      actor,
      'salesOrder.create',
      {
        warehouseId,
        customerReference: 'Khách đặt 20 cái',
        lines: [{ skuId, quantity: 20 }],
      },
      randomUUID(),
    )
    const createAlert = db
      .prepare(
        "SELECT title,body,category,priority,target_url FROM user_notifications WHERE tenant_id=? AND user_id=? AND entity_type='order.shortage.created' AND entity_id=?",
      )
      .get(actor.tenantId, receiverId, created.result.id)
    assert.ok(createAlert)
    assert.equal(createAlert.category, 'inventory_alert')
    assert.equal(createAlert.priority, 'important')
    assert.match(createAlert.body, /đặt 20, còn 10, thiếu 10/)
    assert.equal(createAlert.target_url, '/inventory/purchasing')

    const confirmed = await inventory.command(
      actor,
      'salesOrder.confirm',
      { id: created.result.id, allowPartialShortage: true },
      randomUUID(),
    )
    const order = confirmed.salesOrders.find((row) => row.id === created.result.id)
    assert.equal(order.status, 'confirmed')
    assert.equal(order.lines[0].shortageQuantity, 10)
    assert.equal(confirmed.balances.find((balance) => balance.skuId === skuId)?.reserved, 10)
    const restock = db
      .prepare(
        `SELECT r.number,l.requested_quantity FROM stock_restock_requests r
         JOIN stock_restock_request_lines l ON l.tenant_id=r.tenant_id AND l.request_id=r.id
         WHERE r.tenant_id=? AND r.source_reference=?`,
      )
      .get(actor.tenantId, order.number)
    assert.equal(restock.requested_quantity, 10)

    const confirmAlert = db
      .prepare(
        "SELECT body FROM user_notifications WHERE tenant_id=? AND user_id=? AND entity_type='order.shortage.confirmed' AND entity_id=?",
      )
      .get(actor.tenantId, receiverId, created.result.id)
    assert.ok(confirmAlert)
    assert.match(confirmAlert.body, new RegExp(restock.number))

    const receipt = await inventory.command(
      actor,
      'document.create',
      {
        type: 'receipt',
        warehouseId,
        lines: [{ skuId, quantity: 10, unitCost: 50 }],
      },
      randomUUID(),
    )
    await inventory.command(actor, 'document.approve', { id: receipt.result.id }, randomUUID())
    await inventory.command(actor, 'document.post', { id: receipt.result.id }, randomUUID())

    const fulfilled = await inventory.command(
      actor,
      'salesOrder.fulfill',
      { id: created.result.id },
      randomUUID(),
    )
    assert.equal(
      fulfilled.salesOrders.find((row) => row.id === created.result.id)?.status,
      'fulfilled',
    )
    const balanceAfter = fulfilled.balances.find((balance) => balance.skuId === skuId)
    assert.equal(balanceAfter.onHand, 0)
    assert.equal(balanceAfter.reserved, 0)
  })
})
