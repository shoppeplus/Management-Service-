import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { createQuotationCatalog } from './modules/quotation-catalog/service.mjs'
import { createAccounts } from './modules/accounts/service.mjs'
import { createAccounting } from './modules/accounting/service.mjs'
import { createBusiness } from './modules/business/service.mjs'
import { createIntegrationSettings } from './modules/integrations/service.mjs'
import { createMarketIntelligence } from './modules/market-intelligence/service.mjs'
import { loadModuleRoutes } from './route-loader.mjs'

export const hashToken = (token) => createHash('sha256').update(token).digest('hex')

export function createInventoryServer({
  db,
  inventory,
  allowedOrigins = [],
  secureCookies = false,
  now = () => new Date(),
  telegramToken,
  telegramFetch,
  businessService,
  marketIntelligenceService,
  integrationSettingsService,
  facebookMessengerService,
}) {
  const loginAttempts = new Map()
  let moduleRoutesPromise = null
  const getModuleRoutes = () => (moduleRoutesPromise ??= loadModuleRoutes())
  const quotationCatalog = createQuotationCatalog(db)
  const accounts = createAccounts(db, { now })
  const accounting = createAccounting(db, { now })
  const integrations = integrationSettingsService ?? createIntegrationSettings(db)
  const business =
    businessService ??
    createBusiness(db, {
      inventory,
      now,
      telegramToken,
      telegramTokenForActor: (actor) => integrations.credentialsFor(actor, 'telegram').botToken,
      telegramFetch,
    })
  const marketIntelligence =
    marketIntelligenceService ??
    createMarketIntelligence(db, { now, integrationSettings: integrations })
  const corsHeaders = (origin) =>
    origin && allowedOrigins.includes(origin)
      ? {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Credentials': 'true',
          Vary: 'Origin',
        }
      : {}
  const send = (response, status, data, headers = {}, origin = undefined) => {
    response.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      ...(secureCookies
        ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' }
        : {}),
      ...corsHeaders(origin),
      ...headers,
    })
    response.end(JSON.stringify(data))
  }
  const sendOAuthPage = (response, status, title, message, oauthPayload = null) => {
    const escapeHtml = (value) =>
      String(value).replace(/[&<>"']/g, (character) => {
        const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
        return entities[character]
      })
    const escapeInlineJson = (value) =>
      JSON.stringify(value)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029')
    const targetOrigins = allowedOrigins.filter(
      (value) => typeof value === 'string' && /^https?:\/\//i.test(value),
    )
    const scriptBlock = oauthPayload
      ? `<script>
          try {
            if (window.opener) {
              var payload = ${escapeInlineJson({
                type: 'SMARTSALES_REAL_TIKTOK_OAUTH_CALLBACK',
                ...oauthPayload,
              })};
              var origins = ${escapeInlineJson(targetOrigins)};
              if (origins.length > 0) {
                for (var i = 0; i < origins.length; i++) {
                  window.opener.postMessage(payload, origins[i]);
                }
              } else if (window.location && window.location.origin && window.location.origin !== 'null') {
                window.opener.postMessage(payload, window.location.origin);
              }
              setTimeout(function() { window.close(); }, 1200);
            }
          } catch (e) {}
        </script>`
      : ''
    response.writeHead(status, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy':
        "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'",
      'Referrer-Policy': 'no-referrer',
    })
    response.end(
      `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><body style="font:16px system-ui,sans-serif;max-width:560px;margin:12vh auto;padding:24px;color:#20232d"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p><p>Bạn có thể đóng trang này và quay lại SmartSales.</p>${scriptBlock}</body></html>`,
    )
  }
  const fail = (status, code, message) => Object.assign(new Error(message), { status, code })
  const readJson = async (request) => {
    if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json')
      throw fail(415, 'CONTENT_TYPE', 'Yêu cầu Content-Type application/json.')
    const chunks = []
    let size = 0
    for await (const chunk of request) {
      size += chunk.length
      if (size > 262144) throw fail(413, 'BODY_TOO_LARGE', 'Dữ liệu yêu cầu quá lớn.')
      chunks.push(chunk)
    }
    try {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error()
      return body
    } catch {
      throw fail(400, 'INVALID_JSON', 'Nội dung JSON không hợp lệ.')
    }
  }
  const cookieToken = (request) => {
    const match = request.headers.cookie
      ?.split(';')
      .map((value) => value.trim())
      .find((value) => value.startsWith('inventory_session='))
    return match?.slice('inventory_session='.length)
  }
  const recordActivity = (actor) => {
    const current = now()
    db.prepare(
      `UPDATE users SET last_activity_at=?
      WHERE id=? AND tenant_id=?
        AND (last_activity_at IS NULL OR last_activity_at<?)`,
    ).run(
      current.toISOString(),
      actor.userId,
      actor.tenantId,
      new Date(current.getTime() - 30000).toISOString(),
    )
  }
  const authenticate = (token) => {
    if (typeof token !== 'string' || token.length < 32 || token.length > 512)
      throw fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    const actor = db
      .prepare(
        `SELECT u.id AS userId, u.tenant_id AS tenantId, u.role
      FROM access_tokens t JOIN users u ON u.id=t.user_id AND u.tenant_id=t.tenant_id
      WHERE t.token_hash=? AND t.expires_at>? AND u.active=1`,
      )
      .get(hashToken(token), now().toISOString())
    if (!actor) throw fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    recordActivity(actor)
    return actor
  }
  const cookie = (token, clear = false) =>
    `inventory_session=${token}; HttpOnly; SameSite=Strict; Path=/api/v1; Max-Age=${clear ? 0 : 28800}${secureCookies ? '; Secure' : ''}`
  const issueSession = (actor) => {
    const session = randomBytes(32).toString('base64url')
    const current = now()
    db.prepare(
      'INSERT INTO access_tokens(token_hash,user_id,tenant_id,expires_at,created_at) VALUES(?,?,?,?,?)',
    ).run(
      hashToken(session),
      actor.userId,
      actor.tenantId,
      new Date(current.getTime() + 28800000).toISOString(),
      current.toISOString(),
    )
    db.prepare('UPDATE users SET last_activity_at=? WHERE id=? AND tenant_id=?').run(
      current.toISOString(),
      actor.userId,
      actor.tenantId,
    )
    return cookie(session)
  }
  const limitLogin = (request) => {
    const address = request.socket.remoteAddress || 'unknown'
    const current = now().getTime()
    if (loginAttempts.size > 1000) {
      for (const [key, value] of loginAttempts)
        if (value.until <= current) loginAttempts.delete(key)
    }
    const previous = loginAttempts.get(address)
    const attempt =
      previous && previous.until > current ? previous : { count: 0, until: current + 60000 }
    attempt.count++
    loginAttempts.set(address, attempt)
    if (attempt.count > 10)
      throw fail(429, 'RATE_LIMIT', 'Quá nhiều lần đăng nhập. Thử lại sau một phút.')
    return address
  }

  return createServer(async (request, response) => {
    const origin = request.headers.origin
    const reply = (status, data, headers = {}) => send(response, status, data, headers, origin)
    try {
      const url = new URL(request.url, 'http://inventory.local')
      const method = request.method
      if (method === 'OPTIONS') {
        if (origin && !allowedOrigins.includes(origin))
          throw fail(403, 'ORIGIN_DENIED', 'Nguồn gửi yêu cầu không được phép.')
        response.writeHead(204, {
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type,Authorization,Idempotency-Key',
          'Access-Control-Max-Age': '600',
          ...corsHeaders(origin),
        })
        response.end()
        return
      }
      const mutation = !['GET', 'HEAD', 'OPTIONS'].includes(method)
      const bearer = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
      if (mutation && origin && !allowedOrigins.includes(origin))
        throw fail(403, 'ORIGIN_DENIED', 'Nguồn gửi yêu cầu không được phép.')
      if (mutation && !bearer && cookieToken(request) && !origin)
        throw fail(403, 'ORIGIN_REQUIRED', 'Thiếu nguồn gửi yêu cầu cho phiên trình duyệt.')

      const oauthCallbackMatch = url.pathname.match(
        /^\/api\/v1\/integrations\/settings\/(tiktok|tiktokshop)\/callback$/,
      )
      if (oauthCallbackMatch && method === 'GET') {
        try {
          const provider = oauthCallbackMatch[1]
          const result = await integrations.completeOAuth(provider, url.searchParams)
          return sendOAuthPage(
            response,
            200,
            'Kết nối thành công',
            `Đã kết nối ${result.accountName}.`,
            {
              ok: true,
              provider,
              accountName: result.accountName,
              openId: result.openId || '',
              shopCipher: result.shopCipher || '',
            },
          )
        } catch (error) {
          const knownError = Number.isInteger(error?.status) && typeof error?.code === 'string'
          const status = knownError ? error.status : 502
          const message = knownError
            ? error.message
            : 'Không thể hoàn tất kết nối OAuth. Hãy thử lại.'
          return sendOAuthPage(response, status, 'Không thể kết nối', message, {
            ok: false,
            provider: oauthCallbackMatch[1],
            error: message,
          })
        }
      }

      if (url.pathname === '/api/v1/integrations/settings/facebook/callback' && method === 'GET') {
        const callbackRoute = (await getModuleRoutes()).find(
          (route) =>
            route.module === 'facebook-messenger' && route.file === 'facebook-messenger.routes.mjs',
        )
        if (!callbackRoute) throw fail(404, 'NOT_FOUND', 'API không tồn tại.')
        const handled = await callbackRoute.handleRoute({
          request,
          response,
          url,
          actor: null,
          db,
          facebookMessenger: facebookMessengerService,
          send: (status, data, headers) => reply(status, data, headers),
          fail,
        })
        if (handled) return
        throw fail(404, 'NOT_FOUND', 'API không tồn tại.')
      }

      if (url.pathname === '/api/v1/health' && method === 'GET') {
        db.prepare('SELECT 1').get()
        return send(response, 200, { status: 'ok', module: 'inventory', apiVersion: 'v1' })
      }
      if (url.pathname === '/api/v1/auth/session' && method === 'POST') {
        const address = limitLogin(request)
        const body = await readJson(request)
        if (Object.keys(body).some((key) => key !== 'token'))
          throw fail(400, 'INVALID_FIELDS', 'Trường đăng nhập không được hỗ trợ.')
        const actor = authenticate(body.token)
        const sessionCookie = issueSession(actor)
        loginAttempts.delete(address)
        return send(response, 200, { actor }, { 'Set-Cookie': sessionCookie })
      }
      if (
        ['/api/v1/auth/register', '/api/v1/auth/login'].includes(url.pathname) &&
        method === 'POST'
      ) {
        const address = limitLogin(request)
        const body = await readJson(request)
        const registering = url.pathname.endsWith('/register')
        const account = registering
          ? await accounts.register(body)
          : await accounts.login(body, {
              remoteAddress: request.socket.remoteAddress,
              userAgent: request.headers['user-agent'],
            })
        const sessionCookie = issueSession(account.actor)
        loginAttempts.delete(address)
        return send(response, registering ? 201 : 200, account, { 'Set-Cookie': sessionCookie })
      }
      if (
        (url.pathname === '/api/v1/auth/session' && method === 'DELETE') ||
        (url.pathname === '/api/v1/auth/logout' && method === 'POST')
      ) {
        const tokens = [cookieToken(request), bearer].filter(Boolean)
        for (const token of new Set(tokens)) {
          db.prepare('DELETE FROM access_tokens WHERE token_hash=?').run(hashToken(token))
        }
        return reply(200, { signedOut: true }, { 'Set-Cookie': cookie('', true) })
      }
      const actor = authenticate(bearer || cookieToken(request))
      const pathId = (value) => {
        try {
          return decodeURIComponent(value)
        } catch {
          throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
        }
      }
      if (url.pathname.startsWith('/api/v1/auth/') && url.searchParams.size)
        throw fail(
          400,
          'INVALID_FILTER',
          'Tài khoản và doanh nghiệp được xác định từ phiên đăng nhập.',
        )
      if (url.pathname === '/api/v1/auth/password' && method === 'POST')
        return send(response, 200, await accounts.changePassword(actor, await readJson(request)), {
          'Set-Cookie': issueSession(actor),
        })
      if (url.pathname === '/api/v1/auth/me' && method === 'GET')
        return send(response, 200, accounts.identity(actor))
      if (url.pathname === '/api/v1/auth/login-events' && method === 'GET')
        return send(response, 200, accounts.loginEvents(actor))
      if (url.pathname === '/api/v1/auth/permissions' && method === 'GET')
        return send(response, 200, accounts.permissionCatalog(actor))
      if (url.pathname === '/api/v1/auth/users' && method === 'GET')
        return send(response, 200, accounts.listUsers(actor))
      if (url.pathname === '/api/v1/auth/users' && method === 'POST')
        return send(response, 201, await accounts.createUser(actor, await readJson(request)))
      const passwordMatch = url.pathname.match(/^\/api\/v1\/auth\/users\/([^/]+)\/password$/)
      if (passwordMatch && method === 'POST')
        return send(
          response,
          200,
          await accounts.resetUserPassword(actor, passwordMatch[1], await readJson(request)),
        )
      const permissionsMatch = url.pathname.match(/^\/api\/v1\/auth\/users\/([^/]+)\/permissions$/)
      if (permissionsMatch && method === 'PATCH')
        return send(
          response,
          200,
          accounts.updateUserPermissions(actor, permissionsMatch[1], await readJson(request)),
        )
      const userMatch = url.pathname.match(/^\/api\/v1\/auth\/users\/([^/]+)$/)
      if (userMatch && method === 'PATCH')
        return send(
          response,
          200,
          accounts.updateUser(actor, userMatch[1], await readJson(request)),
        )
      const activityMatch = url.pathname.match(/^\/api\/v1\/auth\/users\/([^/]+)\/activity$/)
      if (activityMatch && method === 'GET')
        return reply(200, accounts.userActivity(actor, pathId(activityMatch[1])))
      if (url.pathname === '/api/v1/inventory/snapshot' && method === 'GET') {
        const allowed = ['warehouseId', 'skuId', 'ledgerLimit', 'beforeSequence']
        if ([...url.searchParams.keys()].some((key) => !allowed.includes(key)))
          throw fail(
            400,
            'INVALID_FILTER',
            'Bộ lọc không được hỗ trợ. Doanh nghiệp được xác định từ phiên đăng nhập.',
          )
        const filters = Object.fromEntries(url.searchParams)
        for (const key of ['ledgerLimit', 'beforeSequence']) {
          if (filters[key] === undefined) continue
          if (
            !/^[1-9]\d*$/.test(filters[key]) ||
            !Number.isSafeInteger(Number(filters[key])) ||
            (key === 'ledgerLimit' && Number(filters[key]) > 1000)
          )
            throw fail(
              400,
              'INVALID_FILTER',
              'Mốc và giới hạn sổ kho phải là số nguyên dương hợp lệ (tối đa 1.000 dòng/lần).',
            )
          filters[key] = Number(filters[key])
        }
        if ([...url.searchParams.keys()].some((key) => url.searchParams.getAll(key).length !== 1))
          throw fail(400, 'INVALID_FILTER', 'Không lặp lại cùng một bộ lọc.')
        return send(response, 200, inventory.snapshot(actor, filters))
      }
      if (url.pathname === '/api/v1/inventory/commands' && method === 'POST') {
        const body = await readJson(request)
        if (Object.keys(body).some((key) => !['action', 'input'].includes(key)))
          throw fail(
            400,
            'INVALID_FIELDS',
            'Chỉ chấp nhận action và input; quyền và doanh nghiệp lấy từ phiên đăng nhập.',
          )
        const key = request.headers['idempotency-key']
        if (typeof key !== 'string' || !/^[A-Za-z0-9_.:-]{8,128}$/.test(key))
          throw fail(400, 'IDEMPOTENCY_REQUIRED', 'Cần Idempotency-Key từ 8 đến 128 ký tự.')
        return reply(200, inventory.command(actor, body.action, body.input, key))
      }
      if (url.pathname === '/api/v1/integrations/settings' && method === 'GET')
        return send(response, 200, integrations.status(actor))
      const integrationAuthorizeMatch = url.pathname.match(
        /^\/api\/v1\/integrations\/settings\/(tiktok|tiktokshop)\/authorize$/,
      )
      if (integrationAuthorizeMatch && method === 'POST')
        return send(
          response,
          200,
          integrations.beginOAuth(actor, integrationAuthorizeMatch[1], await readJson(request)),
        )
      const integrationTestMatch = url.pathname.match(
        /^\/api\/v1\/integrations\/settings\/([^/]+)\/test$/,
      )
      if (integrationTestMatch && method === 'POST')
        return send(
          response,
          200,
          await integrations.test(actor, pathId(integrationTestMatch[1]), await readJson(request)),
        )
      const integrationMatch = url.pathname.match(/^\/api\/v1\/integrations\/settings\/([^/]+)$/)
      if (integrationMatch && method === 'PUT')
        return send(
          response,
          200,
          await integrations.save(actor, pathId(integrationMatch[1]), await readJson(request)),
        )
      if (integrationMatch && method === 'DELETE')
        return reply(200, integrations.remove(actor, pathId(integrationMatch[1])))
      const moduleRoutes = await getModuleRoutes()
      for (const route of moduleRoutes) {
        const handled = await route.handleRoute({
          request,
          response,
          url,
          actor,
          db,
          facebookMessenger: facebookMessengerService,
          inventory,
          business,
          accounts,
          accounting,
          integrations,
          marketIntelligence,
          quotationCatalog,
          pathId,
          readJson: () => readJson(request),
          send: (status, data, headers) => reply(status, data, headers),
          fail,
        })
        if (handled) return
      }
      throw fail(404, 'NOT_FOUND', 'API không tồn tại.')
    } catch (error) {
      const status =
        Number.isInteger(error.status) && error.status >= 400 && error.status < 600
          ? error.status
          : 500
      reply(status, {
        error: {
          code: status === 500 ? 'INTERNAL_ERROR' : error.code || 'REQUEST_FAILED',
          message:
            status === 500
              ? 'Không thể xử lý yêu cầu. Vui lòng thử lại hoặc liên hệ quản trị.'
              : error.message,
        },
      })
    }
  })
}
