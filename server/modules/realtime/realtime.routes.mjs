import { z } from 'zod'
import { getRealtimeHub } from './hub.mjs'

const streamPath = '/api/v1/realtime/events'
const emptyQuery = z.strictObject({})
const defaultAllowedOrigins = [
  'http://127.0.0.1:5173',
  'http://localhost:5173',
  'http://127.0.0.1:5174',
  'http://localhost:5174',
]

function configuredOrigins() {
  const raw = process.env.INVENTORY_ALLOWED_ORIGINS
  if (!raw) return defaultAllowedOrigins
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

function formatEvent(name, data) {
  return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`
}

export async function handleRoute({ request, response, url, actor, db, business, fail }) {
  if (url.pathname !== streamPath) return false
  if (request.method !== 'GET') return false
  const parsed = emptyQuery.safeParse(Object.fromEntries(url.searchParams))
  if (!parsed.success) throw fail(400, 'INVALID_QUERY', 'Tham số truy vấn realtime không hợp lệ.')
  if (!business?.inboxCursor)
    throw fail(503, 'REALTIME_UNAVAILABLE', 'Dịch vụ realtime chưa sẵn sàng.')

  let lastCursor = await business.inboxCursor(actor)
  const origin = request.headers?.origin
  const cors =
    origin && configuredOrigins().includes(origin)
      ? {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Credentials': 'true',
          Vary: 'Origin',
        }
      : {}

  response.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-store, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
    'X-Content-Type-Options': 'nosniff',
    ...cors,
  })
  response.flushHeaders?.()
  response.write(formatEvent('ready', { cursor: lastCursor, at: new Date().toISOString() }))

  let closed = false
  let checking = false
  let queuedTopic = null

  const pushIfChanged = async (topic) => {
    if (closed) return
    if (checking) {
      queuedTopic = topic
      return
    }
    checking = true
    try {
      const nextCursor = await business.inboxCursor(actor)
      if (!closed && nextCursor !== lastCursor) {
        lastCursor = nextCursor
        response.write(
          formatEvent('inbox.updated', {
            cursor: nextCursor,
            topic,
            at: new Date().toISOString(),
          }),
        )
      }
    } catch {
      // Transient DB check failure; client will resync on next event or reconnect.
    } finally {
      checking = false
      if (queuedTopic && !closed) {
        const nextTopic = queuedTopic
        queuedTopic = null
        void pushIfChanged(nextTopic)
      }
    }
  }

  const hub = getRealtimeHub(db)
  const unsubscribe = hub.subscribe(actor.tenantId, (event) => {
    void pushIfChanged(event.topic || 'inbox')
  })

  const keepalive = setInterval(() => {
    if (closed || response.writableEnded) return
    try {
      response.write(': keepalive\n\n')
    } catch {
      cleanup()
    }
  }, 25000)
  keepalive.unref?.()

  const cleanup = () => {
    if (closed) return
    closed = true
    clearInterval(keepalive)
    unsubscribe()
    if (!response.writableEnded) response.end()
  }

  request.on?.('close', cleanup)
  response.on?.('close', cleanup)
  return true
}
