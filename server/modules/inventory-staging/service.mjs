import { createHash, randomUUID } from 'node:crypto'
import { DomainError, transaction } from '../../database.mjs'
import { permissionsForUser } from '../../access-control.mjs'
import { canViewInventoryCost } from '../../lib/product-visibility.mjs'
import { ensureProductCatalogSeeded } from '../product-catalog/service.mjs'
import { applyImportBatch } from './approval.mjs'
import { createInventoryStagingRepository } from './repository.mjs'
import {
  batchIdSchema,
  createBatchSchema,
  idempotencyKeySchema,
  parse,
  rejectSchema,
} from './schema.mjs'
import { validateBatchRows } from './validation.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}
const now = () => new Date().toISOString()
const canReview = (actor, permissions) =>
  ['owner', 'admin'].includes(actor.role) ||
  (permissions.includes('document.approve') && permissions.includes('document.post'))
const canRead = (actor, permissions) =>
  ['owner', 'admin'].includes(actor.role) ||
  permissions.includes('sku.import') ||
  permissions.includes('document.create') ||
  canReview(actor, permissions)

export function createInventoryStaging(db, inventory) {
  const authorize = (actor) => {
    const user = db
      .prepare('SELECT role FROM users WHERE tenant_id=? AND id=? AND active=1')
      .get(actor.tenantId, actor.userId)
    if (!user || user.role !== actor.role)
      fail(403, 'FORBIDDEN', 'Phiên người dùng không còn hợp lệ.')
    return permissionsForUser(db, actor.tenantId, actor.userId, actor.role)
  }
  const detail = (repo, actor, batchId, permissions) => {
    const batch = repo.batch(batchId)
    if (!batch) fail(404, 'NOT_FOUND', 'Không tìm thấy lô nhập trong doanh nghiệp.')
    const showCost = canViewInventoryCost(actor.role, permissions)
    const summary = JSON.parse(batch.result_summary_json)
    const rows = repo.rows(batchId).map((stored) => {
      const payload = JSON.parse(stored.payload_json)
      if (!showCost) delete payload.cost
      const result = {
        rowNumber: stored.row_number,
        sku: stored.sku,
        payload,
        severity: stored.severity,
        warnings: JSON.parse(stored.warnings_json),
      }
      if (batch.import_mode === 'reconcile_stock') {
        const approved = summary.reconciliation?.find((item) => item.sku === stored.sku)
        const existing = approved ? null : repo.sku(stored.sku)
        const currentQuantity =
          approved?.currentQuantity ??
          (existing ? repo.balances(batch.warehouse_id, existing.id) : 0)
        result.reconciliation = {
          currentQuantity,
          targetQuantity: approved?.targetQuantity ?? payload.quantity,
          delta: approved?.delta ?? payload.quantity - currentQuantity,
        }
      }
      return result
    })
    return {
      id: batch.id,
      warehouseId: batch.warehouse_id,
      fileName: batch.file_name,
      importMode: batch.import_mode,
      status: batch.status,
      totalRows: batch.total_rows,
      validRows: batch.valid_rows,
      warningRows: batch.warning_rows,
      note: batch.note,
      rejectionReason: batch.rejection_reason,
      resultSummary: summary,
      createdBy: batch.created_by,
      reviewedBy: batch.reviewed_by,
      createdAt: batch.created_at,
      reviewedAt: batch.reviewed_at,
      rows,
    }
  }

  return {
    createBatch(actor, input) {
      const payload = parse(createBatchSchema, input)
      return transaction(db, () => {
        const permissions = authorize(actor)
        if (!permissions.includes('sku.import') && !permissions.includes('document.create'))
          fail(403, 'FORBIDDEN', 'Cần quyền nhập SKU hoặc tạo chứng từ kho.')
        const repo = createInventoryStagingRepository(db, actor.tenantId)
        ensureProductCatalogSeeded(db, actor.tenantId)
        const rows = validateBatchRows(db, actor, repo, payload)
        const id = randomUUID()
        const createdAt = now()
        const validRows = rows.filter((row) => row.severity === 'valid').length
        repo.insertBatch({
          id,
          warehouseId: payload.warehouseId,
          fileName: payload.fileName,
          importMode: payload.importMode,
          totalRows: rows.length,
          validRows,
          warningRows: rows.length - validRows,
          note: payload.note,
          createdBy: actor.userId,
          createdAt,
        })
        for (const row of rows) repo.insertRow({ ...row, id: randomUUID(), batchId: id })
        return detail(repo, actor, id, permissions)
      })
    },
    listBatches(actor) {
      const permissions = authorize(actor)
      if (!canRead(actor, permissions))
        fail(403, 'FORBIDDEN', 'Không có quyền xem hàng đợi nhập kho.', 403)
      const repo = createInventoryStagingRepository(db, actor.tenantId)
      return repo
        .list()
        .slice(0, 100)
        .map((batch) => ({
          id: batch.id,
          warehouseId: batch.warehouse_id,
          fileName: batch.file_name,
          importMode: batch.import_mode,
          status: batch.status,
          totalRows: batch.total_rows,
          warningRows: batch.warning_rows,
          note: batch.note,
          createdBy: batch.created_by,
          reviewedBy: batch.reviewed_by,
          createdAt: batch.created_at,
          reviewedAt: batch.reviewed_at,
        }))
    },
    getBatch(actor, rawId) {
      const id = parse(batchIdSchema, rawId)
      const permissions = authorize(actor)
      if (!canRead(actor, permissions))
        fail(403, 'FORBIDDEN', 'Không có quyền xem chi tiết lô nhập kho.', 403)
      const repo = createInventoryStagingRepository(db, actor.tenantId)
      return detail(repo, actor, id, permissions)
    },
    rejectBatch(actor, rawId, input) {
      const id = parse(batchIdSchema, rawId)
      const { reason } = parse(rejectSchema, input)
      return transaction(db, () => {
        const permissions = authorize(actor)
        if (!canReview(actor, permissions))
          fail(403, 'FORBIDDEN', 'Cần quyền duyệt và ghi sổ kho để từ chối lô.', 403)
        const repo = createInventoryStagingRepository(db, actor.tenantId)
        if (!repo.batch(id))
          fail(404, 'NOT_FOUND', 'Không tìm thấy lô nhập trong doanh nghiệp.', 404)
        if (repo.batch(id).status !== 'pending_review')
          fail(409, 'INVALID_TRANSITION', 'Chỉ lô đang chờ duyệt mới có thể từ chối.')
        repo.updateReview(id, 'rejected', actor.userId, now(), {}, reason)
        return detail(repo, actor, id, permissions)
      })
    },
    approveBatch(actor, rawId, rawKey) {
      const id = parse(batchIdSchema, rawId)
      const key = parse(idempotencyKeySchema, rawKey)
      return transaction(db, () => {
        const permissions = authorize(actor)
        if (!canReview(actor, permissions))
          fail(403, 'FORBIDDEN', 'Cần quyền duyệt và ghi sổ kho để duyệt lô.', 403)
        const repo = createInventoryStagingRepository(db, actor.tenantId)
        const requestHash = createHash('sha256')
          .update(JSON.stringify(['inventory.import.approve', actor.tenantId, actor.userId, id]))
          .digest('hex')
        const previous = db
          .prepare(
            'SELECT request_hash,response_json FROM idempotency_keys WHERE tenant_id=? AND key=?',
          )
          .get(actor.tenantId, key)
        if (previous) {
          if (previous.request_hash !== requestHash)
            fail(409, 'IDEMPOTENCY_CONFLICT', 'Mã thao tác đã được dùng cho yêu cầu khác.')
          return detail(repo, actor, id, permissions)
        }
        const batch = repo.batch(id)
        if (!batch) fail(404, 'NOT_FOUND', 'Không tìm thấy lô nhập trong doanh nghiệp.', 404)
        if (batch.status !== 'pending_review')
          fail(409, 'INVALID_TRANSITION', 'Lô nhập không còn ở trạng thái chờ duyệt.')
        const rows = repo.rows(id).map((row) => JSON.parse(row.payload_json))
        const summary = applyImportBatch(inventory, actor, batch, rows, repo)
        repo.updateReview(id, 'approved', actor.userId, now(), summary)
        const response = detail(repo, actor, id, permissions)
        db.prepare(
          'INSERT INTO idempotency_keys(tenant_id,key,request_hash,response_json,created_at) VALUES (?,?,?,?,?)',
        ).run(actor.tenantId, key, requestHash, JSON.stringify(response), now())
        db.prepare(
          'INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at) VALUES (?,?,?,?,?,?,?)',
        ).run(
          randomUUID(),
          actor.tenantId,
          actor.userId,
          'inventory.import.approve',
          id,
          JSON.stringify(summary),
          now(),
        )
        return response
      })
    },
  }
}
