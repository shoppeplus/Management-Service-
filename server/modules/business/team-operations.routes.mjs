export async function handleRoute({ request, url, actor, business, send }) {
  if (url.pathname === '/api/v1/team-operations' && request.method === 'GET') {
    send(200, business.teamOperations(actor))
    return true
  }
  return false
}
