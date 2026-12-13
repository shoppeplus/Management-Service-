import { z } from 'zod'
export const bundleComponents = z
  .array(
    z.strictObject({
      componentSkuId: z.string().trim().min(1).max(200),
      quantity: z.int().positive(),
    }),
  )
  .refine(
    (items) => new Set(items.map((item) => item.componentSkuId)).size === items.length,
    'SKU thành phần bị lặp.',
  )
