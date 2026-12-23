export async function handleRoute({ request, url, actor, business, send }) {
  if (url.pathname === '/api/v1/team-operations' && request.method === 'GET') {
    send(200, await business.teamOperations(actor))
    return true
  }
  return false
}
