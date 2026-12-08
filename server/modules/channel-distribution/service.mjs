import { randomUUID } from 'node:crypto'
import { DomainError, transaction } from '../../database.mjs'
import {
  adminConnectionSettingsSchema,
  distributionSchema,
  parseChannelDistributionPayload,
} from './schema.mjs'
import * as repo from './repository.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export function createChannelDistributionService(db, { now = () => new Date() } = {}) {
  const timestamp = () => now().toISOString()
  const requireRole = (actor, roles) => {
    const user = actor && repo.findActiveUser(db, actor.tenantId, actor.userId)
    if (!user || user.role !== actor.role)
      fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    if (!roles.includes(user.role))
      fail(403, 'FORBIDDEN', 'Bạn không có quyền quản lý phân bổ kênh.')
    return user
  }
  const requireChannel = (tenantId, connectionId) => {
    const channel = repo.findConnectedChannel(db, tenantId, connectionId)
    if (!channel) fail(404, 'NOT_FOUND', 'Không tìm thấy kênh đang kết nối.')
    return channel
  }
  const audit = (actor, action, connectionId, details) =>
    repo.insertAudit(db, {
      id: randomUUID(),
      tenantId: actor.tenantId,
      actorId: actor.userId,
      action,
      entityId: connectionId,
      details,
      createdAt: timestamp(),
    })
  const leadConnectionView = (actor, connection) => {
    const saleIds = repo.listLeaderSaleIds(db, actor.tenantId, connection.id, actor.userId)
    const sales = repo.listTeamSales(db, actor.tenantId, actor.userId)
    const saleIdsForCounts = sales.map((sale) => sale.id)
    const counts = repo.listCurrentOpenCounts(db, actor.tenantId, connection.id, saleIdsForCounts)
    return {
      ...connection,
      categories: repo.listConnectionCategories(db, actor.tenantId, connection.id),
      saleIds,
      sales: sales.map((sale) => ({
        ...sale,
        currentOpenCount: counts.get(sale.id) ?? 0,
      })),
      unassignedOpenCount: repo.countOpenUnassigned(db, actor.tenantId, connection.id),
      lastSaleId: repo.getDistributionCursor(db, actor.tenantId, connection.id),
    }
  }

  const listSnapshot = (actor) => {
    const user = requireRole(actor, ['owner', 'admin', 'manager'])
    if (user.role === 'manager') {
      return {
        role: 'manager',
        connections: repo
          .listLeaderConnections(db, actor.tenantId, actor.userId)
          .map((connection) => leadConnectionView(actor, connection)),
        salesOptions: repo.listTeamSales(db, actor.tenantId, actor.userId),
      }
    }
    return {
      role: 'admin',
      categories: repo.listCategoryOptions(db, actor.tenantId),
      leaders: repo.listActiveLeads(db, actor.tenantId),
      connections: repo.listConnectedChannels(db, actor.tenantId).map((connection) => ({
        ...connection,
        categories: repo.listConnectionCategories(db, actor.tenantId, connection.id),
        leaderIds: repo.listConnectionLeads(db, actor.tenantId, connection.id),
      })),
    }
  }

  return {
    list: listSnapshot,
    updateConnectionSettings(actor, connectionId, input) {
      requireRole(actor, ['owner', 'admin'])
      const { categories, leaderIds } = parseChannelDistributionPayload(
        adminConnectionSettingsSchema,
        input,
      )
      let normalizedCategories = []
      transaction(db, () => {
        requireRole(actor, ['owner', 'admin'])
        requireChannel(actor.tenantId, connectionId)
        const categoryByNormalized = new Map(
          repo
            .listCategoryOptions(db, actor.tenantId)
            .map((category) => [category.trim().toLocaleLowerCase('en'), category]),
        )
        normalizedCategories = categories.map((category) =>
          categoryByNormalized.get(category.toLocaleLowerCase('en')),
        )
        if (normalizedCategories.some((category) => !category))
          fail(422, 'INVALID_CATEGORY', 'Danh mục không thuộc danh mục sản phẩm đang hoạt động.')
        const leads = repo.listActiveLeads(db, actor.tenantId)
        if (leaderIds.some((leaderId) => !leads.some((lead) => lead.id === leaderId)))
          fail(
            422,
            'INVALID_LEAD',
            'Chỉ có thể phân bổ cho Lead đang hoạt động trong doanh nghiệp.',
          )
        const existingLeadIds = repo.listConnectionLeads(db, actor.tenantId, connectionId)
        for (const leaderId of existingLeadIds) {
          if (!leaderIds.includes(leaderId)) {
            const removedSales = repo.removeLeadAllocation(
              db,
              actor.tenantId,
              connectionId,
              leaderId,
              timestamp(),
            )
            audit(actor, 'channel_distribution.lead_removed', connectionId, {
              leaderId,
              removedSaleIds: removedSales,
            })
          }
        }
        repo.upsertCategories(db, {
          tenantId: actor.tenantId,
          connectionId,
          categories: normalizedCategories,
          actorId: actor.userId,
          createdAt: timestamp(),
        })
        for (const leaderId of leaderIds) {
          repo.addLeadAllocation(db, {
            tenantId: actor.tenantId,
            connectionId,
            leaderId,
            actorId: actor.userId,
            createdAt: timestamp(),
          })
        }
        audit(actor, 'channel_distribution.settings_updated', connectionId, {
          categories: normalizedCategories,
          leaderIds,
        })
      })
      return listSnapshot(actor)
    },

    preview(actor, connectionId, input) {
      requireRole(actor, ['manager'])
      const { saleIds } = parseChannelDistributionPayload(distributionSchema, input)
      const connection = requireChannel(actor.tenantId, connectionId)
      const allowedConnection = repo
        .listLeaderConnections(db, actor.tenantId, actor.userId)
        .some((item) => item.id === connection.id)
      if (!allowedConnection) fail(404, 'NOT_FOUND', 'Không tìm thấy kênh được phân bổ.')
      const sales = repo.listTeamSales(db, actor.tenantId, actor.userId)
      if (saleIds.some((saleId) => !sales.some((sale) => sale.id === saleId)))
        fail(422, 'INVALID_SALE', 'Chỉ có thể chọn Sale đang hoạt động thuộc nhóm của Lead.')
      const projected = repo.previewDistribution(
        db,
        actor.tenantId,
        connectionId,
        saleIds,
        repo.countOpenUnassigned(db, actor.tenantId, connectionId),
        repo.getDistributionCursor(db, actor.tenantId, connectionId),
      )
      const current = repo.listCurrentOpenCounts(db, actor.tenantId, connectionId, saleIds)
      return {
        unassignedOpenCount: repo.countOpenUnassigned(db, actor.tenantId, connectionId),
        sales: saleIds.map((saleId) => ({
          id: saleId,
          currentOpenCount: current.get(saleId) ?? 0,
          projectedOpenCount: projected.get(saleId) ?? 0,
        })),
      }
    },

    distribute(actor, connectionId, input) {
      requireRole(actor, ['manager'])
      const { saleIds } = parseChannelDistributionPayload(distributionSchema, input)
      const updatedAt = timestamp()
      transaction(db, () => {
        requireRole(actor, ['manager'])
        requireChannel(actor.tenantId, connectionId)
        const isAllocated = repo
          .listLeaderConnections(db, actor.tenantId, actor.userId)
          .some((connection) => connection.id === connectionId)
        if (!isAllocated) fail(404, 'NOT_FOUND', 'Không tìm thấy kênh được phân bổ.')
        const sales = repo.listTeamSales(db, actor.tenantId, actor.userId)
        if (saleIds.some((saleId) => !sales.some((sale) => sale.id === saleId)))
          fail(422, 'INVALID_SALE', 'Chỉ có thể chọn Sale đang hoạt động thuộc nhóm của Lead.')
        const removedSaleIds = repo.replaceLeaderSales(db, {
          tenantId: actor.tenantId,
          connectionId,
          leaderId: actor.userId,
          saleIds,
          actorId: actor.userId,
          createdAt: updatedAt,
        })
        const assignedCounts = new Map(saleIds.map((saleId) => [saleId, 0]))
        const assignedConversations = []
        for (const conversationId of repo.listOpenUnassignedConversationIds(
          db,
          actor.tenantId,
          connectionId,
        )) {
          const saleId = repo.pickNextAssigneeForConnection(
            db,
            actor.tenantId,
            connectionId,
            updatedAt,
            saleIds,
          )
          if (!saleId) continue
          if (!repo.assignConversation(db, actor.tenantId, conversationId, saleId, updatedAt))
            continue
          assignedCounts.set(saleId, assignedCounts.get(saleId) + 1)
          assignedConversations.push({ conversationId, saleId })
        }
        audit(actor, 'channel_distribution.sales_distributed', connectionId, {
          saleIds,
          removedSaleIds,
          assignedCounts: Object.fromEntries(assignedCounts),
          assignedConversations,
        })
      })
      const connection = repo
        .listLeaderConnections(db, actor.tenantId, actor.userId)
        .find((item) => item.id === connectionId)
      if (!connection) fail(404, 'NOT_FOUND', 'Không tìm thấy kênh được phân bổ.')
      return leadConnectionView(actor, connection)
    },
  }
}
