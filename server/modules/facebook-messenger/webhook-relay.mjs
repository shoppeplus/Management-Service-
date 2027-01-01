export const RELAY_HEADER = 'x-smartsales-webhook-relay'

export function parseRelayUrls(rawValue, { allowLocalHttp = false } = {}) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) return []
  const urls = []
  const seen = new Set()
  for (const part of rawValue.split(',')) {
    const candidate = part.trim()
    if (!candidate) continue
    let parsed
    try {
      parsed = new URL(candidate)
    } catch {
      console.warn('Facebook webhook relay URL ignored: invalid URL')
      continue
    }
    const isLocalHttp =
      allowLocalHttp &&
      parsed.protocol === 'http:' &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname)
    if (
      (parsed.protocol !== 'https:' && !isLocalHttp) ||
      parsed.username ||
      parsed.password ||
      parsed.hash
    ) {
      console.warn('Facebook webhook relay URL ignored: unsafe protocol or credentials')
      continue
    }
    if (!seen.has(parsed.href)) {
      seen.add(parsed.href)
      urls.push(parsed.href)
    }
    if (urls.length >= 5) break
  }
  return urls
}

export async function relayFacebookWebhook({
  rawBody,
  signature,
  relayUrls,
  fetchImpl = globalThis.fetch,
  timeoutMs = 4000,
}) {
  if (!Array.isArray(relayUrls) || !relayUrls.length || typeof fetchImpl !== 'function') return []
  const results = await Promise.allSettled(
    relayUrls.map(async (targetUrl) => {
      const response = await fetchImpl(targetUrl, {
        method: 'POST',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          'X-Hub-Signature-256': signature,
          'X-SmartSales-Webhook-Relay': '1',
        },
        body: rawBody,
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (!response.ok) {
        console.warn('Facebook webhook relay returned non-2xx:', response.status)
      }
      return response.status
    }),
  )
  for (const item of results) {
    if (item.status === 'rejected') {
      console.warn('Facebook webhook relay failed:', item.reason?.name || 'NETWORK_ERROR')
    }
  }
  return results
}
