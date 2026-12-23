import { createEmployeeOverview } from './service.mjs'

const decodeId = (value, fail) => {
  try {
    return decodeURIComponent(value)
  } catch {
    throw fail(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
  }
}

const periodQuery = (url) => ({
  periodType: url.searchParams.get('periodType'),
  periodStart: url.searchParams.get('periodStart'),
  viewMode: url.searchParams.get('viewMode'),
})

const serviceCache = new WeakMap()

const getOverviewService = (db) => {
  let service = serviceCache.get(db)
  if (!service) {
    service = createEmployeeOverview(db)
    serviceCache.set(db, service)
  }
  return service
}

export async function handleRoute({ request, url, actor, db, readJson, send, fail }) {
  if (!url.pathname.startsWith('/api/v1/employee-overview')) return false
  const { method } = request
  const overview = getOverviewService(db)
  if (url.pathname === '/api/v1/employee-overview' && method === 'GET') {
    send(200, await overview.getOverview(actor, periodQuery(url)))
    return true
  }
  if (url.pathname === '/api/v1/employee-overview/jobs' && method === 'GET') {
    send(200, await overview.listAvailableJobs(actor))
    return true
  }
  if (url.pathname === '/api/v1/employee-overview/plans' && method === 'POST') {
    send(201, await overview.createPlan(actor, await readJson()))
    return true
  }
  if (url.pathname === '/api/v1/employee-overview/plans/report' && method === 'GET') {
    send(200, await overview.getPlanReport(actor, periodQuery(url)))
    return true
  }
  const planMatch = url.pathname.match(/^\/api\/v1\/employee-overview\/plans\/([^/]+)$/)
  if (planMatch) {
    const planId = decodeId(planMatch[1], fail)
    if (method === 'GET') {
      send(200, await overview.getPlanDetail(actor, planId))
      return true
    }
    if (method === 'PATCH') {
      send(200, await overview.updatePlan(actor, planId, await readJson()))
      return true
    }
    if (method === 'DELETE') {
      send(200, await overview.deletePlan(actor, planId))
      return true
    }
  }
  const planJobsMatch = url.pathname.match(/^\/api\/v1\/employee-overview\/plans\/([^/]+)\/jobs$/)
  if (planJobsMatch && method === 'PUT') {
    send(
      200,
      await overview.updatePlanJobs(actor, decodeId(planJobsMatch[1], fail), await readJson()),
    )
    return true
  }
  const employeeMatch = url.pathname.match(/^\/api\/v1\/employee-overview\/users\/([^/]+)$/)
  if (employeeMatch && method === 'GET') {
    send(
      200,
      await overview.getEmployeeDetail(actor, decodeId(employeeMatch[1], fail), periodQuery(url)),
    )
    return true
  }
  const performanceMatch = url.pathname.match(
    /^\/api\/v1\/employee-overview\/users\/([^/]+)\/performance$/,
  )
  if (performanceMatch && method === 'GET') {
    send(200, await overview.getPerformanceAnalytics(actor, decodeId(performanceMatch[1], fail)))
    return true
  }
  return false
}
