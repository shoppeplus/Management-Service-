import { createInboxAssistant } from './service.mjs'
import {
  parseAssistantSettings,
  parseConversationAssistantSettings,
  parseConversationId,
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

export async function handleRoute({
  request,
  url,
  actor,
  db,
  business,
  integrations,
  readJson,
  send,
}) {
  const { method } = request
  const assistant = createInboxAssistant(db, { business, integrations })

  if (url.pathname === `${basePath}/escalations` && method === 'GET') {
    send(200, assistant.listEscalations(actor))
    return true
  }

  if (url.pathname === `${basePath}/settings` && method === 'GET') {
    send(200, assistant.getSettings(actor))
    return true
  }

  if (url.pathname === `${basePath}/settings` && method === 'PUT') {
    const input = parseAssistantSettings(await readJson())
    send(200, assistant.updateSettings(actor, input))
    return true
  }

  const settingsMatch = url.pathname.match(
    /^\/api\/v1\/inbox-assistant\/conversations\/([^/]+)\/settings$/,
  )
  if (settingsMatch && method === 'GET') {
    send(200, assistant.getConversationSettings(actor, decodeConversationId(settingsMatch[1])))
    return true
  }
  if (settingsMatch && method === 'PUT') {
    const conversationId = decodeConversationId(settingsMatch[1])
    const input = parseConversationAssistantSettings(await readJson())
    send(200, assistant.setConversationEnabled(actor, conversationId, input))
    return true
  }

  const copilotMatch = url.pathname.match(
    /^\/api\/v1\/inbox-assistant\/conversations\/([^/]+)\/copilot$/,
  )
  if (copilotMatch && method === 'POST') {
    const conversationId = decodeConversationId(copilotMatch[1])
    parseEmptyAssistantInput(await readJson())
    send(200, await assistant.generateSuggestion(actor, conversationId))
    return true
  }

  if (url.pathname === `${basePath}/jobs/process` && method === 'POST') {
    parseEmptyAssistantInput(await readJson())
    send(200, await assistant.processDueJobs(actor))
    return true
  }

  return false
}
