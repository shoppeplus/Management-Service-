import { createChannelDistributionService } from './service.mjs'
import {
  adminConnectionSettingsSchema,
  distributionSchema,
  parseChannelDistributionPayload,
  parseConnectionId,
} from './schema.mjs'

const routePrefix = '/api/v1/channel-distribution'
const serviceCache = new WeakMap()
const getService = (db) => {
  let service = serviceCache.get(db)
  if (!service) {
    service = createChannelDistributionService(db)
    serviceCache.set(db, service)
  }
  return service
}

export async function handleRoute({ request, url, actor, db, send, pathId, readJson }) {
  if (url.pathname === routePrefix && request.method === 'GET') {
    send(200, await getService(db).list(actor))
    return true
  }

  const connectionMatch = url.pathname.match(
    /^\/api\/v1\/channel-distribution\/connections\/([^/]+)$/,
  )
  if (connectionMatch && request.method === 'PATCH') {
    const connectionId = parseConnectionId(pathId(connectionMatch[1]))
    const input = parseChannelDistributionPayload(adminConnectionSettingsSchema, await readJson())
    send(200, await getService(db).updateConnectionSettings(actor, connectionId, input))
    return true
  }

  const actionMatch = url.pathname.match(
    /^\/api\/v1\/channel-distribution\/connections\/([^/]+)\/(preview|distribute)$/,
  )
  if (actionMatch && request.method === 'POST') {
    const connectionId = parseConnectionId(pathId(actionMatch[1]))
    const input = parseChannelDistributionPayload(distributionSchema, await readJson())
    const distribution = getService(db)
    const result =
      actionMatch[2] === 'preview'
        ? await distribution.preview(actor, connectionId, input)
        : await distribution.distribute(actor, connectionId, input)
    send(200, result)
    return true
  }

  return false
}
