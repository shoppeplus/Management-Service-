import { createChannelDistributionService } from './service.mjs'
import {
  adminConnectionSettingsSchema,
  distributionSchema,
  parseChannelDistributionPayload,
  parseConnectionId,
} from './schema.mjs'

const routePrefix = '/api/v1/channel-distribution'

export async function handleRoute({ request, url, actor, db, send, pathId, readJson }) {
  const distribution = createChannelDistributionService(db)
  if (url.pathname === routePrefix && request.method === 'GET') {
    send(200, distribution.list(actor))
    return true
  }

  const connectionMatch = url.pathname.match(
    /^\/api\/v1\/channel-distribution\/connections\/([^/]+)$/,
  )
  if (connectionMatch && request.method === 'PATCH') {
    const connectionId = parseConnectionId(pathId(connectionMatch[1]))
    const input = parseChannelDistributionPayload(adminConnectionSettingsSchema, await readJson())
    send(200, distribution.updateConnectionSettings(actor, connectionId, input))
    return true
  }

  const actionMatch = url.pathname.match(
    /^\/api\/v1\/channel-distribution\/connections\/([^/]+)\/(preview|distribute)$/,
  )
  if (actionMatch && request.method === 'POST') {
    const connectionId = parseConnectionId(pathId(actionMatch[1]))
    const input = parseChannelDistributionPayload(distributionSchema, await readJson())
    const result =
      actionMatch[2] === 'preview'
        ? distribution.preview(actor, connectionId, input)
        : distribution.distribute(actor, connectionId, input)
    send(200, result)
    return true
  }

  return false
}
