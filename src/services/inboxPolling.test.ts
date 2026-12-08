// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApiInboxService } from './inboxService'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('API inbox polling', () => {
  it('returns an unchanged cursor response without decoding it as an inbox snapshot', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ unchanged: true, cursor: 'cursor-1' }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const service = createApiInboxService('https://api.example.test/api/v1')

    const result = await service.poll('cursor-1')

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.test/api/v1/inbox?knownCursor=cursor-1',
      expect.objectContaining({ method: 'GET' }),
    )
    expect(result).toEqual({ unchanged: true, cursor: 'cursor-1' })
  })
})
