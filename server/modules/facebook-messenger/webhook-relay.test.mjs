import { createHmac } from 'node:crypto'
import { Readable } from 'node:stream'
import { describe, expect, it, vi } from 'vitest'
import { createFacebookWebhookHandler } from './webhook-handler.mjs'
import { parseRelayUrls, RELAY_HEADER } from './webhook-relay.mjs'

describe('Facebook webhook relay and healthcheck', () => {
  it('accepts only safe HTTPS relay URLs and caps duplicates/count', () => {
    const parsed = parseRelayUrls(
      [
        'https://dev-1.ngrok-free.dev/webhooks/facebook',
        'http://insecure.example.com/webhooks/facebook',
        'https://user:pass@secret.example.com/webhooks/facebook',
        'https://dev-1.ngrok-free.dev/webhooks/facebook',
        'https://dev-2.ngrok-free.dev/webhooks/facebook',
        'invalid-url',
      ].join(', '),
    )
    expect(parsed).toEqual([
      'https://dev-1.ngrok-free.dev/webhooks/facebook',
      'https://dev-2.ngrok-free.dev/webhooks/facebook',
    ])
  })

  it('serves GET /health for container healthchecks', async () => {
    const handler = createFacebookWebhookHandler({
      facebook: {},
      appSecret: 'secret',
      verifyToken: 'verify',
    })
    const response = { writeHead: vi.fn(), end: vi.fn() }
    await handler({ url: '/health', method: 'GET' }, response)
    expect(response.writeHead.mock.calls[0][0]).toBe(200)
    expect(JSON.parse(response.end.mock.calls[0][0])).toEqual({
      status: 'ok',
      service: 'facebook-webhook',
    })
  })

  it('relays verified webhooks with original signature and prevents relay loops', async () => {
    const secret = 'fb-secret'
    const payload = JSON.stringify({ object: 'page', entry: [] })
    const signature = `sha256=${createHmac('sha256', secret).update(payload).digest('hex')}`
    const relayFetch = vi.fn().mockRejectedValueOnce(new Error('offline dev tunnel'))
    const handler = createFacebookWebhookHandler({
      facebook: { verifyWebhookSignature: () => true },
      appSecret: secret,
      verifyToken: 'verify',
      relayUrls: ['https://dev.ngrok-free.dev/webhooks/facebook'],
      relayFetch,
    })

    const send = async (extraHeaders = {}) => {
      const req = Object.assign(Readable.from([Buffer.from(payload)]), {
        url: '/webhooks/facebook',
        method: 'POST',
        headers: { 'x-hub-signature-256': signature, ...extraHeaders },
      })
      const response = {
        writeHead: vi.fn(),
        end: vi.fn(),
        headersSent: false,
        writableEnded: false,
      }
      await handler(req, response)
      return response.writeHead.mock.calls[0][0]
    }

    // Even when the dev tunnel is offline, primary webhook stays 200.
    expect(await send()).toBe(200)
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(relayFetch).toHaveBeenCalledTimes(1)
    expect(relayFetch.mock.calls[0][0]).toBe('https://dev.ngrok-free.dev/webhooks/facebook')
    expect(relayFetch.mock.calls[0][1].headers).toMatchObject({
      'X-Hub-Signature-256': signature,
      'X-SmartSales-Webhook-Relay': '1',
    })

    // Relayed requests carrying the anti-loop header must never relay again.
    expect(await send({ [RELAY_HEADER]: '1' })).toBe(200)
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(relayFetch).toHaveBeenCalledTimes(1)
  })
})
