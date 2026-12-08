import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

const inputFields = (fields) =>
  z.object(Object.fromEntries(fields.map((field) => [field, z.unknown().optional()]))).strict()

const commandInputSchemas = new Map([
  ['warehouse.create', inputFields(['code', 'name', 'address', 'active'])],
  ['warehouse.update', inputFields(['id', 'code', 'name', 'address', 'active'])],
  ['location.create', inputFields(['warehouseId', 'code', 'name'])],
  ['supplier.create', inputFields(['id', 'code', 'name', 'phone', 'email', 'address', 'active'])],
  ['supplier.update', inputFields(['id', 'code', 'name', 'phone', 'email', 'address', 'active'])],
  [
    'sku.create',
    inputFields([
      'id',
      'sku',
      'name',
      'category',
      'unit',
      'serialTracked',
      'reorderPoint',
      'maxStock',
      'leadTimeDays',
      'price',
      'cost',
      'productId',
      'active',
      'metadata',
      'imageUrl',
      'description',
      'specifications',
      'sourceUrl',
      'warrantyMonths',
    ]),
  ],
  [
    'sku.update',
    inputFields([
      'id',
      'sku',
      'name',
      'category',
      'unit',
      'serialTracked',
      'reorderPoint',
      'maxStock',
      'leadTimeDays',
      'price',
      'cost',
      'productId',
      'active',
      'metadata',
      'imageUrl',
      'description',
      'specifications',
      'sourceUrl',
      'warrantyMonths',
    ]),
  ],
  ['sku.import', inputFields(['warehouseId', 'rows'])],
  ['config.update', inputFields(['config'])],
  [
    'document.create',
    inputFields([
      'type',
      'warehouseId',
      'targetWarehouseId',
      'supplierId',
      'reference',
      'reason',
      'lines',
      'returnToStock',
      'sourceDocumentId',
    ]),
  ],
  ['document.approve', inputFields(['id'])],
  ['document.post', inputFields(['id'])],
  ['document.cancel', inputFields(['id'])],
  ['document.transfer_receive', inputFields(['id'])],
  [
    'reservation.create',
    inputFields(['warehouseId', 'locationId', 'skuId', 'quantity', 'reference']),
  ],
  ['reservation.release', inputFields(['id'])],
  ['count.create', inputFields(['warehouseId', 'name'])],
  ['count.record', inputFields(['id', 'lines'])],
  ['count.approve', inputFields(['id'])],
  [
    'quality.reclassify',
    inputFields([
      'warehouseId',
      'locationId',
      'skuId',
      'quantity',
      'from',
      'to',
      'reason',
      'serialNumbers',
    ]),
  ],
  ['warranty.create', inputFields(['serialId', 'customerName', 'issue'])],
  ['warranty.transition', inputFields(['id', 'status', 'note'])],
  ['purchaseRequest.create', inputFields(['warehouseId', 'sourceReference', 'note', 'lines'])],
  [
    'purchaseOrder.create',
    inputFields(['warehouseId', 'supplierId', 'reference', 'note', 'lines', 'restockRequestId']),
  ],
  ['purchaseOrder.approve', inputFields(['id'])],
  ['purchaseOrder.cancel', inputFields(['id'])],
  ['purchaseOrder.receive', inputFields(['id', 'lines', 'reference'])],
])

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
  })
  .strict()

export function parseInventoryCommand(payload) {
  const result = inventoryCommandSchema.safeParse(payload)
  if (!result.success) {
    fail(422, 'INVALID_COMMAND', result.error.issues[0]?.message || 'Lệnh kho không hợp lệ.')
  }
  const inputSchema = commandInputSchemas.get(result.data.action)
  if (inputSchema) {
    const inputResult = inputSchema.safeParse(result.data.input)
    if (!inputResult.success)
      fail(422, 'INVALID_INPUT', inputResult.error.issues[0]?.message || 'Lệnh kho không hợp lệ.')
  }
  return result.data
}

export function parseInventoryConfig(input) {
  const result = inventoryConfigSchema.safeParse(input)
  if (!result.success)
    fail(422, 'INVALID_INPUT', result.error.issues[0]?.message || 'Cấu hình kho không hợp lệ.')
  return result.data
}
