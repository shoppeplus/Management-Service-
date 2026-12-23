import { it, expect, vi } from 'vitest'
import { createInventoryService } from '../../services/inventory'

it('rejects malformed warranty counts rather than showing zero alerts', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({
        items: [],
        summary: {
          expiredLotCount: 0,
          criticalLotCount: 0,
          warningLotCount: 0,
          expiredUnits: 0,
          criticalUnits: 0,
          warningUnits: 0,
          badgeCount: '0',
        },
      }),
    ),
  )
  try {
    await expect(createInventoryService().warrantyAging()).rejects.toMatchObject({
      code: 'INVALID_WARRANTY_AGING',
    })
  } finally {
    vi.unstubAllGlobals()
  }
})
