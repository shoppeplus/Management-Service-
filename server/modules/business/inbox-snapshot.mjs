import { avatarColors, channelIds, parse } from './helpers.mjs'

export function createInboxSnapshot({
  requirePermission,
  getCategoryScope,
  stamp,
  get,
  all,
  conversationIsInScope,
  tenantClassificationSettings,
  customerView,
  relatedCustomerIds,
}) {
  const inboxCursor = async (actor) => {
    await requirePermission(actor, 'inbox.read')
    const [watermark, { newCustomerWindowDays }] = await Promise.all([
      get(
        `SELECT
          (SELECT COUNT(*) FROM conversations WHERE tenant_id=?) AS conversation_count,
          (SELECT MAX(last_message_at) FROM conversations WHERE tenant_id=?) AS conversation_last_message_at,
          (SELECT MAX(updated_at) FROM conversations WHERE tenant_id=?) AS conversation_updated_at,
          (SELECT COUNT(*) FROM messages WHERE tenant_id=?) AS message_count,
          (SELECT MAX(sent_at) FROM messages WHERE tenant_id=?) AS message_sent_at,
          (SELECT MAX(updated_at) FROM customers WHERE tenant_id=?) AS customer_updated_at,
          (SELECT MAX(updated_at) FROM channel_connections WHERE tenant_id=?) AS connection_updated_at,
          (SELECT MAX(updated_at) FROM customer_profiles WHERE tenant_id=?) AS profile_updated_at,
          (SELECT MAX(updated_at) FROM users WHERE tenant_id=?) AS user_updated_at`,
        actor.tenantId,
        actor.tenantId,
        actor.tenantId,
        actor.tenantId,
        actor.tenantId,
        actor.tenantId,
        actor.tenantId,
        actor.tenantId,
        actor.tenantId,
      ),
      tenantClassificationSettings(actor.tenantId),
    ])
    return JSON.stringify({ ...watermark, newCustomerWindowDays })
  }

  const inboxSnapshot = async (
    actor,
    includeConversationId = null,
    scopeOverride = null,
    internalScopeCheck = false,
  ) => {
    if (!internalScopeCheck) await requirePermission(actor, 'inbox.read')
    const [
      scope,
      settings,
      profileRows,
      customers,
      userRows,
      teams,
      connectionRowsRaw,
      messageRows,
      conversationRows,
    ] = await Promise.all([
      scopeOverride ? Promise.resolve(scopeOverride) : getCategoryScope(actor),
      tenantClassificationSettings(actor.tenantId),
      all(
        'SELECT customer_id,first_inbound_at,potential_status,potential_updated_by,potential_updated_at FROM customer_profiles WHERE tenant_id=?',
        actor.tenantId,
      ),
      all('SELECT * FROM customers WHERE tenant_id=? ORDER BY name,id', actor.tenantId),
      all('SELECT id,name,active FROM users WHERE tenant_id=? ORDER BY name,id', actor.tenantId),
      all(
        'SELECT id,name FROM teams WHERE tenant_id=? AND active=1 ORDER BY name,id',
        actor.tenantId,
      ),
      all(
        'SELECT * FROM channel_connections WHERE tenant_id=? ORDER BY channel,account_name,id',
        actor.tenantId,
      ),
      all('SELECT * FROM messages WHERE tenant_id=? ORDER BY sent_at,id', actor.tenantId),
      all(
        'SELECT * FROM conversations WHERE tenant_id=? ORDER BY last_message_at DESC,id',
        actor.tenantId,
      ),
    ])
    const { newCustomerWindowDays } = settings
    const snapshotAt = stamp()
    const profilesByCustomer = new Map(profileRows.map((profile) => [profile.customer_id, profile]))
    const agents = userRows.map((row, index) => ({
      id: row.id,
      name: row.name,
      initials: row.name
        .trim()
        .split(/\s+/)
        .slice(-2)
        .map((part) => part[0] ?? '')
        .join('')
        .toUpperCase(),
      color: avatarColors[index % avatarColors.length],
    }))
    const connections = connectionRowsRaw
      .filter((row) => channelIds.includes(row.channel))
      .map((row) => ({
        id: row.id,
        channel: row.channel,
        accountName: row.account_name,
        status: row.status,
        lastSyncedAt: row.last_synced_at,
        detail: row.detail,
      }))
    const messages = new Map()
    for (const row of messageRows) {
      const list = messages.get(row.conversation_id) ?? []
      list.push({
        id: row.id,
        type: row.type,
        origin: row.origin ?? 'human',
        text: row.text,
        sentAt: row.sent_at,
        delivery: row.delivery,
        deliveryStatus: row.delivery_status ?? 'sent',
        ...(row.author_name ? { authorName: row.author_name } : {}),
        ...(parse(row.attachments_json).length ? { attachments: parse(row.attachments_json) } : {}),
      })
      messages.set(row.conversation_id, list)
    }
    const conversations = conversationRows
      .filter((row) => channelIds.includes(row.channel))
      .map((row) => ({
        id: row.id,
        customerId: row.customer_id,
        channel: row.channel,
        status: row.status,
        priority: row.priority,
        assigneeId: row.assignee_id,
        teamId: row.team_id,
        subject: row.subject,
        unread: row.unread,
        lastMessageAt: row.last_message_at,
        dueAt: row.due_at,
        sourceUrl: row.source_url,
        ...(row.connection_id ? { connectionId: row.connection_id } : {}),
        ...(row.external_id ? { externalId: row.external_id } : {}),
        ...(row.shop_id ? { shopId: row.shop_id } : {}),
        tags: parse(row.tags_json),
        mentioned: Boolean(row.mentioned),
        bot: Boolean(row.bot),
        messages: messages.get(row.id) ?? [],
      }))
    const visibleConversations = []
    for (const conversation of conversations) {
      const inScope = await conversationIsInScope(
        scope,
        {
          id: conversation.id,
          assignee_id: conversation.assigneeId,
          channel: conversation.channel,
          connection_id: conversation.connectionId,
          shop_id: conversation.shopId,
          subject: conversation.subject,
          tags_json: JSON.stringify(conversation.tags),
        },
        actor.tenantId,
        conversation.messages,
      )
      if (
        inScope ||
        (conversation.id === includeConversationId &&
          (!['F1', 'F2'].includes(scope.tier) || !conversation.connectionId))
      )
        visibleConversations.push(conversation)
    }
    const visibleCustomerIds = new Set([
      ...visibleConversations.map((conversation) => conversation.customerId),
      ...(scope.isTenantWide ? [] : await relatedCustomerIds(actor, scope)),
    ])
    const visibleCustomers = await Promise.all(
      customers
        .filter((customer) => scope.isTenantWide || visibleCustomerIds.has(customer.id))
        .map((customer) =>
          customerView(
            customer,
            profilesByCustomer.get(customer.id),
            newCustomerWindowDays,
            snapshotAt,
          ),
        ),
    )
    return {
      customers: visibleCustomers,
      conversations: visibleConversations,
      agents,
      teams,
      newCustomerWindowDays,
      connections: scope.isTenantWide
        ? connections
        : connections.filter((connection) => scope.connectionIds.has(connection.id)),
    }
  }
  return { inboxSnapshot, inboxCursor }
}
