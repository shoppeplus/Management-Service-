// @vitest-environment node
import { once } from 'node:events'
import { createServer } from 'node:http'
import { expect, it } from 'vitest'
import { monitor } from './staging-monitor.mjs'

it('records HTTP failures, slow requests and disconnects without leaking credentials or user text', async () => {
  const events = []
  let now = 0
  const server = createServer((req, res) => {
    now += 16000
    if (req.url.includes('/abort')) return res.destroy()
    res.writeHead(403)
    res.end('secret-response')
  })
  server.prependListener(
    'request',
    monitor(
      (row) => events.push(row),
      () => now,
    ),
  )
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const base = 'http://127.0.0.1:' + server.address().port + '/api/v1/'
    const response = await fetch(base + 'inventory/workspace?view=orders&search=secret-query', {
      method: 'POST',
      body: 'secret-body',
      headers: { cookie: 'session=secret-token', 'x-request-id': 'secret-id' },
    })
    await response.text()
    expect(events[0]).toMatchObject({
      id: response.headers.get('x-request-id'),
      method: 'POST',
      route: 'inventory/workspace',
      view: 'orders',
      status: 403,
      ms: 16000,
      slow: true,
    })
    await expect(fetch(base + 'abort/secret-id')).rejects.toThrow()
    await expect.poll(() => events.length).toBe(2)
    expect(events[1]).toMatchObject({ status: 0, route: 'other' })
    expect(JSON.stringify(events)).not.toContain('secret')
  } finally {
    server.close()
  }
})
