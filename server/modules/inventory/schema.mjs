import { bundleComponents } from '../../lib/bundle-components.mjs'
import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

const quantity = z.int().nonnegative()
const skuInput = z
  .strictObject({
    id: z.string().min(1).max(200),
    sku: z.string().min(1).max(50),
    name: z.string().min(1).max(200),
    category: z.string().max(200),
    components: bundleComponents,
    subCategory: z.string().max(200).trim(),
    fulfillmentMode: z.enum(['stocked', 'bundle', 'preorder', 'gift']),
    unit: z.string().min(1).max(200),
    serialTracked: z.boolean(),
    reorderPoint: quantity,
    maxStock: quantity,
    leadTimeDays: quantity,
    price: quantity.nullable(),
    cost: quantity,
    productId: z.string().min(1).max(200).nullable(),
    active: z.boolean(),
    metadata: z.record(z.string(), z.unknown()),
    imageUrl: z.string().max(2048).nullable(),
    description: z.string().max(2000).nullable(),
    sourceUrl: z.string().max(2048).nullable(),
    specifications: z.union([
      z.array(z.strictObject({ label: z.string().max(80), value: z.string().max(240) })).max(12),
      z.literal(''),
      z.null(),
    ]),
    warrantyMonths: quantity.max(1200).nullable(),
  })
  .partial()

export function parseSkuInput(input) {
  const result = skuInput.safeParse(input)
  if (!result.success) fail(422, 'INVALID_INPUT', result.error.issues[0].message)
  return result.data
}

export const inventoryCommandSchema = z
  .object({
    action: z.string().min(1, 'Cần chỉ định action hợp lệ.'),
    input: z.record(z.string(), z.unknown()).optional().default({}),
  })
  .strict()

export const inventoryConfigSchema = z
  .object({
    inventoryEnabled: z.boolean().optional(),
    multiWarehouseEnabled: z.boolean().optional(),
    staleDays: z.number().int().min(1).max(3650).optional(),
    allowNegativeAvailable: z.boolean().optional(),
    reservationExpiryHours: z.number().int().min(1).max(720).optional(),
    valuationMethod: z.enum(['weighted_average']).optional(),
    warrantyCriticalDays: z.number().int().min(0).max(3650).optional(),
    warrantyWarningDays: z.number().int().min(0).max(3650).optional(),
    warrantyWarningPercent: z.number().int().min(0).max(100).optional(),
  })
  .strict()

const id = z.string().min(1).max(200)
const code = id.max(50)
const byId = z.strictObject({ id })
const optionalLocation = z.string().max(200).nullish()
const warehouseId = id
const skuId = id
const units = z.int().positive().max(1_000_000_000)
const reference = z.string().max(200).optional()
const note = z.string().max(2000).optional()
const serialNumbers = z.array(id.max(120)).max(10000).optional()
const supplierWarrantyEndsAt = z.union([z.iso.date(), z.iso.datetime(), z.literal('')]).nullish()
const common = {
  code,
  name: id,
  address: z.string().max(500).optional(),
  active: z.boolean().optional(),
}
const warehouse = z.strictObject(common)
const supplier = z.strictObject({
  ...common,
  id: id.optional(),
  phone: reference,
  email: reference,
})
const item = { skuId, locationId: optionalLocation }
const docLine = z.strictObject({
  ...item,
  quantity: z
    .int()
    .min(-1_000_000_000)
    .max(1_000_000_000)
    .refine((n) => n !== 0),
  unitCost: quantity.optional(),
  targetLocationId: optionalLocation,
  serialNumbers,
  supplierWarrantyEndsAt,
  reservationId: id.optional(),
  reservationIds: z.array(id).max(100).optional(),
  reservationAllocations: z
    .array(z.strictObject({ reservationId: id, quantity: units }))
    .max(100)
    .optional(),
})
const document = z
  .strictObject({
    type: z.enum(['receipt', 'issue', 'adjustment', 'transfer']),
    warehouseId,
    targetWarehouseId: optionalLocation,
    supplierId: optionalLocation,
    reference,
    reason: note,
    lines: z.array(docLine).min(1).max(200),
    returnToStock: z.boolean().optional(),
    sourceDocumentId: optionalLocation,
  })
  .superRefine((doc, ctx) => {
    for (const [i, line] of doc.lines.entries()) {
      if (doc.type !== 'adjustment' && line.quantity < 0)
        ctx.addIssue({
          code: 'custom',
          path: ['lines', i, 'quantity'],
          message: 'Số lượng không hợp lệ.',
        })
      if (
        (doc.type === 'receipt' || (doc.type === 'adjustment' && line.quantity > 0)) &&
        line.unitCost === undefined
      )
        ctx.addIssue({
          code: 'custom',
          path: ['lines', i, 'unitCost'],
          message: 'Cần nhập giá vốn.',
        })
    }
  })
const bucket = z.enum(['available', 'damaged', 'warranty'])
const catalogRow = skuInput
  .omit({ id: true, active: true })
  .extend({ sku: code, quantity: quantity.optional() })
const commandInputSchemas = new Map([
  ['warehouse.create', warehouse],
  ['warehouse.update', warehouse.partial().extend({ id })],
  ['location.create', z.strictObject({ warehouseId, code, name: id })],
  ['supplier.create', supplier],
  ['supplier.update', supplier.partial().extend({ id })],
  ['sku.create', skuInput.required({ sku: true, name: true })],
  ['sku.update', skuInput.required({ id: true })],
  ['sku.import', z.strictObject({ warehouseId, rows: z.array(catalogRow).min(1).max(500) })],
  ['config.update', z.strictObject({ config: inventoryConfigSchema })],
  ['document.create', document],
  ...[
    'document.approve',
    'document.post',
    'document.cancel',
    'document.transfer_receive',
    'reservation.release',
    'count.approve',
    'purchaseOrder.approve',
    'purchaseOrder.cancel',
  ].map((action) => [action, byId]),
  [
    'reservation.create',
    z.strictObject({ ...item, warehouseId, quantity: z.int().positive(), reference: id }),
  ],
  ['reservation.expireStale', z.strictObject({})],
  ['count.create', z.strictObject({ warehouseId, name: id })],
  [
    'count.record',
    z.strictObject({
      id,
      lines: z
        .array(
          z.strictObject({ ...item, countedQuantity: quantity, unitCost: quantity.optional() }),
        )
        .min(1)
        .max(1000),
    }),
  ],
  [
    'quality.reclassify',
    z.strictObject({
      ...item,
      warehouseId,
      quantity: z.int().positive(),
      from: bucket,
      to: bucket,
      reason: z.string().min(5).max(2000),
      serialNumbers,
    }),
  ],
  [
    'warranty.create',
    z
      .strictObject({
        serialId: id.optional(),
        salesOrderLineId: id.optional(),
        quantity: units.max(1000000).optional(),
        customerName: id,
        issue: z.string().min(5).max(2000),
      })
      .refine((row) => Boolean(row.serialId || row.salesOrderLineId), {
        message: 'Chọn serial hoặc dòng đơn bán để tra cứu cam kết bảo hành.',
      }),
  ],
  [
    'warranty.transition',
    z.strictObject({
      id,
      status: z.enum(['repairing', 'completed', 'rejected', 'returned']),
      note: z.string().min(1).max(2000),
    }),
  ],
  [
    'purchaseRequest.create',
    z.strictObject({
      warehouseId,
      sourceReference: reference,
      note,
      lines: z
        .array(z.strictObject({ skuId, requestedQuantity: units }))
        .min(1)
        .max(100),
    }),
  ],
  [
    'purchaseOrder.create',
    z.strictObject({
      warehouseId,
      supplierId: id,
      reference,
      note,
      restockRequestId: id.optional(),
      lines: z
        .array(z.strictObject({ ...item, quantity: units, unitCost: quantity }))
        .min(1)
        .max(200),
    }),
  ],
  [
    'purchaseOrder.receive',
    z.strictObject({
      id,
      reference,
      lines: z
        .array(
          z.strictObject({
            purchaseOrderLineId: id,
            quantity: units,
            serialNumbers,
            supplierWarrantyEndsAt,
          }),
        )
        .min(1)
        .max(200),
    }),
  ],
])

export function parseInventoryEnvelope(payload) {
  const result = inventoryCommandSchema.safeParse(payload)
  if (!result.success) {
    fail(422, 'INVALID_COMMAND', result.error.issues[0]?.message || 'Lệnh kho không hợp lệ.')
  }
  return result.data
}

export function validateCommandInput({ action, input }) {
  const inputSchema = commandInputSchemas.get(action)
  if (inputSchema) {
    const inputResult = inputSchema.safeParse(input)
    if (!inputResult.success) {
      const issue = inputResult.error.issues[0]
      if (action === 'warranty.create' && issue?.code === 'custom')
        fail(409, 'WARRANTY_PROVENANCE_REQUIRED', issue.message)
      if (action === 'warranty.transition' && issue?.path[0] === 'status')
        fail(409, 'INVALID_TRANSITION', 'Chuyển trạng thái bảo hành không hợp lệ.')
      fail(422, 'INVALID_INPUT', inputResult.error.issues[0]?.message || 'Lệnh kho không hợp lệ.')
    }
  }
}

export function parseInventoryCommand(payload) {
  const command = parseInventoryEnvelope(payload)
  validateCommandInput(command)
  return command
}

export function parseInventoryConfig(input) {
  const result = inventoryConfigSchema.safeParse(input)
  if (!result.success)
    fail(422, 'INVALID_INPUT', result.error.issues[0]?.message || 'Cấu hình kho không hợp lệ.')
  return result.data
}
