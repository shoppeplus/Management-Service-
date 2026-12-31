import { createNotificationService } from './service.mjs'
import { empty, parse } from './schema.mjs'

const prefix = '/api/v1/notifications'
const serviceCache = new WeakMap()
const getService = (db) => {
  let service = serviceCache.get(db)
  if (!service) {
    service = createNotificationService(db)
    serviceCache.set(db, service)
  }
  return service
}

export async function handleRoute({ request, url, db, actor, readJson, send, pathId }) {
  const path = url.pathname
  if (path !== prefix && !path.startsWith(prefix + '/')) return false
  const method = request.method
  const service = getService(db)
  const query = Object.fromEntries(url.searchParams)
  if (path === prefix && method === 'GET') {
    send(200, await service.list(actor, query))
    return true
  }
  parse(empty, query)
  const noBody = async () => {
    if (request.headers?.['transfer-encoding'] || Number(request.headers?.['content-length']) > 0)
      parse(empty, await readJson())
  }
  if (path === prefix + '/preferences' && method === 'GET')
    send(200, await service.preferences(actor))
  else if (path === prefix + '/preferences' && method === 'PUT')
    send(200, await service.savePreferences(actor, await readJson()))
  else if (path === prefix + '/read-all' && method === 'POST') {
    await noBody()
    send(200, await service.readAll(actor))
  } else if (path === prefix + '/hide-all' && method === 'POST') {
    await noBody()
    send(200, await service.hideAll(actor))
  } else {
    const match = path.slice(prefix.length).match(/^\/([^/]+)\/(read|hide)$/)
    if (!match || method !== 'PATCH') return false
    const id = pathId(match[1])
    if (match[2] === 'read') send(200, await service.read(actor, id, await readJson()))
    else {
      await noBody()
      send(200, await service.hide(actor, id))
    }
  }
  return true
}
