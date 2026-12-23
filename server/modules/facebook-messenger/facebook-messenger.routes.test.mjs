import { afterEach, describe, expect, it, vi } from 'vitest'
import { createFacebookGraphApi } from './graph-api.mjs'
import { handleRoute } from './facebook-messenger.routes.mjs'

afterEach(() => {
  vi.unstubAllEnvs()
})

const createContext = (path, method, facebookMessenger) => {
  const response = { writeHead: vi.fn(), end: vi.fn() }
  const sent = vi.fn()
  const fail = (status, code, message) => Object.assign(new Error(message), { status, code })
  return {
    response,
    sent,
    context: {
      request: { method, headers: { origin: 'https://app.example' } },
      url: new URL(`https://app.example${path}`),
      actor: { tenantId: 'tenant-1', userId: 'user-1', role: 'owner' },
      db: {},
      facebookMessenger,
      response,
      send: sent,
      fail,
    },
  }
}

describe('Facebook Messenger routes', () => {
  it('starts Facebook OAuth using the authenticated actor', async () => {
    const facebookMessenger = {
      beginOAuth: vi.fn(() => ({
        authorizationUrl: 'https://www.facebook.com/v27.0/dialog/oauth?state=opaque',
        callbackOrigin: 'https://api.example',
        openerOrigin: 'https://app.example',
      })),
    }
    const { context, sent } = createContext(
      '/api/v1/integrations/settings/facebook/authorize',
      'POST',
      facebookMessenger,
    )

    await expect(handleRoute(context)).resolves.toBe(true)
    expect(facebookMessenger.beginOAuth).toHaveBeenCalledWith(context.actor, 'https://app.example')
    expect(sent).toHaveBeenCalledWith(200, {
      authorizationUrl: 'https://www.facebook.com/v27.0/dialog/oauth?state=opaque',
      callbackOrigin: 'https://api.example',
      openerOrigin: 'https://app.example',
    })
  })

  it('lists connected pages through the Facebook service', async () => {
    const pages = [{ pageId: '123', accountName: 'Shop Page' }]
    const facebookMessenger = { listPages: vi.fn(() => pages) }
    const { context, sent } = createContext(
      '/api/v1/integrations/settings/facebook/pages',
      'GET',
      facebookMessenger,
    )

    await expect(handleRoute(context)).resolves.toBe(true)
    expect(facebookMessenger.listPages).toHaveBeenCalledWith(context.actor)
    expect(sent).toHaveBeenCalledWith(200, pages)
  })

  it('completes OAuth in a popup and posts only to the trusted UI origin', async () => {
    const facebookMessenger = {
      completeOAuthCallback: vi.fn().mockResolvedValue({
        pages: [],
        openerOrigin: 'https://app.example',
      }),
    }
    const { context, response } = createContext(
      '/api/v1/integrations/settings/facebook/callback?state=valid-state&code=oauth-code',
      'GET',
      facebookMessenger,
    )
    context.actor = null

    await expect(handleRoute(context)).resolves.toBe(true)
    expect(facebookMessenger.completeOAuthCallback).toHaveBeenCalledWith({
      state: 'valid-state',
      code: 'oauth-code',
    })
    expect(response.writeHead).toHaveBeenCalledWith(
      200,
      expect.objectContaining({
        'Content-Security-Policy': expect.stringContaining("frame-ancestors 'none'"),
        'Referrer-Policy': 'no-referrer',
      }),
    )
    expect(response.end).toHaveBeenCalledWith(expect.stringContaining('window.opener.postMessage'))
    expect(response.end).toHaveBeenCalledWith(expect.stringContaining('"https://app.example"'))
  })

  it('escapes OAuth errors before embedding them in the popup page', async () => {
    const failure = Object.assign(new Error('</script><img src=x>'), {
      status: 422,
      code: 'FACEBOOK_NO_PAGES',
      openerOrigin: 'https://app.example',
    })
    const facebookMessenger = { completeOAuthCallback: vi.fn().mockRejectedValue(failure) }
    const { context, response } = createContext(
      '/api/v1/integrations/settings/facebook/callback?state=valid-state&code=oauth-code',
      'GET',
      facebookMessenger,
    )
    context.actor = null

    await expect(handleRoute(context)).resolves.toBe(true)
    const html = response.end.mock.calls[0][0]
    expect(html).toContain('\\u003c/script\\u003e')
    expect(html).not.toContain('</script><img')
  })

  it('does not consume duplicate OAuth callback parameters', async () => {
    const facebookMessenger = { completeOAuthCallback: vi.fn() }
    const { context, response } = createContext(
      '/api/v1/integrations/settings/facebook/callback?state=one&state=two',
      'GET',
      facebookMessenger,
    )
    context.actor = null

    await expect(handleRoute(context)).resolves.toBe(true)
    expect(facebookMessenger.completeOAuthCallback).not.toHaveBeenCalled()
    const html = response.end.mock.calls[0][0]
    expect(html).toContain('Phản hồi OAuth Facebook không hợp lệ.')
    expect(html).not.toContain('window.opener.postMessage')
  })

  it('ignores paths outside the Facebook integration', async () => {
    const facebookMessenger = { beginOAuth: vi.fn() }
    const { context } = createContext(
      '/api/v1/integrations/settings/tiktok/authorize',
      'POST',
      facebookMessenger,
    )

    await expect(handleRoute(context)).resolves.toBe(false)
    expect(facebookMessenger.beginOAuth).not.toHaveBeenCalled()
  })

  it('distinguishes Meta 24-hour messaging window expiry (10/2018278) from Page permission errors', async () => {
    const graphApi = createFacebookGraphApi({
      db: {},
      repository: {},
      vault: {},
      appId: 'app-1',
      appSecret: 'secret-1',
      graphVersion: 'v27.0',
      fetchImpl: vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          error: {
            code: 10,
            error_subcode: 2018278,
            message: '(#10) This message is sent outside of allowed window.',
          },
        }),
      }),
      now: () => new Date('2026-12-15T05:36:00.000Z'),
    })

    await expect(
      graphApi.requestGraph('12345/messages', 'token', { method: 'POST', body: {} }),
    ).rejects.toMatchObject({
      status: 422,
      code: 'FACEBOOK_API_FAILED',
      message: expect.stringContaining('24 giờ'),
    })
  })
})
