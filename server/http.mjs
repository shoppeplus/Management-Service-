import { createServer } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { z } from 'zod'
import { sendOAuthCallbackPage } from './lib/oauth-page.mjs'
import { createAsyncDatabase } from './lib/async-database.mjs'
import { createQuotationCatalog } from './modules/quotation-catalog/service.mjs'
import { createAccounts } from './modules/accounts/service.mjs'
import { createAccounting } from './modules/accounting/service.mjs'
import { createBusiness } from './modules/business/service.mjs'
import { createIntegrationSettings } from './modules/integrations/service.mjs'
import { createMarketIntelligence } from './modules/market-intelligence/service.mjs'
import { loadModuleRoutes } from './route-loader.mjs'

export const hashToken = (token) => createHash('sha256').update(token).digest('hex')

const sessionExchangeSchema = z.strictObject({
  token: z.unknown().optional(),
})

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
  const asyncDb = createAsyncDatabase(db)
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
      telegramTokenForActor: async (actor) =>
        (await integrations.credentialsFor(actor, 'telegram')).botToken,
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
  const recordActivity = async (actor) => {
    const current = now()
    await asyncDb
      .prepare(
        `UPDATE users SET last_activity_at=?
      WHERE id=? AND tenant_id=?
        AND (last_activity_at IS NULL OR last_activity_at<?)`,
      )
      .run(
        current.toISOString(),
        actor.userId,
        actor.tenantId,
        new Date(current.getTime() - 30000).toISOString(),
      )
  }
  const authenticate = async (token) => {
    if (typeof token !== 'string' || token.length < 32 || token.length > 512)
      throw fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    const actor = await asyncDb
      .prepare(
        `SELECT u.id AS userId, u.tenant_id AS tenantId, u.role
      FROM access_tokens t JOIN users u ON u.id=t.user_id AND u.tenant_id=t.tenant_id
      WHERE t.token_hash=? AND t.expires_at>? AND u.active=1`,
      )
      .get(hashToken(token), now().toISOString())
    if (!actor) throw fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    await recordActivity(actor)
    return actor
  }
  const cookie = (token, clear = false) =>
    `inventory_session=${token}; HttpOnly; SameSite=Strict; Path=/api/v1; Max-Age=${clear ? 0 : 28800}${secureCookies ? '; Secure' : ''}`
  const issueSession = async (actor) => {
    const session = randomBytes(32).toString('base64url')
    const current = now()
    await asyncDb
      .prepare(
        'INSERT INTO access_tokens(token_hash,user_id,tenant_id,expires_at,created_at) VALUES(?,?,?,?,?)',
      )
      .run(
        hashToken(session),
        actor.userId,
        actor.tenantId,
        new Date(current.getTime() + 28800000).toISOString(),
        current.toISOString(),
      )
    await asyncDb
      .prepare('UPDATE users SET last_activity_at=? WHERE id=? AND tenant_id=?')
      .run(current.toISOString(), actor.userId, actor.tenantId)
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
          return sendOAuthCallbackPage(response, {
            status: 200,
            title: 'Kết nối thành công',
            message: `Đã kết nối ${result.accountName}.`,
            allowedOrigins,
            oauthPayload: {
              ok: true,
              provider,
              accountName: result.accountName,
              openId: result.openId || '',
              shopCipher: result.shopCipher || '',
            },
          })
        } catch (error) {
          const knownError = Number.isInteger(error?.status) && typeof error?.code === 'string'
          const status = knownError ? error.status : 502
          const message = knownError
            ? error.message
            : 'Không thể hoàn tất kết nối OAuth. Hãy thử lại.'
          return sendOAuthCallbackPage(response, {
            status,
            title: 'Không thể kết nối',
            message,
            allowedOrigins,
            oauthPayload: { ok: false, provider: oauthCallbackMatch[1], error: message },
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
        await asyncDb.prepare('SELECT 1').get()
        return reply(200, { status: 'ok', module: 'inventory', apiVersion: 'v1' })
      }
      if (url.pathname === '/api/v1/auth/session' && method === 'POST') {
        const address = limitLogin(request)
        const parsed = sessionExchangeSchema.safeParse(await readJson(request))
        if (!parsed.success)
          throw fail(400, 'INVALID_FIELDS', 'Trường đăng nhập không được hỗ trợ.')
        const actor = await authenticate(parsed.data.token)
        const sessionCookie = await issueSession(actor)
        loginAttempts.delete(address)
        return reply(200, { actor }, { 'Set-Cookie': sessionCookie })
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
        const sessionCookie = await issueSession(account.actor)
        loginAttempts.delete(address)
        return reply(registering ? 201 : 200, account, { 'Set-Cookie': sessionCookie })
      }
      if (
        (url.pathname === '/api/v1/auth/session' && method === 'DELETE') ||
        (url.pathname === '/api/v1/auth/logout' && method === 'POST')
      ) {
        const tokens = [cookieToken(request), bearer].filter(Boolean)
        for (const token of new Set(tokens)) {
          await asyncDb
            .prepare('DELETE FROM access_tokens WHERE token_hash=?')
            .run(hashToken(token))
        }
        return reply(200, { signedOut: true }, { 'Set-Cookie': cookie('', true) })
      }
      const actor = await authenticate(bearer || cookieToken(request))
      const pathId = (value) => {
        try {
          return decodeURIComponent(value)
        } catch {
          throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
        }
      }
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
          issueSession,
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
