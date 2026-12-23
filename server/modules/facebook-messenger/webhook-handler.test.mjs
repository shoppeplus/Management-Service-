import { describe, expect, it, vi } from 'vitest'
import { createFacebookWebhookHandler } from './webhook-handler.mjs'

const callback = '/api/v1/integrations/settings/facebook/callback'

const setup = () => {
  const completeOAuthCallback = vi.fn(async () => ({ openerOrigin: 'http://localhost:5173' }))
  const handler = createFacebookWebhookHandler({
    facebook: { completeOAuthCallback },
    verifyToken: 'test-verification',
  })
  const request = async (url, method = 'GET') => {
    const response = { writeHead: vi.fn(), end: vi.fn() }
    await handler({ url, method }, response)
    return { status: response.writeHead.mock.calls[0][0], body: response.end.mock.calls[0][0] }
  }
  return { request, completeOAuthCallback }
}

describe('Facebook public tunnel', () => {
  it('completes the OAuth popup through the same callback service', async () => {
    const { request, completeOAuthCallback } = setup()
    const result = await request(`${callback}?state=one-time&code=private-code`)
    expect(completeOAuthCallback).toHaveBeenCalledWith({ state: 'one-time', code: 'private-code' })
    expect(result.status).toBe(200)
    expect(result.body).toContain('SMARTSALES_FACEBOOK_OAUTH_CALLBACK')
    expect(result.body).toContain('http://localhost:5173')
    expect(result.body).not.toContain('private-code')
  })

  it('rejects duplicate state and keeps authenticated routes private', async () => {
    const { request, completeOAuthCallback } = setup()
    expect((await request(`${callback}?state=a&state=b`)).status).toBe(400)
    expect((await request(callback, 'POST')).status).toBe(404)
    expect((await request('/api/v1/integrations/settings/facebook/pages')).status).toBe(404)
    expect(completeOAuthCallback).not.toHaveBeenCalled()
  })

  it('still answers the webhook challenge', async () => {
    const { request } = setup()
    const url = '/webhooks/facebook?hub.mode=subscribe&hub.challenge=abc'
    expect((await request(url)).status).toBe(403)
    expect(await request(`${url}&hub.verify_token=test-verification`)).toEqual({
      status: 200,
      body: 'abc',
    })
  })

  it('fails closed with 202/503 if pageForWebhook reports AMBIGUOUS_WEBHOOK_TENANT', async () => {
    const { Readable } = await import('node:stream')
    const handler = createFacebookWebhookHandler({
      facebook: {
        verifyWebhookSignature: () => true,
        pageForWebhook: () => {
          throw Object.assign(new Error('Ambiguous tenant'), { code: 'AMBIGUOUS_WEBHOOK_TENANT' })
        },
      },
      appSecret: 'secret',
      verifyToken: 'test-verification',
    })
    const post = async (payload) => {
      const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(payload))]), {
        url: '/webhooks/facebook',
        method: 'POST',
        headers: { 'x-hub-signature-256': 'sha256=ok' },
      })
      const response = {
        writeHead: vi.fn(),
        end: vi.fn(),
        headersSent: false,
        writableEnded: false,
      }
      await handler(req, response)
      return { status: response.writeHead.mock.calls[0][0], body: response.end.mock.calls[0][0] }
    }
    expect(await post({ object: 'page', entry: [{ id: '123456789012345' }] })).toEqual({
      status: 202,
      body: 'EVENT_RECEIVED_WITH_IGNORED_ENTRIES',
    })
    const retry = await post({
      object: 'page',
      entry: [
        {
          id: '123456789012345',
          messaging: [
            {
              sender: { id: '12' },
              recipient: { id: '123456789012345' },
              timestamp: 1700000000000,
              message: { mid: 'retry-1', text: 'Sample' },
            },
          ],
        },
      ],
    })
    expect(retry.status).toBe(503)
    expect(retry.body).not.toContain('Sample')
  })
})
