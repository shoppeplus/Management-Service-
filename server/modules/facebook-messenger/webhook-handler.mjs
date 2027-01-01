import { pageWebhook } from './schema.mjs'
import { createHash, timingSafeEqual } from 'node:crypto'
import { notifyRealtimeChange } from '../realtime/service.mjs'
import { fail } from './crypto-vault.mjs'
import { handleRoute } from './facebook-messenger.routes.mjs'
import { importFacebookMessengerMessages } from './inbox.mjs'
import { RELAY_HEADER, relayFacebookWebhook } from './webhook-relay.mjs'

const respond = (response, status, body, contentType = 'text/plain; charset=utf-8') => {
  response.writeHead(status, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  response.end(body)
}

const readRawBody = (request, maxBytes) =>
  new Promise((resolveBody, rejectBody) => {
    const chunks = []
    let length = 0
    let settled = false
    request.on('data', (chunk) => {
      if (settled) return
      length += chunk.length
      if (length > maxBytes) {
        settled = true
        rejectBody(new Error('BODY_TOO_LARGE'))
        return
      }
      chunks.push(chunk)
    })
    request.on('end', () => {
      if (!settled) resolveBody(Buffer.concat(chunks))
    })
    request.on('error', (error) => {
      if (!settled) rejectBody(error)
    })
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
    typeof message.text === 'string' && message.text.trim() ? message.text.trim() : attachmentText
  const timestamp = Number(event.timestamp)
  if (!text || !Number.isFinite(timestamp) || timestamp <= 0) return null
  return {
    participantId,
    participantName: '',
    messageId: message.mid,
    metadata: senderId === pageId && message.is_echo === true ? message.metadata : undefined,
    text: text.slice(0, 10000),
    sentAt: new Date(timestamp).toISOString(),
    direction: outgoing ? 'outgoing' : 'incoming',
  }
}

export function createFacebookWebhookHandler({
  db,
  facebook,
  appSecret,
  verifyToken,
  maxBytes = 1024 * 1024,
  relayUrls = [],
  relayFetch = globalThis.fetch,
}) {
  const tokenMatches = (candidate) => {
    if (typeof candidate !== 'string') return false
    const expected = Buffer.from(verifyToken)
    const actual = Buffer.from(candidate)
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  }

  return async (request, response) => {
    try {
      let url
      try {
        url = new URL(request.url || '/', 'http://localhost')
      } catch {
        respond(response, 400, 'Invalid request')
        return
      }
      if (request.method === 'GET' && url.pathname === '/health') {
        respond(
          response,
          200,
          JSON.stringify({ status: 'ok', service: 'facebook-webhook' }),
          'application/json; charset=utf-8',
        )
        return
      }
      // The public tunnel may serve both Meta webhooks and the OAuth redirect.
      if (
        request.method === 'GET' &&
        url.pathname === '/api/v1/integrations/settings/facebook/callback'
      ) {
        await handleRoute({ request, response, url, db, facebookMessenger: facebook, fail })
        return
      }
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
        rawBody = await readRawBody(request, maxBytes)
      } catch (error) {
        if (error?.message === 'BODY_TOO_LARGE') response.shouldKeepAlive = false
        respond(response, error?.message === 'BODY_TOO_LARGE' ? 413 : 400, 'Invalid request')
        return
      }
      if (
        !facebook.verifyWebhookSignature(rawBody, request.headers['x-hub-signature-256'], appSecret)
      ) {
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
      const parsed = pageWebhook.safeParse(payload)
      if (!parsed.success) {
        respond(response, 400, 'Invalid webhook payload')
        return
      }

      if (relayUrls.length && request.headers?.[RELAY_HEADER] !== '1') {
        void relayFacebookWebhook({
          rawBody,
          signature: request.headers?.['x-hub-signature-256'] || '',
          relayUrls,
          fetchImpl: relayFetch,
        })
      }

      let hasAmbiguousTenant = false
      let retryMessages = false
      for (const entry of parsed.data.entry) {
        let page
        try {
          page = await facebook.pageForWebhook(entry.id)
        } catch (error) {
          if (error?.code !== 'AMBIGUOUS_WEBHOOK_TENANT') throw error
          hasAmbiguousTenant = true
          const ids = (entry.messaging ?? []).flatMap((event) =>
            event.message ? [event.message.mid] : [],
          )
          if (ids.length) retryMessages = true
          const reference = createHash('sha256')
            .update(JSON.stringify([entry.id, ids]))
            .digest('hex')
            .slice(0, 16)
          console.warn('Facebook webhook unresolved', error.code, reference)
          continue
        }
        if (!page) {
          console.warn('Facebook webhook ignored: page not connected', entry.id)
          continue
        }
        const events = entry.messaging ?? []
        const messages = events.map((event) => normaliseEvent(page.pageId, event)).filter(Boolean)
        if (!messages.length) continue
        const participants = [
          ...new Set(
            messages
              .filter((message) => message.direction === 'incoming')
              .map((message) => message.participantId),
          ),
        ].slice(0, 20)
        const profiles = await Promise.all(
          participants.map(async (participantId) => {
            if (typeof facebook.participantProfileForWebhook === 'function')
              return [
                participantId,
                await facebook.participantProfileForWebhook(page.pageId, participantId),
              ]
            const name = await facebook.participantNameForWebhook(page.pageId, participantId)
            return [participantId, name ? { name, avatarUrl: '' } : null]
          }),
        )
        const profileByParticipant = new Map(profiles)
        for (const message of messages)
          if (message.direction === 'incoming') {
            const profile = profileByParticipant.get(message.participantId)
            message.participantName = profile?.name || ''
            if (profile?.avatarUrl) message.participantAvatarUrl = profile.avatarUrl
          }
        const imported = await importFacebookMessengerMessages(db, { ...page, messages })
        if (imported.importedMessages > 0) await notifyRealtimeChange(db, page.tenantId, 'inbox')
      }
      if (retryMessages) return respond(response, 503, 'TEMPORARY_ROUTING_FAILURE')
      respond(
        response,
        hasAmbiguousTenant ? 202 : 200,
        hasAmbiguousTenant ? 'EVENT_RECEIVED_WITH_IGNORED_ENTRIES' : 'EVENT_RECEIVED',
      )
    } catch (error) {
      console.error('Facebook webhook processing failed:', error?.code || 'UNKNOWN')
      if (!response.headersSent) respond(response, 500, 'Temporary processing failure')
      else if (!response.writableEnded) response.end()
    }
  }
}
