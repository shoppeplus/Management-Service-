import { z } from 'zod'
import type {
  CatalogImportMode,
  CatalogImportRow,
  RowSeverity,
} from '../../lib/excelCatalogValidator'

const rowInputSchema = z.strictObject({
  sku: z.string().min(1).max(50),
  name: z.string().min(1).max(200),
  category: z.string().min(1).max(200),
  subCategory: z.string().max(200),
  fulfillmentMode: z.enum(['stocked', 'bundle', 'preorder', 'gift']),
  unit: z.string().min(1).max(100),
  price: z.number().int().safe().nonnegative().optional(),
  quantity: z.number().int().safe().nonnegative(),
  cost: z.number().int().safe().nonnegative().optional(),
  reorderPoint: z.number().int().safe().nonnegative(),
  maxStock: z.number().int().safe().nonnegative(),
  leadTimeDays: z.number().int().safe().nonnegative(),
  serialTracked: z.boolean(),
  warrantyMonths: z.number().int().safe().nonnegative().max(1200),
  imageUrl: z.string().max(2048).optional(),
  description: z.string().max(2000).optional(),
})

export const batchRequestSchema = z.strictObject({
  warehouseId: z.string().min(1).max(200),
  fileName: z.string().min(1).max(255),
  importMode: z.enum(['opening_stock', 'update_catalog', 'reconcile_stock']),
  note: z.string().max(2000),
  rows: z.array(rowInputSchema).min(1).max(500),
})

const batchRowSchema = z.strictObject({
  rowNumber: z.number().int().positive(),
  sku: z.string(),
  payload: z.record(z.string(), z.unknown()),
  severity: z.enum(['valid', 'warning']),
  warnings: z.array(z.string()),
  reconciliation: z
    .strictObject({
      currentQuantity: z.number().int(),
      targetQuantity: z.number().int(),
      delta: z.number().int(),
    })
    .optional(),
})

export const importBatchSchema = z.strictObject({
  id: z.string(),
  warehouseId: z.string(),
  fileName: z.string(),
  importMode: z.enum(['opening_stock', 'update_catalog', 'reconcile_stock']),
  status: z.enum(['pending_review', 'approved', 'rejected']),
  totalRows: z.number().int(),
  validRows: z.number().int(),
  warningRows: z.number().int(),
  note: z.string(),
  rejectionReason: z.string(),
  resultSummary: z.record(z.string(), z.unknown()),
  createdBy: z.string(),
  reviewedBy: z.string().nullable(),
  createdAt: z.string(),
  reviewedAt: z.string().nullable(),
  rows: z.array(batchRowSchema),
})

export const importBatchListItemSchema = z.strictObject({
  id: z.string(),
  warehouseId: z.string(),
  fileName: z.string(),
  importMode: z.enum(['opening_stock', 'update_catalog', 'reconcile_stock']),
  status: z.enum(['pending_review', 'approved', 'rejected']),
  totalRows: z.number().int(),
  warningRows: z.number().int(),
  note: z.string(),
  createdBy: z.string(),
  reviewedBy: z.string().nullable(),
  createdAt: z.string(),
  reviewedAt: z.string().nullable(),
})

export type CatalogBatchRequest = z.infer<typeof batchRequestSchema>
export type ImportBatch = z.infer<typeof importBatchSchema>
export type ImportBatchListItem = z.infer<typeof importBatchListItemSchema>
export type { CatalogImportMode, CatalogImportRow, RowSeverity }

export interface ImportWarehouse {
  id: string
  code: string
  name: string
  active: boolean | number
}
