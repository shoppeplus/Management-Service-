import { describe, expect, it, vi } from 'vitest'
import { handleRoute } from './health.routes.mjs'

describe('health.routes', () => {
  it('responds 200 ok on GET /api/v1/modules/health', () => {
    const send = vi.fn()
    const handled = handleRoute({
      request: { method: 'GET' },
      url: new URL('http://inventory.local/api/v1/modules/health'),
      send,
    })

    expect(handled).toBe(true)
    expect(send).toHaveBeenCalledWith(200, { status: 'ok', loader: 'auto-discovered' })
  })

  it('ignores non-matching paths and methods', () => {
    const send = vi.fn()
    expect(
      handleRoute({
        request: { method: 'POST' },
        url: new URL('http://inventory.local/api/v1/modules/health'),
        send,
      }),
    ).toBe(false)
    expect(
      handleRoute({
        request: { method: 'GET' },
        url: new URL('http://inventory.local/api/v1/other'),
        send,
      }),
    ).toBe(false)
    expect(send).not.toHaveBeenCalled()
  })
})
