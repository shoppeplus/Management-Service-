import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { openDatabaseAsync } from './database.mjs'
import { createFacebookMessenger } from './modules/facebook-messenger/service.mjs'
import { createFacebookWebhookHandler } from './modules/facebook-messenger/webhook-handler.mjs'
import { parseRelayUrls } from './modules/facebook-messenger/webhook-relay.mjs'

const port = Number(process.env.FACEBOOK_WEBHOOK_PORT || 3003)
const host = process.env.FACEBOOK_WEBHOOK_HOST || '127.0.0.1'
const verifyToken = process.env.FACEBOOK_WEBHOOK_VERIFY_TOKEN || ''
const appSecret = process.env.FACEBOOK_APP_SECRET || ''
const relayUrls = parseRelayUrls(process.env.FACEBOOK_WEBHOOK_RELAY_URLS)
const dbPath = resolve(process.env.INVENTORY_DB_PATH || 'var/inventory.sqlite')

if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('FACEBOOK_WEBHOOK_PORT không hợp lệ.')
if (!verifyToken || !appSecret)
  throw new Error('Cần cấu hình FACEBOOK_WEBHOOK_VERIFY_TOKEN và FACEBOOK_APP_SECRET.')

const db = await openDatabaseAsync(dbPath)
const facebook = createFacebookMessenger(db, { appSecret })
const server = createServer(
  createFacebookWebhookHandler({ db, facebook, appSecret, verifyToken, relayUrls }),
)
server.on('clientError', (_error, socket) => {
  console.warn('Facebook webhook request rejected: MALFORMED_REQUEST')
  if (socket.writable)
    socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
})

server.listen(port, host, () => {
  console.log(`Facebook Messenger webhook: http://${host}:${port}/webhooks/facebook`)
})

const stop = () => {
  server.close(async () => {
    await db.close()
    process.exit(0)
  })
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
