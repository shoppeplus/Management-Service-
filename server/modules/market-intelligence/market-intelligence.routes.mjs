export async function handleRoute({ request, url, actor, marketIntelligence, readJson, send }) {
  if (!url.pathname.startsWith('/api/v1/market-intelligence/')) return false
  const { method } = request

  if (url.pathname === '/api/v1/market-intelligence/status' && method === 'GET') {
    send(200, await marketIntelligence.status(actor))
    return true
  }

  if (url.pathname === '/api/v1/market-intelligence/runs' && method === 'GET') {
    send(200, await marketIntelligence.listRuns(actor))
    return true
  }

  if (url.pathname === '/api/v1/market-intelligence/research' && method === 'POST') {
    send(
      201,
      await marketIntelligence.research(
        actor,
        await readJson(),
        request.headers['idempotency-key'],
      ),
    )
    return true
  }

  return false
}
