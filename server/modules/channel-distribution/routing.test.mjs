import { it, expect, vi } from 'vitest'
import { createChannelDistributionService } from './service.mjs'
import { handleRoute } from './channel-distribution.routes.mjs'
vi.mock('./service.mjs', () => ({ createChannelDistributionService: vi.fn() }))
it('skips the distribution factory on unrelated paths and methods', async () => {
  for (const pathname of [
    '/api/v1/other',
    '/api/v1/channel-distributionX',
    '/api/v1/channel-distribution/connections/a',
    '/api/v1/channel-distribution/invalid',
  ])
    expect(await handleRoute({ request: { method: 'GET' }, url: { pathname } })).toBe(false)
  expect(createChannelDistributionService).not.toHaveBeenCalled()
})
