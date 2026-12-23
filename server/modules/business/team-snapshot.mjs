import { fail } from './helpers.mjs'

export function createTeamSnapshot({
  requirePermission,
  getCategoryScope,
  all,
  operationsSnapshot,
  inboxSnapshot,
  customerView,
}) {
  const teamOperationsSnapshot = async (actor) => {
    await requirePermission(actor, 'operations.read')
    if (actor.role !== 'manager')
      fail(403, 'FORBIDDEN', 'Chỉ Leader được truy cập dữ liệu vận hành theo nhóm.')
    const scope = await getCategoryScope(actor)
    if (scope.isTenantWide)
      fail(403, 'FORBIDDEN', 'Leader chỉ được truy cập dữ liệu trong phạm vi nhóm.')
    const [rawOperations, scopedInbox, allCustomers] = await Promise.all([
      operationsSnapshot(actor),
      inboxSnapshot(actor, null, scope, true),
      all('SELECT * FROM customers WHERE tenant_id=? ORDER BY name,id', actor.tenantId),
    ])
    const visibleConversationIds = new Set(
      scopedInbox.conversations.map((conversation) => conversation.id),
    )
    const operations = {
      ...rawOperations,
      orders: rawOperations.orders.map((order) => {
        if (!order.conversationId || visibleConversationIds.has(order.conversationId)) return order
        const scopedOrder = { ...order }
        delete scopedOrder.conversationId
        return scopedOrder
      }),
      tickets: rawOperations.tickets.map((ticket) =>
        ticket.conversationId && !visibleConversationIds.has(ticket.conversationId)
          ? { ...ticket, conversationId: null }
          : ticket,
      ),
    }
    const customerIds = new Set([
      ...scopedInbox.customers.map((customer) => customer.id),
      ...operations.customerProfiles.map((profile) => profile.customerId),
    ])
    const customers = await Promise.all(
      allCustomers
        .filter((customer) => customerIds.has(customer.id))
        .map((customer) => customerView(customer)),
    )
    const agentIds = new Set(scope.userIds)
    for (const conversation of scopedInbox.conversations)
      if (conversation.assigneeId) agentIds.add(conversation.assigneeId)
    for (const profile of operations.customerProfiles) {
      if (profile.ownerId) agentIds.add(profile.ownerId)
      for (const note of profile.notes) agentIds.add(note.authorId)
    }
    for (const order of operations.orders) agentIds.add(order.createdBy)
    for (const ticket of operations.tickets) {
      if (ticket.assigneeId) agentIds.add(ticket.assigneeId)
      for (const comment of ticket.comments) agentIds.add(comment.authorId)
    }
    for (const event of operations.auditEvents) agentIds.add(event.actorId)
    const teamIds = new Set(
      scopedInbox.conversations.flatMap((conversation) =>
        conversation.teamId ? [conversation.teamId] : [],
      ),
    )
    return {
      inbox: {
        customers,
        conversations: scopedInbox.conversations,
        agents: scopedInbox.agents.filter((agent) => agentIds.has(agent.id)),
        teams: scopedInbox.teams.filter((team) => teamIds.has(team.id)),
        newCustomerWindowDays: scopedInbox.newCustomerWindowDays,
      },
      operations,
    }
  }
  return { teamOperationsSnapshot }
}
