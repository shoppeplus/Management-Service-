import { createTeamJobs } from './service.mjs'

const decodeId = (value, fail) => {
  try {
    return decodeURIComponent(value)
  } catch {
    throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
  }
}

const serviceCache = new WeakMap()

const getTeamJobsService = (db) => {
  let service = serviceCache.get(db)
  if (!service) {
    service = createTeamJobs(db)
    serviceCache.set(db, service)
  }
  return service
}

export async function handleRoute({ request, url, actor, db, readJson, send, fail }) {
  if (!url.pathname.startsWith('/api/v1/team/') && !url.pathname.startsWith('/api/v1/jobs')) {
    return false
  }
  const { method } = request
  const teamJobs = getTeamJobsService(db)

  if (url.pathname === '/api/v1/team/scope' && method === 'GET') {
    send(200, { scope: await teamJobs.getMyScope(actor) })
    return true
  }
  if (url.pathname === '/api/v1/team/assignments' && method === 'GET') {
    send(200, await teamJobs.listTeamAssignments(actor))
    return true
  }
  if (url.pathname === '/api/v1/team/assignments' && method === 'POST') {
    send(200, await teamJobs.assignMemberToLeader(actor, await readJson()))
    return true
  }
  const assignmentMatch = url.pathname.match(/^\/api\/v1\/team\/assignments\/([^/]+)$/)
  if (assignmentMatch && method === 'DELETE') {
    send(200, await teamJobs.unassignMember(actor, decodeId(assignmentMatch[1], fail)))
    return true
  }
  if (url.pathname === '/api/v1/team/scopes' && method === 'GET') {
    send(200, await teamJobs.listProductScopes(actor))
    return true
  }
  const userScopesMatch = url.pathname.match(/^\/api\/v1\/team\/users\/([^/]+)\/scopes$/)
  if (userScopesMatch && method === 'GET') {
    send(200, await teamJobs.listProductScopes(actor, decodeId(userScopesMatch[1], fail)))
    return true
  }
  if (userScopesMatch && method === 'PUT') {
    send(
      200,
      await teamJobs.setUserProductScopes(
        actor,
        decodeId(userScopesMatch[1], fail),
        await readJson(),
      ),
    )
    return true
  }
  if (url.pathname === '/api/v1/jobs' && method === 'GET') {
    send(
      200,
      await teamJobs.listJobs(actor, {
        status: url.searchParams.get('status') || null,
        category: url.searchParams.get('category') || null,
      }),
    )
    return true
  }
  if (url.pathname === '/api/v1/jobs' && method === 'POST') {
    send(201, await teamJobs.createJob(actor, await readJson()))
    return true
  }
  const jobStatusMatch = url.pathname.match(/^\/api\/v1\/jobs\/([^/]+)\/status$/)
  if (jobStatusMatch && method === 'PATCH') {
    send(
      200,
      await teamJobs.updateJobStatus(actor, decodeId(jobStatusMatch[1], fail), await readJson()),
    )
    return true
  }
  return false
}
