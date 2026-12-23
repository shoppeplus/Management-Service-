import { describe, expect, it } from 'vitest'
import { sendOAuthCallbackPage } from './oauth-page.mjs'

function createMockResponse() {
  const result = { status: 0, headers: {}, body: '' }
  return {
    result,
    writeHead(status, headers) {
      result.status = status
      result.headers = headers
    },
    end(body) {
      result.body = String(body ?? '')
    },
  }
}

describe('sendOAuthCallbackPage', () => {
  it('sets a per-request CSP script nonce, denies framing, and avoids wildcard postMessage', () => {
    const first = createMockResponse()
    const second = createMockResponse()

    sendOAuthCallbackPage(first, {
      status: 200,
      title: 'Kết nối <script>alert(1)</script>',
      message: 'Shop "A" & <B>',
      allowedOrigins: ['https://app.example.com', 'javascript:alert(1)'],
      oauthPayload: {
        ok: true,
        provider: 'tiktokshop',
        accountName: '</script><img src=x onerror=alert(1)>',
      },
    })
    sendOAuthCallbackPage(second, {
      status: 200,
      title: 'OK',
      message: 'Done',
      allowedOrigins: ['https://app.example.com'],
      oauthPayload: { ok: true, provider: 'tiktokshop', accountName: 'Shop B' },
    })

    expect(first.result.status).toBe(200)
    expect(first.result.headers['X-Frame-Options']).toBe('DENY')
    expect(first.result.headers['Cache-Control']).toBe('no-store')
    const csp1 = first.result.headers['Content-Security-Policy']
    const csp2 = second.result.headers['Content-Security-Policy']
    expect(csp1).not.toContain("script-src 'unsafe-inline'")
    expect(csp1).toContain("frame-ancestors 'none'")
    const nonceMatch1 = csp1.match(/script-src 'nonce-([^']+)'/)
    const nonceMatch2 = csp2.match(/script-src 'nonce-([^']+)'/)
    expect(nonceMatch1?.[1]).toBeTruthy()
    expect(nonceMatch2?.[1]).toBeTruthy()
    expect(nonceMatch1?.[1]).not.toBe(nonceMatch2?.[1])

    expect(first.result.body).toContain(`<script nonce="${nonceMatch1?.[1]}">`)
    expect(first.result.body).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(first.result.body).toContain('Shop &quot;A&quot; &amp; &lt;B&gt;')
    expect(first.result.body).toContain('\\u003c/script\\u003e')
    expect(first.result.body).not.toContain('javascript:alert(1)')
    expect(first.result.body).not.toContain("postMessage(payload, '*')")
  })

  it('omits script block when oauthPayload is null', () => {
    const mock = createMockResponse()
    sendOAuthCallbackPage(mock, {
      status: 400,
      title: 'Lỗi',
      message: 'Thiếu mã xác thực',
    })

    expect(mock.result.status).toBe(400)
    expect(mock.result.body).not.toContain('<script')
  })
})
