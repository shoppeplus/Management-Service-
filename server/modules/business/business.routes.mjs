import { notifyRealtimeChange } from '../realtime/service.mjs'
import {
  customerClassificationSettingsSchema,
  customerInputSchema,
  customerNoteSchema,
  customerPatchSchema,
  customerPotentialSchema,
  customerProfilePatchSchema,
  conversationPatchSchema,
  createOrderSchema,
  createShipmentSchema,
  createTicketSchema,
  connectionSyncSchema,
  messageInputSchema,
  orderStatusSchema,
  parseBusinessPayload,
  paymentStatusSchema,
  shipmentEventSchema,
  ticketNoteSchema,
  ticketPatchSchema,
} from './schema.mjs'

export async function handleRoute({ request, url, actor, db, business, readJson, send, pathId }) {
  const { method } = request

  if (url.pathname === '/api/v1/inbox' && method === 'GET') {
    const cursor = await business.inboxCursor(actor)
    const knownCursor = url.searchParams.get('knownCursor')
    if (knownCursor !== null && knownCursor === cursor) {
      send(200, { unchanged: true, cursor })
      return true
    }
    send(200, { ...(await business.inbox(actor)), cursor })
    return true
  }
  if (url.pathname === '/api/v1/operations' && method === 'GET') {
    send(200, await business.operations(actor))
    return true
  }
  if (
    url.pathname === '/api/v1/operations/customer-classification-settings' &&
    method === 'PATCH'
  ) {
    const body = parseBusinessPayload(customerClassificationSettingsSchema, await readJson())
    send(200, await business.updateNewCustomerWindowDays(actor, body))
    return true
  }
  if (url.pathname === '/api/v1/customers' && method === 'POST') {
    const body = parseBusinessPayload(customerInputSchema, await readJson())
    send(201, await business.createCustomer(actor, body))
    return true
  }
  const customerMatch = url.pathname.match(/^\/api\/v1\/customers\/([^/]+)$/)
  if (customerMatch && method === 'PATCH') {
    const body = parseBusinessPayload(customerPatchSchema, await readJson())
    send(200, await business.updateCustomer(actor, pathId(customerMatch[1]), body))
    return true
  }
  const conversationMatch = url.pathname.match(/^\/api\/v1\/conversations\/([^/]+)$/)
  if (conversationMatch && method === 'PATCH') {
    const body = parseBusinessPayload(conversationPatchSchema, await readJson())
    const updated = await business.updateConversation(actor, pathId(conversationMatch[1]), body)
    if (db) await notifyRealtimeChange(db, actor.tenantId, 'inbox')
    send(200, updated)
    return true
  }
  const messageMatch = url.pathname.match(/^\/api\/v1\/conversations\/([^/]+)\/messages$/)
  if (messageMatch && method === 'POST') {
    const body = parseBusinessPayload(messageInputSchema, await readJson())
    const updated = await business.sendMessage(actor, pathId(messageMatch[1]), body)
    if (db) await notifyRealtimeChange(db, actor.tenantId, 'inbox')
    send(201, updated)
    return true
  }
  if (url.pathname === '/api/v1/integrations/channels' && method === 'GET') {
    send(200, await business.listConnections(actor))
    return true
  }
  const authorizeMatch = url.pathname.match(
    /^\/api\/v1\/integrations\/channels\/([^/]+)\/authorize$/,
  )
  if (authorizeMatch && method === 'POST') {
    send(200, await business.beginChannelConnection(actor, pathId(authorizeMatch[1])))
    return true
  }
  const syncMatch = url.pathname.match(/^\/api\/v1\/integrations\/channels\/([^/]+)\/sync$/)
  if (syncMatch && method === 'POST') {
    const body = parseBusinessPayload(connectionSyncSchema, await readJson())
    const result = await business.syncConnection(actor, pathId(syncMatch[1]), body.requestId)
    if (db) await notifyRealtimeChange(db, actor.tenantId, 'inbox')
    send(200, result)
    return true
  }
  if (url.pathname === '/api/v1/operations/customers' && method === 'GET') {
    send(200, await business.operations(actor))
    return true
  }
  const profileMatch = url.pathname.match(/^\/api\/v1\/operations\/customers\/([^/]+)\/profile$/)
  if (profileMatch && method === 'PATCH') {
    const body = parseBusinessPayload(customerProfilePatchSchema, await readJson())
    send(200, await business.updateCustomerProfile(actor, pathId(profileMatch[1]), body))
    return true
  }
  const potentialMatch = url.pathname.match(
    /^\/api\/v1\/operations\/customers\/([^/]+)\/potential$/,
  )
  if (potentialMatch && method === 'PATCH') {
    const body = parseBusinessPayload(customerPotentialSchema, await readJson())
    send(200, await business.updateCustomerPotential(actor, pathId(potentialMatch[1]), body))
    return true
  }
  const customerNoteMatch = url.pathname.match(/^\/api\/v1\/operations\/customers\/([^/]+)\/notes$/)
  if (customerNoteMatch && method === 'POST') {
    const body = parseBusinessPayload(customerNoteSchema, await readJson())
    send(200, await business.addCustomerNote(actor, pathId(customerNoteMatch[1]), body))
    return true
  }
  if (url.pathname === '/api/v1/operations/orders' && method === 'POST') {
    const body = parseBusinessPayload(createOrderSchema, await readJson())
    send(201, await business.createOrder(actor, body))
    return true
  }
  const orderStatusMatch = url.pathname.match(/^\/api\/v1\/operations\/orders\/([^/]+)\/status$/)
  if (orderStatusMatch && method === 'POST') {
    const body = parseBusinessPayload(orderStatusSchema, await readJson())
    send(200, await business.changeOrderStatus(actor, pathId(orderStatusMatch[1]), body))
    return true
  }
  const orderPaymentMatch = url.pathname.match(/^\/api\/v1\/operations\/orders\/([^/]+)\/payment$/)
  if (orderPaymentMatch && method === 'POST') {
    const body = parseBusinessPayload(paymentStatusSchema, await readJson())
    send(200, await business.changePaymentStatus(actor, pathId(orderPaymentMatch[1]), body))
    return true
  }
  if (url.pathname === '/api/v1/operations/shipments' && method === 'POST') {
    const body = parseBusinessPayload(createShipmentSchema, await readJson())
    send(201, await business.createShipment(actor, body))
    return true
  }
  const shipmentEventMatch = url.pathname.match(
    /^\/api\/v1\/operations\/shipments\/([^/]+)\/events$/,
  )
  if (shipmentEventMatch && method === 'POST') {
    const body = parseBusinessPayload(shipmentEventSchema, await readJson())
    send(200, await business.advanceShipment(actor, pathId(shipmentEventMatch[1]), body))
    return true
  }
  if (url.pathname === '/api/v1/operations/tickets' && method === 'POST') {
    const body = parseBusinessPayload(createTicketSchema, await readJson())
    send(201, await business.createTicket(actor, body))
    return true
  }
  const ticketMatch = url.pathname.match(/^\/api\/v1\/operations\/tickets\/([^/]+)$/)
  if (ticketMatch && method === 'PATCH') {
    const body = parseBusinessPayload(ticketPatchSchema, await readJson())
    send(200, await business.updateTicket(actor, pathId(ticketMatch[1]), body))
    return true
  }
  const ticketCommentMatch = url.pathname.match(
    /^\/api\/v1\/operations\/tickets\/([^/]+)\/comments$/,
  )
  if (ticketCommentMatch && method === 'POST') {
    const body = parseBusinessPayload(ticketNoteSchema, await readJson())
    send(200, await business.addTicketComment(actor, pathId(ticketCommentMatch[1]), body))
    return true
  }

  return false
}
