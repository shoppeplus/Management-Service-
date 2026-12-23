// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { AUTH_SESSION_EXPIRED_EVENT } from './authSession'
import { catalogRequest } from './catalogApi'
import { loadMarketplaceReconciliation } from './marketplaceInventory'
import { employeeOverviewService } from '../modules/employee-overview/service'

vi.mock('./inboxService', () => ({ APP_MODE: 'live' }))
afterEach(() => vi.unstubAllGlobals())

it.each([
  ['catalog', () => catalogRequest('products')],
  ['marketplace', loadMarketplaceReconciliation],
  ['overview', () => employeeOverviewService.getOverview('general', 'week', '2026-12-14')],
] as const)('signals expired sessions only for HTTP 401 in %s', async (_, request) => {
  const expired = vi.fn()
  window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, expired)
  try {
    for (const status of [403, 401]) {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('invalid body', { status })),
      )
      await expect(request()).rejects.toThrow()
      expect(expired).toHaveBeenCalledTimes(status === 401 ? 1 : 0)
    }
  } finally {
    window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, expired)
  }
})
