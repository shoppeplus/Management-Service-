import { createServer } from 'node:http'
import { timingSafeEqual } from 'node:crypto'
import { resolve } from 'node:path'
import { openDatabase } from './database.mjs'
import { importFacebookMessengerMessages } from './modules/facebook-messenger/inbox.mjs'
import { createFacebookMessenger } from './modules/facebook-messenger/service.mjs'

const port = Number(process.env.FACEBOOK_WEBHOOK_PORT || 3003)
const host = process.env.FACEBOOK_WEBHOOK_HOST || '127.0.0.1'
const verifyToken = process.env.FACEBOOK_WEBHOOK_VERIFY_TOKEN || ''
const appSecret = process.env.FACEBOOK_APP_SECRET || ''
const dbPath = resolve(process.env.INVENTORY_DB_PATH || 'var/inventory.sqlite')

if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('FACEBOOK_WEBHOOK_PORT không hợp lệ.')
if (!verifyToken || !appSecret)
  throw new Error('Cần cấu hình FACEBOOK_WEBHOOK_VERIFY_TOKEN và FACEBOOK_APP_SECRET.')

const db = openDatabase(dbPath)
const facebook = createFacebookMessenger(db, { appSecret })
const respond = (response, status, body, contentType = 'text/plain; charset=utf-8') => {
  response.writeHead(status, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  response.end(body)
}
const tokenMatches = (candidate) => {
  if (typeof candidate !== 'string') return false
  const expected = Buffer.from(verifyToken)
  const actual = Buffer.from(candidate)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}
const readRawBody = (request, maxBytes = 1024 * 1024) =>
  new Promise((resolveBody, rejectBody) => {
    const chunks = []
    let length = 0
    request.on('data', (chunk) => {
      length += chunk.length
      if (length > maxBytes) {
        rejectBody(new Error('BODY_TOO_LARGE'))
        request.destroy()
        return
      }
      chunks.push(chunk)
    })
    request.on('end', () => resolveBody(Buffer.concat(chunks)))
    request.on('error', rejectBody)
  })
const normaliseEvent = (pageId, event) => {
  const message = event?.message
  if (!message || typeof message.mid !== 'string') return null
  const senderId = String(event?.sender?.id ?? '')
  const recipientId = String(event?.recipient?.id ?? '')
  const outgoing = senderId === pageId || message.is_echo === true
  const participantId = outgoing ? recipientId : senderId
  if (!/^\d{1,30}$/.test(participantId) || participantId === pageId) return null
  const attachmentText =
    Array.isArray(message.attachments) && message.attachments.length
      ? message.attachments
          .map((attachment) => {
            const type =
              typeof attachment?.type === 'string' ? attachment.type.toLowerCase() : 'file'
            return `[${type} attachment]`
          })
          .join(' ')
      : ''
  const text =
    typeof message.text === 'string' && message.text.trim()
      ? message.text.trim()
      : attachmentText
  const timestamp = Number(event.timestamp)
  if (!text || !Number.isFinite(timestamp) || timestamp <= 0) return null
  return {
    participantId,
    participantName: '',
    messageId: message.mid,
    text: text.slice(0, 10000),
    sentAt: new Date(timestamp).toISOString(),
    direction: outgoing ? 'outgoing' : 'incoming',
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || '/', 'http://localhost')
  if (url.pathname !== '/webhooks/facebook') {
    respond(response, 404, 'Not found')
    return
  }
  if (request.method === 'GET') {
    const mode = url.searchParams.get('hub.mode')
    const challenge = url.searchParams.get('hub.challenge')
    const token = url.searchParams.get('hub.verify_token')
    if (mode === 'subscribe' && challenge && tokenMatches(token)) {
      respond(response, 200, challenge)
      return
    }
    respond(response, 403, 'Forbidden')
    return
  }
  if (request.method !== 'POST') {
    respond(response, 405, 'Method not allowed')
    return
  }

  let rawBody
  try {
    rawBody = await readRawBody(request)
  } catch (error) {
    respond(response, error.message === 'BODY_TOO_LARGE' ? 413 : 400, 'Invalid request')
    return
  }
  if (!facebook.verifyWebhookSignature(rawBody, request.headers['x-hub-signature-256'], appSecret)) {
    respond(response, 401, 'Invalid signature')
    return
  }

  let payload
  try {
    payload = JSON.parse(rawBody.toString('utf8'))
  } catch {
    respond(response, 400, 'Invalid JSON')
    return
  }
  if (payload?.object !== 'page' || !Array.isArray(payload.entry)) {
    respond(response, 400, 'Invalid webhook payload')
    return
  }

  try {
    for (const entry of payload.entry) {
      if (typeof entry?.id !== 'string' || !/^\d{1,30}$/.test(entry.id)) continue
      const page = facebook.pageForWebhook(entry.id)
      if (!page) continue
      const events = Array.isArray(entry.messaging) ? entry.messaging : []
      const messages = events.map((event) => normaliseEvent(page.pageId, event)).filter(Boolean)
      if (messages.length)
        importFacebookMessengerMessages(db, {
          ...page,
          messages,
        })
    }
  } catch (error) {
    console.error('Facebook webhook processing failed:', error?.code || 'UNKNOWN')
    respond(response, 500, 'Temporary processing failure')
    return
  }
  respond(response, 200, 'EVENT_RECEIVED')
})

server.listen(port, host, () => {
  console.log(`Facebook Messenger webhook: http://${host}:${port}/webhooks/facebook`)
})

const stop = () => {
  server.close(() => {
    db.close()
    process.exit(0)
  })
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
