import { z } from 'zod'
import { APP_MODE } from '../../services/inboxService'
import { batchRequestSchema, importBatchListItemSchema, importBatchSchema } from './types'
import type { CatalogBatchRequest, ImportBatch, ImportBatchListItem } from './types'
import type { ValidatedCatalogRow } from '../../lib/excelCatalogValidator'

const baseUrl = (import.meta.env.VITE_INVENTORY_API_BASE_URL || '').replace(/\/$/, '')
const demoBatches: ImportBatch[] = []
const apiError = z.object({ error: z.object({ message: z.string() }) })

class ImportApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

async function request(path: string, method = 'GET', body?: unknown, key?: string) {
  const response = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    credentials: 'include',
    signal: AbortSignal.timeout(15000),
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const value: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const parsed = apiError.safeParse(value)
    throw new ImportApiError(
      parsed.success ? parsed.data.error.message : `API hàng đợi trả lỗi HTTP ${response.status}.`,
      response.status,
    )
  }
  return value
}

const demoId = () => `demo-import-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

export async function createImportBatch(
  input: CatalogBatchRequest,
  preview?: ValidatedCatalogRow[],
): Promise<ImportBatch> {
  const body = batchRequestSchema.parse(input)
  if (new TextEncoder().encode(JSON.stringify(body)).length > 250 * 1024)
    throw new Error('Dữ liệu lô vượt giới hạn API; hãy chia file thành các lô nhỏ hơn.')
  if (APP_MODE === 'demo') {
    const batch = importBatchSchema.parse({
      id: demoId(),
      warehouseId: body.warehouseId,
      fileName: body.fileName,
      importMode: body.importMode,
      status: 'pending_review',
      totalRows: body.rows.length,
      validRows: preview?.filter((row) => row.severity === 'valid').length ?? body.rows.length,
      warningRows: preview?.filter((row) => row.severity === 'warning').length ?? 0,
      note: body.note,
      rejectionReason: '',
      resultSummary: {},
      createdBy: 'demo',
      reviewedBy: null,
      createdAt: new Date().toISOString(),
      reviewedAt: null,
      rows: body.rows.map((row, index) => {
        const checked = preview?.find((item) => item.data.sku === row.sku)
        return {
          rowNumber: checked?.line ?? index + 2,
          sku: row.sku,
          payload: row,
          severity: checked?.severity === 'warning' ? 'warning' : 'valid',
          warnings: checked?.warnings ?? [],
        }
      }),
    })
    demoBatches.unshift(batch)
    return batch
  }
  return importBatchSchema.parse(await request('/inventory/import-batches', 'POST', body))
}

export async function listImportBatches(): Promise<ImportBatchListItem[]> {
  if (APP_MODE === 'demo')
    return demoBatches.map((batch) =>
      importBatchListItemSchema.parse({
        id: batch.id,
        warehouseId: batch.warehouseId,
        fileName: batch.fileName,
        importMode: batch.importMode,
        status: batch.status,
        totalRows: batch.totalRows,
        warningRows: batch.warningRows,
        note: batch.note,
        createdBy: batch.createdBy,
        reviewedBy: batch.reviewedBy,
        createdAt: batch.createdAt,
        reviewedAt: batch.reviewedAt,
      }),
    )
  const result = z
    .strictObject({ batches: z.array(importBatchListItemSchema) })
    .parse(await request('/inventory/import-batches'))
  return result.batches
}

export async function getImportBatch(id: string): Promise<ImportBatch> {
  if (APP_MODE === 'demo') {
    const batch = demoBatches.find((item) => item.id === id)
    if (!batch) throw new Error('Không tìm thấy lô nhập trong phiên Demo.')
    return batch
  }
  return importBatchSchema.parse(
    await request(`/inventory/import-batches/${encodeURIComponent(id)}`),
  )
}

function persistentKey(id: string) {
  const storageKey = `smartsales.inventory-import.approve.v1.${id}`
  try {
    const storage = globalThis.sessionStorage
    const saved = storage.getItem(storageKey)
    if (saved && !/^[A-Za-z0-9._:-]{8,200}$/.test(saved))
      throw new Error('Mã chống trùng không hợp lệ.')
    const key = saved ?? crypto.randomUUID()
    storage.setItem(storageKey, key)
    return { key, clear: () => storage.removeItem(storageKey) }
  } catch {
    throw new Error('Không thể lưu Idempotency-Key; bật sessionStorage trước khi duyệt lô.')
  }
}

export async function approveImportBatch(id: string): Promise<ImportBatch> {
  if (APP_MODE === 'demo') {
    const index = demoBatches.findIndex((item) => item.id === id)
    if (index < 0) throw new Error('Không tìm thấy lô nhập trong phiên Demo.')
    const batch = importBatchSchema.parse({
      ...demoBatches[index],
      status: 'approved',
      reviewedBy: 'demo',
      reviewedAt: new Date().toISOString(),
      resultSummary: { simulated: true },
    })
    demoBatches[index] = batch
    return batch
  }
  const idempotency = persistentKey(id)
  try {
    const result = importBatchSchema.parse(
      await request(
        `/inventory/import-batches/${encodeURIComponent(id)}/approve`,
        'POST',
        {},
        idempotency.key,
      ),
    )
    idempotency.clear()
    return result
  } catch (error) {
    if (
      error instanceof ImportApiError &&
      error.status >= 400 &&
      error.status < 500 &&
      ![408, 429].includes(error.status)
    )
      idempotency.clear()
    throw error
  }
}

export async function rejectImportBatch(id: string, reason: string): Promise<ImportBatch> {
  if (APP_MODE === 'demo') {
    const index = demoBatches.findIndex((item) => item.id === id)
    if (index < 0) throw new Error('Không tìm thấy lô nhập trong phiên Demo.')
    const batch = importBatchSchema.parse({
      ...demoBatches[index],
      status: 'rejected',
      rejectionReason: reason,
      reviewedBy: 'demo',
      reviewedAt: new Date().toISOString(),
    })
    demoBatches[index] = batch
    return batch
  }
  return importBatchSchema.parse(
    await request(`/inventory/import-batches/${encodeURIComponent(id)}/reject`, 'POST', {
      reason,
    }),
  )
}
