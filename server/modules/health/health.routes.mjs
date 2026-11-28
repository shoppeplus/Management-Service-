/**
 * Example modular route discovered automatically by `server/route-loader.mjs`.
 * Endpoint: GET /api/v1/modules/health
 */
export function handleRoute({ request, url, send }) {
  if (request.method === 'GET' && url.pathname === '/api/v1/modules/health') {
    send(200, { status: 'ok', loader: 'auto-discovered' })
    return true
  }
  return false
}
