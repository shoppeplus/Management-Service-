export async function handleRoute({
  request,
  url,
  actor,
  accounts,
  pathId,
  readJson,
  send,
  fail,
  issueSession,
}) {
  if (!url.pathname.startsWith('/api/v1/auth/')) return false
  if (url.searchParams.size) {
    throw fail(400, 'INVALID_FILTER', 'Tài khoản và doanh nghiệp được xác định từ phiên đăng nhập.')
  }

  const { method } = request
  if (url.pathname === '/api/v1/auth/password' && method === 'POST') {
    send(200, await accounts.changePassword(actor, await readJson()), {
      'Set-Cookie': await issueSession(actor),
    })
    return true
  }
  if (url.pathname === '/api/v1/auth/me' && method === 'GET') {
    send(200, await accounts.identity(actor))
    return true
  }
  if (url.pathname === '/api/v1/auth/login-events' && method === 'GET') {
    send(200, await accounts.loginEvents(actor))
    return true
  }
  if (url.pathname === '/api/v1/auth/permissions' && method === 'GET') {
    send(200, await accounts.permissionCatalog(actor))
    return true
  }
  if (url.pathname === '/api/v1/auth/users' && method === 'GET') {
    send(200, await accounts.listUsers(actor))
    return true
  }
  if (url.pathname === '/api/v1/auth/users' && method === 'POST') {
    send(201, await accounts.createUser(actor, await readJson()))
    return true
  }

  const passwordMatch = url.pathname.match(/^\/api\/v1\/auth\/users\/([^/]+)\/password$/)
  if (passwordMatch && method === 'POST') {
    send(200, await accounts.resetUserPassword(actor, pathId(passwordMatch[1]), await readJson()))
    return true
  }

  const permissionsMatch = url.pathname.match(/^\/api\/v1\/auth\/users\/([^/]+)\/permissions$/)
  if (permissionsMatch && method === 'PATCH') {
    send(
      200,
      await accounts.updateUserPermissions(actor, pathId(permissionsMatch[1]), await readJson()),
    )
    return true
  }

  const userMatch = url.pathname.match(/^\/api\/v1\/auth\/users\/([^/]+)$/)
  if (userMatch && method === 'PATCH') {
    send(200, await accounts.updateUser(actor, pathId(userMatch[1]), await readJson()))
    return true
  }

  const activityMatch = url.pathname.match(/^\/api\/v1\/auth\/users\/([^/]+)\/activity$/)
  if (activityMatch && method === 'GET') {
    send(200, await accounts.userActivity(actor, pathId(activityMatch[1])))
    return true
  }

  return false
}
