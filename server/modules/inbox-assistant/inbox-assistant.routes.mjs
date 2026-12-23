import { createInboxAssistant } from './service.mjs'
import { getFacebookMessengerService } from '../facebook-messenger/service.mjs'
import {
  parseAssistantSettings,
  parseConversationAssistantSettings,
  parseConversationId,
  parseEscalationId,
  parseEmptyAssistantInput,
} from './schema.mjs'

const basePath = '/api/v1/inbox-assistant'

function decodeConversationId(value) {
  try {
    return parseConversationId(decodeURIComponent(value))
  } catch (error) {
    if (error?.code === 'INVALID_PATH') throw error
    const invalid = new Error('Đường dẫn hội thoại không hợp lệ.')
    invalid.status = 400
    invalid.code = 'INVALID_PATH'
    throw invalid
  }
}

function decodeEscalationId(value) {
  try {
    return parseEscalationId(decodeURIComponent(value))
  } catch (error) {
    if (error?.code === 'INVALID_PATH') throw error
    const invalid = new Error('Đường dẫn mục bàn giao không hợp lệ.')
    invalid.status = 400
    invalid.code = 'INVALID_PATH'
    throw invalid
  }
}

const serviceCache = new WeakMap()

const getAssistantService = (db, business, integrations, facebookMessenger) => {
  const cached = serviceCache.get(db)
  if (
    cached &&
    cached.business === business &&
    cached.integrations === integrations &&
    cached.facebookMessenger === facebookMessenger
  ) {
    return cached.instance
  }
  const instance = createInboxAssistant(db, { business, integrations, facebookMessenger })
  serviceCache.set(db, { business, integrations, facebookMessenger, instance })
  return instance
}

export async function handleRoute({
  request,
  url,
  actor,
  db,
  business,
  integrations,
  facebookMessenger,
  readJson,
  send,
}) {
  if (!url.pathname.startsWith(basePath)) return false
  const { method } = request
  const assistant = getAssistantService(
    db,
    business,
    integrations,
    facebookMessenger || getFacebookMessengerService(db),
  )

  if (url.pathname === `${basePath}/escalations` && method === 'GET') {
    send(200, await assistant.listEscalations(actor))
    return true
  }

  const resolveEscalationMatch = url.pathname.match(
    /^\/api\/v1\/inbox-assistant\/escalations\/([^/]+)\/resolve$/,
  )
  if (resolveEscalationMatch && method === 'POST') {
    parseEmptyAssistantInput(await readJson())
    send(
      200,
      await assistant.resolveEscalation(actor, decodeEscalationId(resolveEscalationMatch[1])),
    )
    return true
  }

  if (url.pathname === `${basePath}/settings` && method === 'GET') {
    send(200, await assistant.getSettings(actor))
    return true
  }

  if (url.pathname === `${basePath}/settings` && method === 'PUT') {
    const input = parseAssistantSettings(await readJson())
    send(200, await assistant.updateSettings(actor, input))
    return true
  }

  const suggestionMatch = url.pathname.match(
    /^\/api\/v1\/inbox-assistant\/conversations\/([^/]+)\/suggestion$/,
  )
  if (suggestionMatch && method === 'POST') {
    parseEmptyAssistantInput(await readJson())
    const conversationId = decodeConversationId(suggestionMatch[1])
    send(200, await assistant.suggestReply(actor, conversationId))
    return true
  }

  const settingsMatch = url.pathname.match(
    /^\/api\/v1\/inbox-assistant\/conversations\/([^/]+)\/settings$/,
  )
  if (settingsMatch && method === 'GET') {
    send(
      200,
      await assistant.getConversationSettings(actor, decodeConversationId(settingsMatch[1])),
    )
    return true
  }
  if (settingsMatch && method === 'PUT') {
    const conversationId = decodeConversationId(settingsMatch[1])
    const input = parseConversationAssistantSettings(await readJson())
    send(200, await assistant.setConversationEnabled(actor, conversationId, input))
    return true
  }

  if (url.pathname === `${basePath}/jobs/process` && method === 'POST') {
    parseEmptyAssistantInput(await readJson())
    send(200, await assistant.processDueJobs(actor))
    return true
  }

  return false
}
