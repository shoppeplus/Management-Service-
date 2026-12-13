// @vitest-environment node
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test, fixture, errorCode } from './test-fixture.mjs'

test('purchase orders freeze supplier costs, receive partially through linked drafts, and close only on posted quantities', (t) => {
  const f = fixture(t)
  const supplier = f.command('supplier.create', { code: 'LUMI-DIST', name: 'Nhà phân phối Lumi' })
    .result.id
  const secondSku = f.command('sku.create', { sku: 'LUMI-SENSOR', name: 'Cảm biến chuyển động' })
    .result.id
  const created = f.command('purchaseOrder.create', {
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
  const approved = f.command('purchaseOrder.approve', { id: orderId })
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
  const staged = f.command('purchaseOrder.receive', receivingInput, receiveKey)
  const replay = f.command('purchaseOrder.receive', receivingInput, receiveKey)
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
  f.command('document.approve', { id: receipt.id })
  const firstPosted = f.command('document.post', { id: receipt.id })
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
  const lastReceipt = f.command('purchaseOrder.receive', {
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
  f.command('document.approve', { id: lastReceipt.result.id })
  const completed = f.command('document.post', { id: lastReceipt.result.id })
  const finalOrder = completed.purchaseOrders.find((item) => item.id === orderId)
  assert.equal(finalOrder.status, 'received')
  assert.equal(finalOrder.lines[0].receivedQuantity, 5)
  assert.equal(finalOrder.lines[1].receivedQuantity, 3)
  assert.equal(finalOrder.lines[0].outstandingQuantity, 0)
  assert.deepEqual(finalOrder.receiptDocumentIds.sort(), [receipt.id, lastReceipt.result.id].sort())
  assert.equal(completed.balances.find((balance) => balance.skuId === f.sku).onHand, 5)
  assert.equal(completed.balances.find((balance) => balance.skuId === f.sku).inventoryValue, 600000)
  assert.throws(
    () =>
      f.command('purchaseOrder.receive', {
        id: orderId,
        lines: [{ purchaseOrderLineId: partialLine.id, quantity: 1 }],
      }),
    errorCode('INVALID_TRANSITION'),
  )
})

test('purchase receipts persist supplier warranty expiration on the received lot', (t) => {
  const f = fixture(t)
  const supplier = f.command('supplier.create', {
    code: 'WARRANTY-VENDOR',
    name: 'Nhà cung cấp bảo hành',
  }).result.id
  const orderId = f.command('purchaseOrder.create', {
    warehouseId: f.warehouse,
    supplierId: supplier,
    lines: [{ skuId: f.sku, quantity: 2, unitCost: 100 }],
  }).result.id
  const approved = f.command('purchaseOrder.approve', { id: orderId })
  const line = approved.purchaseOrders.find((order) => order.id === orderId).lines[0]
  const receipt = f.command('purchaseOrder.receive', {
    id: orderId,
    lines: [
      {
        purchaseOrderLineId: line.id,
        quantity: 2,
        supplierWarrantyEndsAt: '2028-04-15',
      },
    ],
  })
  f.command('document.approve', { id: receipt.result.id })
  f.command('document.post', { id: receipt.result.id })
  assert.equal(
    f.db
      .prepare('SELECT supplier_warranty_ends_at FROM stock_lots WHERE tenant_id=? AND sku_id=?')
      .get(f.actor.tenantId, f.sku).supplier_warranty_ends_at,
    '2028-04-15T00:00:00.000Z',
  )
})

test('purchase receipt drafts reserve cumulative outstanding quantity and multiline posting failure rolls back', (t) => {
  const f = fixture(t)
  const supplier = f.command('supplier.create', { code: 'VENDOR-2', name: 'Nhà cung cấp số hai' })
    .result.id
  const secondSku = f.command('sku.create', { sku: 'LUMI-SECOND', name: 'Sản phẩm thứ hai' }).result
    .id
  const orderId = f.command('purchaseOrder.create', {
    warehouseId: f.warehouse,
    supplierId: supplier,
    lines: [
      { skuId: f.sku, quantity: 5, unitCost: 100 },
      { skuId: secondSku, quantity: 5, unitCost: 200 },
    ],
  }).result.id
  const approved = f.command('purchaseOrder.approve', { id: orderId })
  const lines = approved.purchaseOrders.find((item) => item.id === orderId).lines
  const first = f.command('purchaseOrder.receive', {
    id: orderId,
    lines: [{ purchaseOrderLineId: lines[0].id, quantity: 4 }],
  })
  assert.throws(
    () =>
      f.command('purchaseOrder.receive', {
        id: orderId,
        lines: [{ purchaseOrderLineId: lines[0].id, quantity: 2 }],
      }),
    errorCode('PURCHASE_OVER_RECEIPT'),
  )
  f.command('document.approve', { id: first.result.id })
  assert.throws(
    () => f.command('purchaseOrder.cancel', { id: orderId }),
    errorCode('PURCHASE_RECEIPT_PENDING'),
  )
  f.command('document.cancel', { id: first.result.id })
  const staged = f.command('purchaseOrder.receive', {
    id: orderId,
    lines: [
      { purchaseOrderLineId: lines[0].id, quantity: 2 },
      { purchaseOrderLineId: lines[1].id, quantity: 2 },
    ],
  })
  f.command('document.approve', { id: staged.result.id })
  f.db
    .prepare('UPDATE purchase_order_lines SET quantity=1 WHERE tenant_id=? AND id=?')
    .run(f.actor.tenantId, lines[1].id)
  const before = f.inventory.snapshot(f.actor)
  assert.throws(
    () => f.command('document.post', { id: staged.result.id }),
    errorCode('PURCHASE_OVER_RECEIPT'),
  )
  const after = f.inventory.snapshot(f.actor)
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

test('purchase order tenant, supplier, and role boundaries are revalidated server side', (t) => {
  const f = fixture(t)
  const supplier = f.command('supplier.create', {
    code: 'LOCAL-VENDOR',
    name: 'Nhà cung cấp địa phương',
  }).result.id
  const orderId = f.command('purchaseOrder.create', {
    warehouseId: f.warehouse,
    supplierId: supplier,
    lines: [{ skuId: f.sku, quantity: 2, unitCost: 50 }],
  }).result.id
  const foreignOwner = { tenantId: 'tenant-b', userId: 'tenant-b-owner', role: 'owner' }
  assert.throws(
    () => f.command('purchaseOrder.approve', { id: orderId }, randomUUID(), foreignOwner),
    errorCode('NOT_FOUND'),
  )
  f.command('supplier.update', { id: supplier, active: false })
  assert.throws(
    () => f.command('purchaseOrder.approve', { id: orderId }),
    errorCode('SUPPLIER_INACTIVE'),
  )
  assert.throws(
    () =>
      f.command('purchaseOrder.create', {
        warehouseId: f.warehouse,
        supplierId: 'foreign-supplier',
        lines: [{ skuId: f.sku, quantity: 1, unitCost: 10 }],
      }),
    errorCode('NOT_FOUND'),
  )
  const receiver = { tenantId: 'tenant-a', userId: 'tenant-a-receiver', role: 'receiver' }
  assert.throws(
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

test('restock requests flow from staff through manager proposal and accountant approval to manager receipt', (t) => {
  const f = fixture(t)
  const staff = { tenantId: 'tenant-a', userId: 'tenant-a-staff', role: 'staff' }
  const manager = { tenantId: 'tenant-a', userId: 'tenant-a-manager', role: 'manager' }
  const accountant = {
    tenantId: 'tenant-a',
    userId: 'tenant-a-accountant',
    role: 'accountant',
  }
  const supplier = f.command('supplier.create', {
    code: 'RESTOCK-VENDOR',
    name: 'Nhà cung cấp bổ sung',
  }).result.id
  const request = f.command(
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
    f.inventory.snapshot(staff).purchaseRequests.some((item) => item.id === requestId),
    true,
  )
  assert.equal(f.inventory.snapshot(staff).purchaseOrders.length, 0)
  assert.equal(
    f.inventory.snapshot(manager).purchaseRequests.some((item) => item.id === requestId),
    true,
  )
  assert.equal(f.inventory.snapshot(accountant).purchaseRequests.length, 0)
  assert.throws(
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
  assert.throws(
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
  const proposal = f.command(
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
    f.inventory.snapshot(staff).purchaseRequests.find((item) => item.id === requestId).status,
    'proposed',
  )
  assert.throws(
    () => f.command('purchaseOrder.approve', { id: orderId }, randomUUID(), manager),
    errorCode('FORBIDDEN'),
  )
  const approved = f.command('purchaseOrder.approve', { id: orderId }, randomUUID(), accountant)
  assert.equal(approved.purchaseOrders.find((item) => item.id === orderId).status, 'approved')
  assert.equal(approved.purchaseRequests.length, 0)
  assert.equal(
    f.inventory.snapshot(manager).purchaseRequests.find((item) => item.id === requestId).status,
    'approved',
  )
  const approvedLine = approved.purchaseOrders.find((item) => item.id === orderId).lines[0]
  const receipt = f.command(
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
  assert.throws(
    () => f.command('document.approve', { id: receipt.result.id }, randomUUID(), receiptApprover),
    errorCode('FORBIDDEN'),
  )
  f.command('document.approve', { id: receipt.result.id }, randomUUID(), manager)
  const posted = f.command('document.post', { id: receipt.result.id }, randomUUID(), manager)
  assert.equal(posted.metrics.onHand, 0)
  assert.equal(f.inventory.snapshot(f.actor).metrics.onHand, 4)
  assert.equal(posted.purchaseRequests.find((item) => item.id === requestId).status, 'received')
})
