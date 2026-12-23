import { z } from 'zod'
import type { WarrantyAgingResponse } from './inventory'

const count = z.int().nonnegative()
const text = z.string()
export const warrantyAgingResponse = z.object({
  items: z.array(
    z.object({
      itemType: z.enum(['lot', 'serial']),
      lotId: text.nullable(),
      serialId: text.nullable(),
      serialNumber: text.nullable(),
      skuId: text,
      sku: text,
      name: text,
      category: text,
      subCategory: text,
      warehouseId: text,
      warehouseName: text,
      locationId: text,
      locationName: text,
      receivedAt: text,
      isEstimatedDate: z.boolean(),
      warrantyMonths: count.nullable(),
      warrantyEndsAt: text,
      daysRemaining: z.int(),
      percentRemaining: z.number(),
      quantityRemaining: count,
      totalSkuOnHand: count,
      level: z.enum(['expired', 'critical', 'warning', 'ok']),
    }),
  ),
  summary: z.object({
    expiredLotCount: count,
    criticalLotCount: count,
    warningLotCount: count,
    expiredUnits: count,
    criticalUnits: count,
    warningUnits: count,
    badgeCount: count,
  }),
}) satisfies z.ZodType<WarrantyAgingResponse>
