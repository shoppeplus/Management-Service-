import { z } from 'zod'
import { exportDatasetKeys, type ExportRequest, type ExportResult } from './exportSchema'

const valueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()])
const rowSchema = z.record(z.string(), valueSchema)
const datasetResultSchema = z.strictObject({
  rows: z.array(rowSchema),
  totalRows: z.number().int().nonnegative(),
  truncated: z.boolean(),
})
const responseSchema = z.strictObject({
  tenantName: z.string(),
  actor: z.strictObject({ userId: z.string(), role: z.string(), name: z.string() }),
  generatedAt: z.string(),
  canViewCost: z.boolean(),
  datasets: z.partialRecord(z.enum(exportDatasetKeys), datasetResultSchema),
})

export async function queryWarehouseExport(input: ExportRequest): Promise<ExportResult> {
  let response: Response
  try {
    response = await fetch('/api/v1/inventory/exports/query', {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  } catch {
    throw new Error('Không kết nối được máy chủ kho. Dữ liệu xuất chưa được tải.')
  }
  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new Error('Máy chủ kho trả về dữ liệu không hợp lệ.')
  }
  if (!response.ok) {
    const message =
      typeof body === 'object' &&
      body !== null &&
      'error' in body &&
      typeof body.error === 'object' &&
      body.error !== null &&
      'message' in body.error &&
      typeof body.error.message === 'string'
        ? body.error.message
        : `Không thể xuất dữ liệu kho (HTTP ${response.status}).`
    throw new Error(message)
  }
  const parsed = responseSchema.safeParse(body)
  if (!parsed.success) throw new Error('Phản hồi xuất kho không đúng định dạng.')
  return parsed.data as ExportResult
}
