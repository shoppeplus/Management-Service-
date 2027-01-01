import { parseMessengerInput } from './schema.mjs'
import { randomBytes } from 'node:crypto'
import { trackSync } from '../notifications/service.mjs'
import { notifyRealtimeChange } from '../realtime/service.mjs'
import { importFacebookMessengerMessages } from './inbox.mjs'
import { getFacebookMessengerService } from './service.mjs'

const routePrefix = '/api/v1/integrations/settings/facebook'

const encodeScriptJson = (value) =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
    return entities[character]
  })

const sendOAuthPopup = (response, status, payload, message, targetOrigin) => {
  const nonce = randomBytes(18).toString('base64')
  const script =
    typeof targetOrigin === 'string'
      ? `<script nonce="${nonce}">(() => {
          if (!window.opener) return
          window.opener.postMessage(${encodeScriptJson(payload)}, ${encodeScriptJson(targetOrigin)})
          window.close()
        })()</script>`
      : ''
  response.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'`,
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
  })
  response.end(
    `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kết nối Facebook</title></head><body><main><h1>${status < 400 ? 'Kết nối hoàn tất' : 'Không thể kết nối Facebook'}</h1><p>${escapeHtml(message)}</p></main>${script}</body></html>`,
  )
}

const parseOAuthInput = (url, fail) => {
  const input = {}
  for (const field of ['state', 'code', 'error']) {
    const values = url.searchParams.getAll(field)
    if (values.length > 1)
      throw fail(400, 'FACEBOOK_OAUTH_INVALID', 'Phản hồi OAuth Facebook không hợp lệ.')
    if (values.length === 1) input[field] = values[0]
  }
  return input
}

export async function handleRoute(ctx) {
  const { request, url, actor, db, response, send, fail, business, pathId, readJson } = ctx
  const { method } = request
  const serviceForRequest = () => ctx.facebookMessenger || getFacebookMessengerService(db)

  if (url.pathname === `${routePrefix}/authorize` && method === 'POST') {
    send(200, await serviceForRequest().beginOAuth(actor, request.headers.origin))
    return true
  }

  if (url.pathname === `${routePrefix}/pages` && method === 'GET') {
    send(200, await serviceForRequest().listPages(actor))
    return true
  }

  if (url.pathname === `${routePrefix}/callback` && method === 'GET') {
    try {
      const result = await serviceForRequest().completeOAuthCallback(parseOAuthInput(url, fail))
      sendOAuthPopup(
        response,
        200,
        { type: 'SMARTSALES_FACEBOOK_OAUTH_CALLBACK', provider: 'facebook', ok: true },
        'Bạn có thể đóng cửa sổ này và quay lại SmartSales.',
        result.openerOrigin,
      )
    } catch (error) {
      if (!Number.isInteger(error?.status) || typeof error?.code !== 'string') throw error
      sendOAuthPopup(
        response,
        error.status,
        {
          type: 'SMARTSALES_FACEBOOK_OAUTH_CALLBACK',
          provider: 'facebook',
          ok: false,
          error: error.message,
        },
        error.message,
        error.openerOrigin,
      )
    }
    return true
  }

  const syncMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/facebook\/pages\/(\d{1,30})\/sync$/,
  )
  if (syncMatch && method === 'POST') {
    const result = await trackSync(db, actor, 'Facebook', syncMatch[1], async () => {
      const page = await serviceForRequest().syncPage(actor, syncMatch[1])
      const imported = await importFacebookMessengerMessages(db, {
        tenantId: actor.tenantId,
        pageId: page.pageId,
        accountName: page.accountName,
        messages: page.messages,
      })
      if (imported.importedMessages > 0) await notifyRealtimeChange(db, actor.tenantId, 'inbox')
      return { pageId: page.pageId, importedMessages: imported.importedMessages }
    })
    send(200, result)
    return true
  }

  const messageMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/facebook\/conversations\/([^/]+)\/messages$/,
  )
  if (messageMatch && method === 'POST') {
    if (!business) throw fail(503, 'SERVICE_UNAVAILABLE', 'Dịch vụ Inbox chưa sẵn sàng.')
    const conversation = await business.sendMessage(
      actor,
      pathId(messageMatch[1]),
      parseMessengerInput(await readJson()),
      'human',
      serviceForRequest(),
    )
    await notifyRealtimeChange(db, actor.tenantId, 'inbox')
    send(201, conversation)
    return true
  }

  const pageMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/facebook\/pages\/(\d{1,30})$/,
  )
  if (pageMatch && method === 'DELETE') {
    send(200, await serviceForRequest().disconnectPage(actor, pageMatch[1]))
    return true
  }

  return false
}
