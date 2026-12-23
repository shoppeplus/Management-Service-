// @vitest-environment node
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test, fixture, errorCode } from './test-fixture.mjs'

test('purchase orders freeze supplier costs, receive partially through linked drafts, and close only on posted quantities', async (t) => {
  const f = await fixture(t)
  const supplier = (
    await f.command('supplier.create', { code: 'LUMI-DIST', name: 'Nhà phân phối Lumi' })
  ).result.id
  const secondSku = (
    await f.command('sku.create', { sku: 'LUMI-SENSOR', name: 'Cảm biến chuyển động' })
  ).result.id
  const created = await f.command('purchaseOrder.create', {
    warehouseId: f.warehouse,
    supplierId: supplier,
    reference: 'SUPPLIER-PO-445',
    note: 'Bổ sung hàng tháng',
    lines: [
      { skuId: f.sku, quantity: 5, unitCost: 120000 },
      { skuId: secondSku, quantity: 3, unitCost: 65000 },
    ],
  })

  const orderId = created.result.id
  const order = created.purchaseOrders.find((item) => item.id === orderId)
  assert.equal(order.status, 'draft')
  assert.deepEqual(
    order.lines.map((line) => [line.quantity, line.receivedQuantity, line.outstandingQuantity]),
    [
      [5, 0, 5],
      [3, 0, 3],
    ],
  )
  const approved = await f.command('purchaseOrder.approve', { id: orderId })
  assert.equal(approved.purchaseOrders.find((item) => item.id === orderId).status, 'approved')
  assert.equal(approved.metrics.onHand, 0)
  assert.equal(
    approved.metrics.pendingIncoming.reduce((sum, row) => sum + row.quantity, 0),
    8,
  )
  const firstLine = approved.purchaseOrders.find((item) => item.id === orderId).lines[0]
  const receivingInput = {
    id: orderId,
    lines: [{ purchaseOrderLineId: firstLine.id, quantity: 2 }],
  }
  const receiveKey = randomUUID()
  const staged = await f.command('purchaseOrder.receive', receivingInput, receiveKey)
  const replay = await f.command('purchaseOrder.receive', receivingInput, receiveKey)
  assert.equal(replay.result.id, staged.result.id)
  assert.equal(
    replay.documents.filter((document) => document.purchaseOrderId === orderId).length,
    1,
  )
  assert.equal(staged.metrics.onHand, 0)
  const receipt = staged.documents.find((document) => document.id === staged.result.id)
  assert.equal(receipt.status, 'draft')
  assert.equal(receipt.purchaseOrderId, orderId)
  assert.equal(receipt.lines[0].purchaseOrderLineId, firstLine.id)
  assert.equal(receipt.lines[0].unitCost, 120000)
  assert.equal(
    staged.purchaseOrders.find((item) => item.id === orderId).lines[0].pendingReceiptQuantity,
    2,
  )
  await f.command('document.approve', { id: receipt.id })
  const firstPosted = await f.command('document.post', { id: receipt.id })
  assert.equal(firstPosted.purchaseOrders.find((item) => item.id === orderId).status, 'partial')
  assert.equal(
    firstPosted.purchaseOrders.find((item) => item.id === orderId).lines[0].receivedQuantity,
    2,
  )
  assert.equal(
    firstPosted.balances.find((balance) => balance.skuId === f.sku).inventoryValue,
    240000,
  )
  const partialLine = firstPosted.purchaseOrders.find((item) => item.id === orderId).lines[0]
  const lastReceipt = await f.command('purchaseOrder.receive', {
    id: orderId,
    lines: [
      { purchaseOrderLineId: partialLine.id, quantity: 3 },
      {
        purchaseOrderLineId: firstPosted.purchaseOrders.find((item) => item.id === orderId).lines[1]
          .id,
        quantity: 3,
      },
    ],
  })
  await f.command('document.approve', { id: lastReceipt.result.id })
  const completed = await f.command('document.post', { id: lastReceipt.result.id })
  const finalOrder = completed.purchaseOrders.find((item) => item.id === orderId)
  assert.equal(finalOrder.status, 'received')
  assert.equal(finalOrder.lines[0].receivedQuantity, 5)
  assert.equal(finalOrder.lines[1].receivedQuantity, 3)
  assert.equal(finalOrder.lines[0].outstandingQuantity, 0)
  assert.deepEqual(finalOrder.receiptDocumentIds.sort(), [receipt.id, lastReceipt.result.id].sort())
  assert.equal(completed.balances.find((balance) => balance.skuId === f.sku).onHand, 5)
  assert.equal(completed.balances.find((balance) => balance.skuId === f.sku).inventoryValue, 600000)
  await assert.rejects(
    () =>
      f.command('purchaseOrder.receive', {
        id: orderId,
        lines: [{ purchaseOrderLineId: partialLine.id, quantity: 1 }],
      }),
    errorCode('INVALID_TRANSITION'),
  )
})

test('purchase receipts persist supplier warranty expiration on the received lot', async (t) => {
  const f = await fixture(t)
  const supplier = (
    await f.command('supplier.create', {
      code: 'WARRANTY-VENDOR',
      name: 'Nhà cung cấp bảo hành',
    })
  ).result.id
  const orderId = (
    await f.command('purchaseOrder.create', {
      warehouseId: f.warehouse,
      supplierId: supplier,
      lines: [{ skuId: f.sku, quantity: 2, unitCost: 100 }],
    })
  ).result.id
  const approved = await f.command('purchaseOrder.approve', { id: orderId })
  const line = approved.purchaseOrders.find((order) => order.id === orderId).lines[0]
  const receipt = await f.command('purchaseOrder.receive', {
    id: orderId,
    lines: [
      {
        purchaseOrderLineId: line.id,
        quantity: 2,
        supplierWarrantyEndsAt: '2028-04-15',
      },
    ],
  })
  await f.command('document.approve', { id: receipt.result.id })
  await f.command('document.post', { id: receipt.result.id })
  assert.equal(
    f.db
      .prepare('SELECT supplier_warranty_ends_at FROM stock_lots WHERE tenant_id=? AND sku_id=?')
      .get(f.actor.tenantId, f.sku).supplier_warranty_ends_at,
    '2028-04-15T00:00:00.000Z',
  )
})

test('purchase receipt drafts reserve cumulative outstanding quantity and multiline posting failure rolls back', async (t) => {
  const f = await fixture(t)
  const supplier = (
    await f.command('supplier.create', { code: 'VENDOR-2', name: 'Nhà cung cấp số hai' })
  ).result.id
  const secondSku = (
    await f.command('sku.create', { sku: 'LUMI-SECOND', name: 'Sản phẩm thứ hai' })
  ).result.id
  const orderId = (
    await f.command('purchaseOrder.create', {
      warehouseId: f.warehouse,
      supplierId: supplier,
      lines: [
        { skuId: f.sku, quantity: 5, unitCost: 100 },
        { skuId: secondSku, quantity: 5, unitCost: 200 },
      ],
    })
  ).result.id
  const approved = await f.command('purchaseOrder.approve', { id: orderId })
  const lines = approved.purchaseOrders.find((item) => item.id === orderId).lines
  const first = await f.command('purchaseOrder.receive', {
    id: orderId,
    lines: [{ purchaseOrderLineId: lines[0].id, quantity: 4 }],
  })
  await assert.rejects(
    () =>
      f.command('purchaseOrder.receive', {
        id: orderId,
        lines: [{ purchaseOrderLineId: lines[0].id, quantity: 2 }],
      }),
    errorCode('PURCHASE_OVER_RECEIPT'),
  )
  await f.command('document.approve', { id: first.result.id })
  await assert.rejects(
    () => f.command('purchaseOrder.cancel', { id: orderId }),
    errorCode('PURCHASE_RECEIPT_PENDING'),
  )
  await f.command('document.cancel', { id: first.result.id })
  const staged = await f.command('purchaseOrder.receive', {
    id: orderId,
    lines: [
      { purchaseOrderLineId: lines[0].id, quantity: 2 },
      { purchaseOrderLineId: lines[1].id, quantity: 2 },
    ],
  })
  await f.command('document.approve', { id: staged.result.id })
  f.db
    .prepare('UPDATE purchase_order_lines SET quantity=1 WHERE tenant_id=? AND id=?')
    .run(f.actor.tenantId, lines[1].id)
  const before = await f.inventory.snapshot(f.actor)
  await assert.rejects(
    () => f.command('document.post', { id: staged.result.id }),
    errorCode('PURCHASE_OVER_RECEIPT'),
  )
  const after = await f.inventory.snapshot(f.actor)
  assert.deepEqual(after.balances, before.balances)
  assert.deepEqual(after.ledger, before.ledger)
  assert.equal(
    after.purchaseOrders.find((item) => item.id === orderId).lines[0].receivedQuantity,
    0,
  )
  assert.equal(
    after.documents.find((document) => document.id === staged.result.id).status,
    'approved',
  )
  assert.equal(after.metrics.onHand, 0)
})

test('purchase order tenant, supplier, and role boundaries are revalidated server side', async (t) => {
  const f = await fixture(t)
  const supplier = (
    await f.command('supplier.create', {
      code: 'LOCAL-VENDOR',
      name: 'Nhà cung cấp địa phương',
    })
  ).result.id
  const orderId = (
    await f.command('purchaseOrder.create', {
      warehouseId: f.warehouse,
      supplierId: supplier,
      lines: [{ skuId: f.sku, quantity: 2, unitCost: 50 }],
    })
  ).result.id
  const foreignOwner = { tenantId: 'tenant-b', userId: 'tenant-b-owner', role: 'owner' }
  await assert.rejects(
    () => f.command('purchaseOrder.approve', { id: orderId }, randomUUID(), foreignOwner),
    errorCode('NOT_FOUND'),
  )
  await f.command('supplier.update', { id: supplier, active: false })
  await assert.rejects(
    () => f.command('purchaseOrder.approve', { id: orderId }),
    errorCode('SUPPLIER_INACTIVE'),
  )
  await assert.rejects(
    () =>
      f.command('purchaseOrder.create', {
        warehouseId: f.warehouse,
        supplierId: 'foreign-supplier',
        lines: [{ skuId: f.sku, quantity: 1, unitCost: 10 }],
      }),
    errorCode('NOT_FOUND'),
  )
  const receiver = { tenantId: 'tenant-a', userId: 'tenant-a-receiver', role: 'receiver' }
  await assert.rejects(
    () =>
      f.command(
        'purchaseOrder.create',
        {
          warehouseId: f.warehouse,
          supplierId: supplier,
          lines: [{ skuId: f.sku, quantity: 1, unitCost: 10 }],
        },
        randomUUID(),
        receiver,
      ),
    errorCode('FORBIDDEN'),
  )
})

test('restock requests flow from staff through manager proposal and accountant approval to manager receipt', async (t) => {
  const f = await fixture(t)
  const staff = { tenantId: 'tenant-a', userId: 'tenant-a-staff', role: 'staff' }
  const manager = { tenantId: 'tenant-a', userId: 'tenant-a-manager', role: 'manager' }
  const accountant = {
    tenantId: 'tenant-a',
    userId: 'tenant-a-accountant',
    role: 'accountant',
  }
  const supplier = (
    await f.command('supplier.create', {
      code: 'RESTOCK-VENDOR',
      name: 'Nhà cung cấp bổ sung',
    })
  ).result.id
  const request = await f.command(
    'purchaseRequest.create',
    {
      warehouseId: f.warehouse,
      sourceReference: 'conversation:conv-1',
      lines: [{ skuId: f.sku, requestedQuantity: 4 }],
    },
    randomUUID(),
    staff,
  )
  const requestId = request.result.id
  assert.equal(request.purchaseRequests.find((item) => item.id === requestId).status, 'open')
  assert.equal(
    (await f.inventory.snapshot(staff)).purchaseRequests.some((item) => item.id === requestId),
    true,
  )
  assert.equal((await f.inventory.snapshot(staff)).purchaseOrders.length, 0)
  assert.equal(
    (await f.inventory.snapshot(manager)).purchaseRequests.some((item) => item.id === requestId),
    true,
  )
  assert.equal((await f.inventory.snapshot(accountant)).purchaseRequests.length, 0)
  await assert.rejects(
    () =>
      f.command(
        'purchaseOrder.create',
        {
          warehouseId: f.warehouse,
          supplierId: supplier,
          lines: [{ skuId: f.sku, quantity: 4, unitCost: 100 }],
        },
        randomUUID(),
        staff,
      ),
    errorCode('FORBIDDEN'),
  )
  await assert.rejects(
    () =>
      f.command(
        'purchaseOrder.create',
        {
          warehouseId: f.warehouse,
          supplierId: supplier,
          restockRequestId: requestId,
          lines: [{ skuId: f.sku, quantity: 3, unitCost: 100 }],
        },
        randomUUID(),
        manager,
      ),
    errorCode('REQUEST_LINES_INCOMPLETE'),
  )
  const proposal = await f.command(
    'purchaseOrder.create',
    {
      warehouseId: f.warehouse,
      supplierId: supplier,
      restockRequestId: requestId,
      lines: [{ skuId: f.sku, quantity: 4, unitCost: 100 }],
    },
    randomUUID(),
    manager,
  )
  const orderId = proposal.result.id
  assert.equal(proposal.purchaseRequests.find((item) => item.id === requestId).status, 'proposed')
  assert.equal(
    (await f.inventory.snapshot(staff)).purchaseRequests.find((item) => item.id === requestId)
      .status,
    'proposed',
  )
  await assert.rejects(
    () => f.command('purchaseOrder.approve', { id: orderId }, randomUUID(), manager),
    errorCode('FORBIDDEN'),
  )
  const approved = await f.command(
    'purchaseOrder.approve',
    { id: orderId },
    randomUUID(),
    accountant,
  )
  assert.equal(approved.purchaseOrders.find((item) => item.id === orderId).status, 'approved')
  assert.equal(approved.purchaseRequests.length, 0)
  assert.equal(
    (await f.inventory.snapshot(manager)).purchaseRequests.find((item) => item.id === requestId)
      .status,
    'approved',
  )
  const approvedLine = approved.purchaseOrders.find((item) => item.id === orderId).lines[0]
  const receipt = await f.command(
    'purchaseOrder.receive',
    {
      id: orderId,
      lines: [{ purchaseOrderLineId: approvedLine.id, quantity: 4 }],
    },
    randomUUID(),
    manager,
  )
  assert.equal(receipt.documents.find((item) => item.id === receipt.result.id).status, 'draft')
  assert.equal(receipt.metrics.onHand, 0)
  const receiptApprover = { tenantId: 'tenant-a', userId: 'tenant-a-approver', role: 'approver' }
  await assert.rejects(
    () => f.command('document.approve', { id: receipt.result.id }, randomUUID(), receiptApprover),
    errorCode('FORBIDDEN'),
  )
  await f.command('document.approve', { id: receipt.result.id }, randomUUID(), manager)
  const posted = await f.command('document.post', { id: receipt.result.id }, randomUUID(), manager)
  assert.equal(posted.metrics.onHand, 0)
  assert.equal((await f.inventory.snapshot(f.actor)).metrics.onHand, 4)
  assert.equal(posted.purchaseRequests.find((item) => item.id === requestId).status, 'received')
})
