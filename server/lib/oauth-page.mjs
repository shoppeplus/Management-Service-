import { randomBytes } from 'node:crypto'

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

export function sendOAuthCallbackPage(
  response,
  { status, title, message, allowedOrigins = [], oauthPayload = null },
) {
  const nonce = randomBytes(18).toString('base64')
  const targetOrigins = allowedOrigins.filter(
    (value) => typeof value === 'string' && /^https?:\/\//i.test(value),
  )
  const scriptBlock = oauthPayload
    ? `<script nonce="${nonce}">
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
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'`,
    'Referrer-Policy': 'no-referrer',
  })
  response.end(
    `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><body style="font:16px system-ui,sans-serif;max-width:560px;margin:12vh auto;padding:24px;color:#20232d"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p><p>Bạn có thể đóng trang này và quay lại SmartSales.</p>${scriptBlock}</body></html>`,
  )
}
