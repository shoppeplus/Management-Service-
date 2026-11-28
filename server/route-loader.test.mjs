import { describe, expect, it } from 'vitest'
import { loadModuleRoutes } from './route-loader.mjs'

describe('backend auto route loader', () => {
  it('auto-discovers *.routes.mjs inside server/modules/*', async () => {
    const routes = await loadModuleRoutes()
    const health = routes.find((r) => r.module === 'health' && r.file === 'health.routes.mjs')
    expect(health).toBeDefined()

    let status = 0
    let payload = null
    const handled = await health.handleRoute({
      request: { method: 'GET' },
      url: new URL('http://localhost/api/v1/modules/health'),
      send: (s, data) => {
        status = s
        payload = data
      },
    })
    expect(handled).toBe(true)
    expect(status).toBe(200)
    expect(payload).toEqual({ status: 'ok', loader: 'auto-discovered' })
  })
})
