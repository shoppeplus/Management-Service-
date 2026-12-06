export async function handleRoute({ request, url, actor, business, readJson, send, pathId }) {
  const { method } = request

  if (url.pathname === '/api/v1/inbox' && method === 'GET') {
    send(200, business.inbox(actor))
    return true
  }
  if (url.pathname === '/api/v1/operations' && method === 'GET') {
    send(200, business.operations(actor))
    return true
  }
  if (url.pathname === '/api/v1/customers' && method === 'POST') {
    send(201, business.createCustomer(actor, await readJson()))
    return true
  }
  const customerMatch = url.pathname.match(/^\/api\/v1\/customers\/([^/]+)$/)
  if (customerMatch && method === 'PATCH') {
    send(200, business.updateCustomer(actor, pathId(customerMatch[1]), await readJson()))
    return true
  }
  const conversationMatch = url.pathname.match(/^\/api\/v1\/conversations\/([^/]+)$/)
  if (conversationMatch && method === 'PATCH') {
    send(200, business.updateConversation(actor, pathId(conversationMatch[1]), await readJson()))
    return true
  }
  const messageMatch = url.pathname.match(/^\/api\/v1\/conversations\/([^/]+)\/messages$/)
  if (messageMatch && method === 'POST') {
    send(201, await business.sendMessage(actor, pathId(messageMatch[1]), await readJson()))
    return true
  }
  if (url.pathname === '/api/v1/integrations/channels' && method === 'GET') {
    send(200, business.listConnections(actor))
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
    const body = await readJson()
    send(200, await business.syncConnection(actor, pathId(syncMatch[1]), body.requestId))
    return true
  }
  if (url.pathname === '/api/v1/operations/customers' && method === 'GET') {
    send(200, business.operations(actor))
    return true
  }
  const profileMatch = url.pathname.match(/^\/api\/v1\/operations\/customers\/([^/]+)\/profile$/)
  if (profileMatch && method === 'PATCH') {
    send(200, business.updateCustomerProfile(actor, pathId(profileMatch[1]), await readJson()))
    return true
  }
  const customerNoteMatch = url.pathname.match(/^\/api\/v1\/operations\/customers\/([^/]+)\/notes$/)
  if (customerNoteMatch && method === 'POST') {
    send(200, business.addCustomerNote(actor, pathId(customerNoteMatch[1]), await readJson()))
    return true
  }
  if (url.pathname === '/api/v1/operations/orders' && method === 'POST') {
    send(201, business.createOrder(actor, await readJson()))
    return true
  }
  const orderStatusMatch = url.pathname.match(/^\/api\/v1\/operations\/orders\/([^/]+)\/status$/)
  if (orderStatusMatch && method === 'POST') {
    send(200, business.changeOrderStatus(actor, pathId(orderStatusMatch[1]), await readJson()))
    return true
  }
  const orderPaymentMatch = url.pathname.match(/^\/api\/v1\/operations\/orders\/([^/]+)\/payment$/)
  if (orderPaymentMatch && method === 'POST') {
    send(200, business.changePaymentStatus(actor, pathId(orderPaymentMatch[1]), await readJson()))
    return true
  }
  if (url.pathname === '/api/v1/operations/shipments' && method === 'POST') {
    send(201, business.createShipment(actor, await readJson()))
    return true
  }
  const shipmentEventMatch = url.pathname.match(
    /^\/api\/v1\/operations\/shipments\/([^/]+)\/events$/,
  )
  if (shipmentEventMatch && method === 'POST') {
    send(200, business.advanceShipment(actor, pathId(shipmentEventMatch[1]), await readJson()))
    return true
  }
  if (url.pathname === '/api/v1/operations/tickets' && method === 'POST') {
    send(201, business.createTicket(actor, await readJson()))
    return true
  }
  const ticketMatch = url.pathname.match(/^\/api\/v1\/operations\/tickets\/([^/]+)$/)
  if (ticketMatch && method === 'PATCH') {
    send(200, business.updateTicket(actor, pathId(ticketMatch[1]), await readJson()))
    return true
  }
  const ticketCommentMatch = url.pathname.match(
    /^\/api\/v1\/operations\/tickets\/([^/]+)\/comments$/,
  )
  if (ticketCommentMatch && method === 'POST') {
    send(200, business.addTicketComment(actor, pathId(ticketCommentMatch[1]), await readJson()))
    return true
  }

  return false
}
