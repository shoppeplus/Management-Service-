import { createHash } from 'node:crypto'
import { DomainError, transaction } from '../../database.mjs'
import {
  isBusyOrSerializationError,
  isForeignKeyConstraintError,
  isUniqueConstraintError,
} from '../../lib/db-errors.mjs'
import { createSales } from '../sales/service.mjs'
import { updatePresentation } from '../../product-presentation.mjs'
import { importCatalog } from '../catalog-import/service.mjs'
import { ALL_PERMISSIONS } from '../../access-control.mjs'
import { parseInventoryCommand } from './schema.mjs'
import { createInventoryHelpers } from './helpers.mjs'
import { createInventoryMasterData } from './master-data.mjs'
import { createInventoryPurchaseRestock } from './purchase-restock.mjs'
import { createInventoryStockDocuments } from './stock-documents.mjs'
import { createInventoryReservationsSerials } from './reservations-serials.mjs'
import { createInventoryCountsWarrantyQuality } from './counts-warranty-quality.mjs'
import { createSerialWarranty } from './serial-warranty.mjs'
import { createStockLots } from './stock-lots.mjs'
import { createSerialMovement } from './serial-movement.mjs'
import { createInventorySnapshot } from './snapshot.mjs'

export const DEFAULT_INVENTORY_CONFIG = {
  inventoryEnabled: true,
  multiWarehouseEnabled: true,
  staleDays: 90,
  allowNegativeAvailable: false,
  reservationExpiryHours: 24,
  valuationMethod: 'weighted_average',
  warrantyCriticalDays: 15,
  warrantyWarningDays: 60,
  warrantyWarningPercent: 20,
}
const canonical = (value) =>
  Array.isArray(value)
    ? value.map(canonical)
    : value !== null && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((key) => [key, canonical(value[key])]),
        )
      : value
const hash = (value) =>
  createHash('sha256')
    .update(JSON.stringify(canonical(value)))
    .digest('hex')

export function createInventory(db) {
  const helpers = createInventoryHelpers(db, DEFAULT_INVENTORY_CONFIG)
  const { fail, authorize, audit, get, run, text, now, object } = helpers
  function execute(actor, action, input) {
    if (sales.supports(action)) return sales.execute(actor, action, input)
    for (const module of modules) {
      const result = module.execute(actor, action, input)
      if (result !== null) return result
    }
    fail('UNKNOWN_ACTION', 'Thao tác không được hỗ trợ.', 404)
  }
  const executeInTransaction = (actor, action, input) => {
    const authorized = authorize(actor, action)
    if (!ALL_PERMISSIONS.includes(action))
      fail('UNKNOWN_ACTION', 'Thao tác không được hỗ trợ.', 404)
    if (!object(input)) fail('INVALID_INPUT', 'Thông tin yêu cầu phải là object JSON.')
    const result = execute(authorized, action, input)
    audit(authorized, action, result.id, input)
    return result
  }
  const executeImportWorkflowInTransaction = (actor, action, input) => {
    const authorized = authorize(actor, null)
    const canReview =
      ['owner', 'admin'].includes(authorized.role) ||
      (authorized.permissions.includes('document.approve') &&
        authorized.permissions.includes('document.post'))
    const allowedActions = new Set([
      'sku.create',
      'sku.update',
      'document.create',
      'document.approve',
      'document.post',
    ])
    if (!canReview || !allowedActions.has(action))
      fail('FORBIDDEN', 'Không đủ quyền duyệt lô nhập kho.', 403)
    const workflowActor = {
      ...authorized,
      permissions: [...new Set([...authorized.permissions, action])],
      openingStockImport: true,
    }
    const result = execute(workflowActor, action, input)
    audit(authorized, action, result.id, input)
    return result
  }
  const sales = createSales(db, { executeInventory: executeInTransaction })

  const masterData = createInventoryMasterData(helpers, {
    db,
    execute,
    importCatalog,
    updatePresentation,
  })
  const purchaseRestock = createInventoryPurchaseRestock(helpers)
  const reservationsSerials = createInventoryReservationsSerials(helpers)
  const stockLots = createStockLots(helpers)
  const serialWarranty = createSerialWarranty(helpers)
  const serialMovement = createSerialMovement(helpers)
  const countsWarrantyQuality = createInventoryCountsWarrantyQuality(helpers, stockLots)
  const stockDocuments = createInventoryStockDocuments(helpers, {
    ...reservationsSerials,
    ...purchaseRestock,
    serialMovement,
    recordSerialIssue: serialWarranty,
    stockLots,
  })
  const modules = [
    { execute: masterData },
    purchaseRestock,
    { execute: stockDocuments },
    reservationsSerials,
    countsWarrantyQuality,
  ]
  const snapshot = createInventorySnapshot({
    db,
    helpers,
    sales,
    purchaseLinePending: purchaseRestock.purchaseLinePending,
  })
  const snapshotData = snapshot.snapshotData
  return {
    executeInTransaction,
    executeImportWorkflowInTransaction,
    snapshot(actor, filters = {}) {
      return snapshot.snapshot(actor, filters)
    },
    command(actor, action, input, idempotencyKey) {
      try {
        return transaction(db, () => {
          const authorized = authorize(actor, action)
          const payload = parseInventoryCommand({ action, input })
          if (!ALL_PERMISSIONS.includes(payload.action))
            fail('UNKNOWN_ACTION', 'Thao tác không được hỗ trợ.', 404)
          const key = text(idempotencyKey, 'Idempotency-Key', 8, 200)
          const requestHash = hash({
            action: payload.action,
            input: payload.input,
            userId: authorized.userId,
          })
          const existing = get(
            'SELECT * FROM idempotency_keys WHERE tenant_id=? AND key=?',
            authorized.tenantId,
            key,
          )
          if (existing) {
            if (existing.request_hash !== requestHash)
              fail('IDEMPOTENCY_CONFLICT', 'Mã thao tác đã được dùng với yêu cầu khác.', 409)
            return {
              ...snapshotData(authorized),
              result: JSON.parse(existing.response_json).result,
            }
          }
          const result = execute(authorized, payload.action, payload.input)
          audit(authorized, payload.action, result.id, payload.input)
          const response = { ...snapshotData(authorized), result }
          run(
            'INSERT INTO idempotency_keys(tenant_id,key,request_hash,response_json,created_at) VALUES (?,?,?,?,?)',
            authorized.tenantId,
            key,
            requestHash,
            JSON.stringify({ result }),
            now(),
          )
          return response
        })
      } catch (error) {
        if (error instanceof DomainError) throw error
        if (isUniqueConstraintError(error))
          fail('DUPLICATE_RECORD', 'Mã hoặc thông tin đã tồn tại trong doanh nghiệp.', 409)
        if (isForeignKeyConstraintError(error))
          fail(
            'INVALID_REFERENCE',
            'Dữ liệu tham chiếu không tồn tại hoặc không thuộc doanh nghiệp này.',
            409,
          )
        if (isBusyOrSerializationError(error))
          fail(
            'DATABASE_BUSY',
            'Kho đang có giao dịch khác. Hãy thử lại với cùng mã thao tác.',
            409,
          )
        throw error
      }
    },
  }
}
