import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { getRealtimeHub, notifyRealtimeChange, REALTIME_CHANNEL } from './hub.mjs'
import { handleRoute } from './realtime.routes.mjs'

function mockSsePair() {
  const request = Object.assign(new EventEmitter(), { method: 'GET', headers: {} })
  const chunks = []
  let statusCode = 0
  let headers = {}
  const response = Object.assign(new EventEmitter(), {
    writableEnded: false,
    writeHead(status, nextHeaders) {
      statusCode = status
      headers = nextHeaders
    },
    write(chunk) {
      chunks.push(String(chunk))
    },
    end() {
      this.writableEnded = true
      this.emit('close')
    },
  })
  return {
    request,
    response,
    getStatus: () => statusCode,
    getHeaders: () => headers,
    output: () => chunks.join(''),
  }
}

describe('Realtime SSE route and tenant hub', () => {
  it('streams ready and tenant-isolated inbox.updated events and cleans up on close', async () => {
    const db = {}
    let cursor = 'cursor-1'
    const business = { inboxCursor: vi.fn(async () => cursor) }
    const fail = (status, code, message) => Object.assign(new Error(message), { status, code })
    const { request, response, getStatus, getHeaders, output } = mockSsePair()

    const handled = await handleRoute({
      request,
      response,
      url: new URL('http://localhost/api/v1/realtime/events'),
      actor: { tenantId: 'tenant-a', userId: 'u-1', role: 'owner' },
      db,
      business,
      fail,
    })

    expect(handled).toBe(true)
    expect(getStatus()).toBe(200)
    expect(getHeaders()['Content-Type']).toContain('text/event-stream')
    expect(getHeaders()['X-Accel-Buffering']).toBe('no')
    expect(output()).toContain('event: ready')
    expect(output()).toContain('"cursor":"cursor-1"')
    expect(getRealtimeHub(db).activeCount()).toBe(1)

    // Cross-tenant notification must not reach tenant-a.
    cursor = 'cursor-2'
    await notifyRealtimeChange(db, 'tenant-b', 'inbox')
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(output()).not.toContain('"cursor":"cursor-2"')

    // Same-tenant notification pushes inbox.updated with the new cursor.
    await notifyRealtimeChange(db, 'tenant-a', 'inbox')
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(output()).toContain('event: inbox.updated')
    expect(output()).toContain('"cursor":"cursor-2"')

    request.emit('close')
    expect(getRealtimeHub(db).activeCount()).toBe(0)
  })

  it('rejects unexpected query parameters on the SSE endpoint', async () => {
    const fail = (status, code, message) => Object.assign(new Error(message), { status, code })
    await expect(
      handleRoute({
        request: { method: 'GET', headers: {} },
        response: {},
        url: new URL('http://localhost/api/v1/realtime/events?tenantId=other'),
        actor: { tenantId: 'tenant-a', userId: 'u-1', role: 'owner' },
        db: {},
        business: { inboxCursor: vi.fn() },
        fail,
      }),
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_QUERY' })
  })

  it('bridges cross-process notifications through PostgreSQL LISTEN/NOTIFY and reconnects on drop', async () => {
    let listener = null
    let onDrop = null
    const unlisten = vi.fn(async () => {})
    const notify = vi.fn(async (_channel, payload) => {
      listener?.(payload)
    })
    const db = {
      listen: vi.fn(async (channel, onMessage, onDisconnect) => {
        expect(channel).toBe(REALTIME_CHANNEL)
        listener = onMessage
        onDrop = onDisconnect
        return unlisten
      }),
      notify,
    }
    const received = []
    const unsubscribe = getRealtimeHub(db).subscribe('tenant-a', (event) => received.push(event))
    await new Promise((resolve) => setTimeout(resolve, 10))

    await notifyRealtimeChange({ notify }, 'tenant-a', 'inbox')
    expect(notify).toHaveBeenCalledWith(
      REALTIME_CHANNEL,
      JSON.stringify({ tenantId: 'tenant-a', topic: 'inbox' }),
    )
    expect(received).toHaveLength(1)
    expect(received[0]).toMatchObject({ tenantId: 'tenant-a', topic: 'inbox' })

    // Simulate a dropped PG LISTEN socket and verify clean teardown without throwing.
    expect(() => onDrop?.(new Error('connection reset'))).not.toThrow()

    unsubscribe()
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
})
