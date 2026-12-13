import type { InventorySnapshot } from '../types/inventory'

export class InventoryApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

export interface InventoryAccountUser {
  id: string
  name: string
  email: string | null
  role: string
  active: boolean
  isOnline: boolean
  lastActivityAt: string | null
  permissions?: string[]
}

export interface InventoryLoginEvent {
  id: string
  userId: string | null
  userName: string | null
  email: string | null
  succeeded: boolean
  remoteAddress: string
  userAgent: string
  createdAt: string
}

export interface InventoryAccountActivity {
  id: string
  kind: 'login' | 'action'
  action: string
  entityId: string | null
  description: string | null
  succeeded: boolean | null
  createdAt: string
  actorName?: string | null
  performedByTarget?: boolean
}

export interface InventoryAccountSession {
  actor: { userId: string; tenantId: string; role: string }
  user: { id: string; name: string; email: string | null; role: string }
  tenant: { id: string; name: string }
  permissions: string[]
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const isRestockRequest = (value: unknown, scoped: boolean) =>
  isRecord(value) &&
  ['id', 'number', 'warehouseId', 'sourceReference', 'note', 'createdBy', 'createdAt'].every(
    (field) => typeof value[field] === 'string',
  ) &&
  ['open', 'proposed', 'approved', 'partial', 'received', 'cancelled'].includes(
    String(value.status),
  ) &&
  (value.purchaseOrderId === null || typeof value.purchaseOrderId === 'string') &&
  (value.purchaseOrderNumber === null || typeof value.purchaseOrderNumber === 'string') &&
  Array.isArray(value.lines) &&
  (scoped || value.lines.length > 0) &&
  value.lines.every(
    (line: unknown) =>
      isRecord(line) &&
      typeof line.id === 'string' &&
      typeof line.skuId === 'string' &&
      Number.isSafeInteger(line.requestedQuantity) &&
      Number(line.requestedQuantity) > 0,
  )
export const isAccountUser = (value: unknown): value is InventoryAccountUser =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.name === 'string' &&
  (typeof value.email === 'string' || value.email === null) &&
  typeof value.role === 'string' &&
  typeof value.active === 'boolean' &&
  typeof value.isOnline === 'boolean' &&
  (typeof value.lastActivityAt === 'string' || value.lastActivityAt === null) &&
  (value.permissions === undefined ||
    (Array.isArray(value.permissions) &&
      value.permissions.every((item) => typeof item === 'string')))
export const isLoginEvent = (value: unknown): value is InventoryLoginEvent =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  (typeof value.userId === 'string' || value.userId === null) &&
  (typeof value.userName === 'string' || value.userName === null) &&
  (typeof value.email === 'string' || value.email === null) &&
  typeof value.succeeded === 'boolean' &&
  typeof value.remoteAddress === 'string' &&
  typeof value.userAgent === 'string' &&
  typeof value.createdAt === 'string'
export const isAccountActivity = (value: unknown): value is InventoryAccountActivity =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  (value.kind === 'login' || value.kind === 'action') &&
  typeof value.action === 'string' &&
  (typeof value.entityId === 'string' || value.entityId === null) &&
  (typeof value.description === 'string' || value.description === null) &&
  (typeof value.succeeded === 'boolean' || value.succeeded === null) &&
  (value.actorName === undefined ||
    typeof value.actorName === 'string' ||
    value.actorName === null) &&
  (value.performedByTarget === undefined || typeof value.performedByTarget === 'boolean') &&
  typeof value.createdAt === 'string'
export const isAccountSession = (value: unknown): value is InventoryAccountSession =>
  isRecord(value) &&
  isRecord(value.actor) &&
  typeof value.actor.userId === 'string' &&
  typeof value.actor.tenantId === 'string' &&
  typeof value.actor.role === 'string' &&
  isRecord(value.user) &&
  typeof value.user.id === 'string' &&
  typeof value.user.name === 'string' &&
  (typeof value.user.email === 'string' || value.user.email === null) &&
  typeof value.user.role === 'string' &&
  isRecord(value.tenant) &&
  typeof value.tenant.id === 'string' &&
  typeof value.tenant.name === 'string' &&
  Array.isArray(value.permissions) &&
  value.permissions.every((permission) => typeof permission === 'string')

export function assertInventorySnapshot(value: unknown): asserts value is InventorySnapshot {
  const collections = [
    'warehouses',
    'locations',
    'suppliers',
    'skus',
    'balances',
    'documents',
    'purchaseRequests',
    'purchaseOrders',
    'salesOrders',
    'ledger',
    'reservations',
    'counts',
    'serials',
    'warranties',
    'auditEvents',
  ]
  if (
    !isRecord(value) ||
    !isRecord(value.tenant) ||
    typeof value.tenant.id !== 'string' ||
    typeof value.tenant.name !== 'string' ||
    !isRecord(value.tenant.config) ||
    !isRecord(value.actor) ||
    typeof value.actor.userId !== 'string' ||
    typeof value.actor.role !== 'string' ||
    !isRecord(value.metrics) ||
    !Array.isArray(value.permissions) ||
    !value.permissions.every((item) => typeof item === 'string') ||
    !collections.every((key) => Array.isArray(value[key]) && value[key].every(isRecord))
  ) {
    throw new InventoryApiError(
      502,
      'INVALID_RESPONSE',
      'Dữ liệu API kho không đúng cấu trúc. / Invalid inventory API response.',
    )
  }
  const scoped = ['manager', 'staff', 'viewer'].includes(String(value.actor.role))
  const redacted =
    !['owner', 'admin', 'accountant'].includes(String(value.actor.role)) &&
    !value.permissions.includes('config.update') &&
    !value.permissions.includes('purchaseOrder.approve')
  const costNumber = (n: unknown) => Number.isSafeInteger(n) || (redacted && n === undefined)
  if (
    !Array.isArray(value.purchaseRequests) ||
    !value.purchaseRequests.every((row) => isRestockRequest(row, scoped))
  )
    throw new InventoryApiError(
      502,
      'INVALID_RESPONSE',
      'Dữ liệu yêu cầu nhập hàng không hợp lệ. / Invalid restock request data.',
    )
  if (
    !Array.isArray(value.purchaseOrders) ||
    !value.purchaseOrders.every(
      (order) =>
        isRecord(order) &&
        [
          'id',
          'number',
          'warehouseId',
          'supplierId',
          'reference',
          'note',
          'createdBy',
          'createdAt',
        ].every((field) => typeof order[field] === 'string') &&
        ['draft', 'approved', 'partial', 'received', 'cancelled'].includes(String(order.status)) &&
        Array.isArray(order.receiptDocumentIds) &&
        order.receiptDocumentIds.every((id) => typeof id === 'string') &&
        Array.isArray(order.lines) &&
        (scoped || order.lines.length > 0) &&
        order.lines.every(
          (line) =>
            isRecord(line) &&
            ['id', 'purchaseOrderId', 'skuId'].every((field) => typeof line[field] === 'string') &&
            (line.locationId === null || typeof line.locationId === 'string') &&
            ['quantity', 'receivedQuantity', 'outstandingQuantity', 'pendingReceiptQuantity'].every(
              (field) => Number.isSafeInteger(line[field]) && Number(line[field]) >= 0,
            ) &&
            Number(line.quantity) > 0 &&
            costNumber(line.unitCost) &&
            (line.unitCost === undefined || Number(line.unitCost) >= 0) &&
            Number(line.receivedQuantity) <= Number(line.quantity) &&
            Number(line.outstandingQuantity) ===
              Number(line.quantity) - Number(line.receivedQuantity) &&
            Number(line.pendingReceiptQuantity) <= Number(line.outstandingQuantity),
        ),
    )
  )
    throw new InventoryApiError(
      502,
      'INVALID_RESPONSE',
      'Dữ liệu đơn mua hàng không hợp lệ. / Invalid purchase order data.',
    )
  const safeNumbers = (records: unknown[], fields: string[]) =>
    records.every(
      (record) =>
        isRecord(record) &&
        fields.every(
          (field) => typeof record[field] === 'number' && Number.isSafeInteger(record[field]),
        ),
    )
  if (
    !(value.salesOrders as Record<string, unknown>[]).every(
      (order) =>
        [
          'id',
          'number',
          'warehouseId',
          'customerReference',
          'reference',
          'note',
          'createdAt',
        ].every((field) => typeof order[field] === 'string') &&
        ['draft', 'confirmed', 'fulfilled', 'returned', 'cancelled'].includes(
          String(order.status),
        ) &&
        (order.fulfillmentDocumentId === null || typeof order.fulfillmentDocumentId === 'string') &&
        Array.isArray(order.lines) &&
        order.lines.length > 0 &&
        order.lines.every(
          (line) =>
            isRecord(line) &&
            ['id', 'skuId', 'sku', 'name', 'locationId'].every(
              (field) => typeof line[field] === 'string',
            ) &&
            (line.reservationId === null || typeof line.reservationId === 'string') &&
            ['quantity', 'unitPrice', 'returnedQuantity', 'returnableQuantity'].every(
              (field) => Number.isSafeInteger(line[field]) && Number(line[field]) >= 0,
            ) &&
            (line.customerWarrantyMonths === undefined ||
              line.customerWarrantyMonths === null ||
              Number.isSafeInteger(line.customerWarrantyMonths)) &&
            (line.customerWarrantyStartedAt === undefined ||
              line.customerWarrantyStartedAt === null ||
              typeof line.customerWarrantyStartedAt === 'string') &&
            (line.customerWarrantyEndsAt === undefined ||
              line.customerWarrantyEndsAt === null ||
              typeof line.customerWarrantyEndsAt === 'string') &&
            (line.customerWarrantyStatus === undefined ||
              [
                'not_applicable',
                'pending_delivery',
                'active',
                'reconciliation_required',
                'expired',
              ].includes(String(line.customerWarrantyStatus))) &&
            Number(line.quantity) > 0 &&
            Number(line.returnedQuantity) <= Number(line.quantity) &&
            Number(line.returnableQuantity) ===
              Number(line.quantity) - Number(line.returnedQuantity),
        ),
    )
  )
    throw new InventoryApiError(
      502,
      'INVALID_RESPONSE',
      'Dữ liệu đơn bán liên kết kho không hợp lệ. / Invalid inventory sales order data.',
    )
  if (
    !safeNumbers(value.balances as unknown[], ['onHand', 'reserved', 'available']) ||
    !(value.balances as Record<string, unknown>[]).every((row) => costNumber(row.inventoryValue)) ||
    !(value.documents as Record<string, unknown>[]).every((record) => Array.isArray(record.lines))
  ) {
    throw new InventoryApiError(
      502,
      'INVALID_RESPONSE',
      'Dữ liệu tồn kho không hợp lệ. / Invalid stock data.',
    )
  }
  const requiredStrings: Record<string, string[]> = {
    warehouses: ['id', 'code', 'name'],
    locations: ['id', 'warehouseId', 'code', 'name'],
    suppliers: ['id', 'code', 'name'],
    skus: ['id', 'sku', 'name', 'category', 'unit'],
    balances: ['skuId', 'warehouseId'],
    documents: ['id', 'number', 'type', 'status', 'warehouseId', 'createdAt'],
    ledger: ['id', 'warehouseId', 'skuId', 'kind', 'createdAt'],
    reservations: ['id', 'warehouseId', 'skuId', 'reference', 'status'],
    counts: ['id', 'warehouseId', 'name', 'status', 'createdAt'],
    serials: ['id', 'serialNumber', 'skuId', 'status'],
    warranties: ['id', 'customerName', 'issue', 'status'],
    auditEvents: ['id', 'actorId', 'action', 'createdAt'],
  }
  if (
    !Object.entries(requiredStrings).every(([key, fields]) =>
      (value[key] as Record<string, unknown>[]).every((record) =>
        fields.every((field) => typeof record[field] === 'string'),
      ),
    ) ||
    !(value.auditEvents as Record<string, unknown>[]).every(
      (event) => event.entityId === null || typeof event.entityId === 'string',
    ) ||
    !(value.documents as Record<string, unknown>[]).every((document) =>
      (document.lines as unknown[]).every(
        (line) =>
          isRecord(line) &&
          typeof line.id === 'string' &&
          typeof line.skuId === 'string' &&
          Number.isSafeInteger(line.quantity) &&
          costNumber(line.unitCost) &&
          (line.inventoryValue === null || costNumber(line.inventoryValue)) &&
          Array.isArray(line.serialNumbers) &&
          line.serialNumbers.every((serial) => typeof serial === 'string'),
      ),
    )
  ) {
    throw new InventoryApiError(
      502,
      'INVALID_RESPONSE',
      'Chi tiết dữ liệu kho không hợp lệ. / Invalid inventory details.',
    )
  }
  for (const [key, fields] of Object.entries({
    dailyMovements: ['receiptQuantity', 'issueQuantity'],
    replenishmentSuggestions: [
      'quantity',
      'available',
      'pendingIncoming',
      'leadTimeDays',
      'reorderPoint',
      'targetStock',
    ],
    transferSuggestions: ['quantity'],
    pendingIncoming: ['quantity'],
  })) {
    if (
      value.metrics[key] !== undefined &&
      (!Array.isArray(value.metrics[key]) ||
        !(value.warranties as Record<string, unknown>[]).every(
          (warranty) =>
            (warranty.serialId === null || typeof warranty.serialId === 'string') &&
            (warranty.salesOrderLineId === null || typeof warranty.salesOrderLineId === 'string') &&
            (typeof warranty.serialId === 'string' ||
              typeof warranty.salesOrderLineId === 'string') &&
            Number.isSafeInteger(warranty.quantity) &&
            Number(warranty.quantity) > 0 &&
            ['verified', 'pending_reconciliation'].includes(String(warranty.reconciliationStatus)),
        ) ||
        !safeNumbers(value.metrics[key], fields) ||
        (key === 'pendingIncoming' &&
          !value.metrics[key].every((row) => isRecord(row) && costNumber(row.value))))
    )
      throw new InventoryApiError(
        502,
        'INVALID_RESPONSE',
        'Dữ liệu chỉ số kho không hợp lệ. / Invalid inventory metrics.',
      )
  }
}
