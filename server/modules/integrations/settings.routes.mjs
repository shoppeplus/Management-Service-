export async function handleRoute({ request, url, actor, integrations, pathId, readJson, send }) {
  const { method } = request

  if (url.pathname === '/api/v1/integrations/settings' && method === 'GET') {
    send(200, await integrations.status(actor))
    return true
  }

  const integrationAuthorizeMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/(tiktok|tiktokshop)\/authorize$/,
  )
  if (integrationAuthorizeMatch && method === 'POST') {
    send(200, await integrations.beginOAuth(actor, integrationAuthorizeMatch[1], await readJson()))
    return true
  }

  const integrationTestMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/settings\/([^/]+)\/test$/,
  )
  if (integrationTestMatch && method === 'POST') {
    send(200, await integrations.test(actor, pathId(integrationTestMatch[1]), await readJson()))
    return true
  }

  const integrationMatch = url.pathname.match(/^\/api\/v1\/integrations\/settings\/([^/]+)$/)
  if (integrationMatch && method === 'PUT') {
    send(200, await integrations.save(actor, pathId(integrationMatch[1]), await readJson()))
    return true
  }

  if (integrationMatch && method === 'DELETE') {
    send(200, await integrations.remove(actor, pathId(integrationMatch[1])))
    return true
  }

  return false
}
