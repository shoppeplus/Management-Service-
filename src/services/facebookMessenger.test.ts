import { describe, expect, it, vi } from 'vitest'
import { AUTH_SESSION_EXPIRED_EVENT } from './authSession'
import { createFacebookMessengerService } from './facebookMessenger'

const createService = (body: unknown, status = 200) => {
  const calls: { url: string; init?: RequestInit }[] = []
  const fetchImpl: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), init })
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  return {
    calls,
    service: createFacebookMessengerService({
      baseUrl: 'https://api.example/api/v1',
      fetchImpl,
    }),
  }
}

describe('Facebook Messenger API service', () => {
  it.each([
    [401, 'UNAUTHENTICATED', 1],
    [502, 'UNAUTHENTICATED', 1],
    [401, 'FACEBOOK_REAUTH_REQUIRED', 0],
    [502, 'FACEBOOK_API_FAILED', 0],
  ] as const)('handles disconnect HTTP %i / %s', async (status, code, count) => {
    const expired = vi.fn()
    const target = new EventTarget()
    target.addEventListener(AUTH_SESSION_EXPIRED_EVENT, expired)
    vi.stubGlobal('window', target)
    try {
      const { service } = createService({ error: { code, message: 'Rejected' } }, status)
      await expect(service.disconnectPage('123')).rejects.toThrow('Rejected')
      expect(expired).toHaveBeenCalledTimes(count)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('starts OAuth with a validated Facebook URL and callback origin', async () => {
    const { calls, service } = createService({
      authorizationUrl: 'https://www.facebook.com/v27.0/dialog/oauth?state=opaque',
      callbackOrigin: 'https://api.example',
      openerOrigin: 'https://app.example',
    })

    await expect(service.beginOAuth()).resolves.toEqual({
      authorizationUrl: 'https://www.facebook.com/v27.0/dialog/oauth?state=opaque',
      callbackOrigin: 'https://api.example',
      openerOrigin: 'https://app.example',
    })
    expect(calls[0].url).toBe('https://api.example/api/v1/integrations/settings/facebook/authorize')
    expect(calls[0].init).toMatchObject({ method: 'POST', credentials: 'include' })
  })

  it('rejects authorization URLs outside Facebook HTTPS origin', async () => {
    const { service } = createService({
      authorizationUrl: 'https://attacker.example/oauth',
      callbackOrigin: 'https://api.example',
      openerOrigin: 'https://app.example',
    })

    await expect(service.beginOAuth()).rejects.toThrow('không hợp lệ')
  })

  it('validates the page list returned by the API', async () => {
    const page = {
      pageId: '123456',
      accountName: 'Shop Page',
      webhookSubscribed: true,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    }
    const { service } = createService([page])

    await expect(service.listPages()).resolves.toEqual([page])
  })

  it('posts a page sync and returns its validated import count', async () => {
    const { calls, service } = createService({ pageId: '123456', importedMessages: 4 })

    await expect(service.syncPage('123456')).resolves.toBe(4)
    expect(calls[0].url).toBe(
      'https://api.example/api/v1/integrations/settings/facebook/pages/123456/sync',
    )
    expect(calls[0].init).toMatchObject({ method: 'POST', credentials: 'include' })
  })

  it('rejects malformed page IDs before making a request', async () => {
    const { calls, service } = createService({ pageId: 'invalid', importedMessages: 0 })

    await expect(service.syncPage('invalid')).rejects.toThrow('ID không hợp lệ')
    expect(calls).toHaveLength(0)
  })

  it('deletes a page and validates the remaining page list', async () => {
    const { calls, service } = createService([])

    await expect(service.disconnectPage('123456')).resolves.toEqual([])
    expect(calls[0].init).toMatchObject({ method: 'DELETE', credentials: 'include' })
  })
})
