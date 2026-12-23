import { createHash, randomUUID } from 'node:crypto'
import { hasAdminCapabilityAsync } from '../../access-control.mjs'
import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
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
  const asyncDb = createAsyncDatabase(db)
  const timestamp = () => now().toISOString()

  const requireRole = async (actor, roles, executor = asyncDb) => {
    const user = actor && (await repo.findActiveUser(executor, actor.tenantId, actor.userId))
    if (!user || user.role !== actor.role)
      fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    if (!roles.includes(user.role))
      fail(403, 'FORBIDDEN', 'Bạn không có quyền quản lý phân bổ kênh.')
    return user
  }

  const requireAdminChannelAccess = async (actor, executor = asyncDb) => {
    const user = actor && (await repo.findActiveUser(executor, actor.tenantId, actor.userId))
    if (!user || user.role !== actor.role)
      fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    const allowed = await hasAdminCapabilityAsync(
      executor,
      { ...actor, role: user.role },
      'integrations.manage',
    )
    if (!allowed) fail(403, 'FORBIDDEN', 'Bạn không có quyền quản lý phân bổ kênh.')
    return user
  }

  const requireChannel = async (tenantId, connectionId, executor = asyncDb) => {
    const channel = await repo.findConnectedChannel(executor, tenantId, connectionId)
    if (!channel) fail(404, 'NOT_FOUND', 'Không tìm thấy kênh đang kết nối.')
    return channel
  }

  const audit = (actor, action, connectionId, details, executor = asyncDb) =>
    repo.insertAudit(executor, {
      id: randomUUID(),
      tenantId: actor.tenantId,
      actorId: actor.userId,
      action,
      entityId: connectionId,
      details,
      createdAt: timestamp(),
    })

  const leadConnectionView = async (actor, connection) => {
    const [saleIds, sales, categories, unassignedOpenCount, lastSaleId] = await Promise.all([
      repo.listLeaderSaleIds(asyncDb, actor.tenantId, connection.id, actor.userId),
      repo.listTeamSales(asyncDb, actor.tenantId, actor.userId),
      repo.listConnectionCategories(asyncDb, actor.tenantId, connection.id),
      repo.countOpenUnassigned(asyncDb, actor.tenantId, connection.id),
      repo.getDistributionCursor(asyncDb, actor.tenantId, connection.id),
    ])
    const counts = await repo.listCurrentOpenCounts(
      asyncDb,
      actor.tenantId,
      connection.id,
      sales.map((sale) => sale.id),
    )
    return {
      ...connection,
      categories,
      saleIds,
      sales: sales.map((sale) => ({
        ...sale,
        currentOpenCount: counts.get(sale.id) ?? 0,
      })),
      unassignedOpenCount,
      lastSaleId,
    }
  }

  const removalImpact = (tenantId, connectionId, leaderIds, counts) => {
    const sales = counts.get(connectionId) ?? []
    const version = createHash('sha256')
      .update(JSON.stringify([tenantId, connectionId, leaderIds, sales]))
      .digest('hex')
    return { version, sales }
  }

  const listSnapshot = async (actor) => {
    const user = await requireRole(actor, ['owner', 'admin', 'manager'])
    if (user.role === 'manager') {
      const [leaderConnections, salesOptions] = await Promise.all([
        repo.listLeaderConnections(asyncDb, actor.tenantId, actor.userId),
        repo.listTeamSales(asyncDb, actor.tenantId, actor.userId),
      ])
      return {
        role: 'manager',
        connections: await Promise.all(
          leaderConnections.map((connection) => leadConnectionView(actor, connection)),
        ),
        salesOptions,
      }
    }
    const [counts, categories, leaders, connectedChannels] = await Promise.all([
      repo.listRemovalCounts(asyncDb, actor.tenantId),
      repo.listCategoryOptions(asyncDb, actor.tenantId),
      repo.listActiveLeads(asyncDb, actor.tenantId),
      repo.listConnectedChannels(asyncDb, actor.tenantId),
    ])
    const connections = await Promise.all(
      connectedChannels.map(async (connection) => {
        const [leaderIds, connectionCategories] = await Promise.all([
          repo.listConnectionLeads(asyncDb, actor.tenantId, connection.id),
          repo.listConnectionCategories(asyncDb, actor.tenantId, connection.id),
        ])
        return {
          ...connection,
          categories: connectionCategories,
          leaderIds,
          removalImpact: removalImpact(actor.tenantId, connection.id, leaderIds, counts),
        }
      }),
    )
    return { role: 'admin', categories, leaders, connections }
  }

  return {
    list: listSnapshot,
    async updateConnectionSettings(actor, connectionId, input) {
      await requireAdminChannelAccess(actor)
      const { categories, leaderIds, confirmedRemoval } = parseChannelDistributionPayload(
        adminConnectionSettingsSchema,
        input,
      )
      await asyncDb.tenantWriter(actor.tenantId).transaction(async (tx) => {
        await requireAdminChannelAccess(actor, tx)
        await requireChannel(actor.tenantId, connectionId, tx)
        const categoryByNormalized = new Map(
          (await repo.listCategoryOptions(tx, actor.tenantId)).map((category) => [
            category.trim().toLocaleLowerCase('en'),
            category,
          ]),
        )
        const normalizedCategories = categories.map((category) =>
          categoryByNormalized.get(category.toLocaleLowerCase('en')),
        )
        if (normalizedCategories.some((category) => !category))
          fail(422, 'INVALID_CATEGORY', 'Danh mục không thuộc danh mục sản phẩm đang hoạt động.')
        const leads = await repo.listActiveLeads(tx, actor.tenantId)
        if (leaderIds.some((leaderId) => !leads.some((lead) => lead.id === leaderId)))
          fail(
            422,
            'INVALID_LEAD',
            'Chỉ có thể phân bổ cho Lead đang hoạt động trong doanh nghiệp.',
          )
        const existingLeadIds = await repo.listConnectionLeads(tx, actor.tenantId, connectionId)
        if (confirmedRemoval || existingLeadIds.some((id) => !leaderIds.includes(id))) {
          const counts = await repo.listRemovalCounts(tx, actor.tenantId, connectionId)
          const current = removalImpact(actor.tenantId, connectionId, existingLeadIds, counts)
          if (confirmedRemoval !== current.version)
            fail(
              409,
              'REMOVAL_CONFIRMATION_REQUIRED',
              'Hãy tải lại danh sách và xác nhận tác động trước khi gỡ Lead.',
            )
        }
        for (const leaderId of existingLeadIds) {
          if (!leaderIds.includes(leaderId)) {
            const removedSales = await repo.removeLeadAllocation(
              tx,
              actor.tenantId,
              connectionId,
              leaderId,
              timestamp(),
            )
            await audit(
              actor,
              'channel_distribution.lead_removed',
              connectionId,
              { leaderId, ...removedSales },
              tx,
            )
          }
        }
        await repo.upsertCategories(tx, {
          tenantId: actor.tenantId,
          connectionId,
          categories: normalizedCategories,
          actorId: actor.userId,
          createdAt: timestamp(),
        })
        for (const leaderId of leaderIds) {
          await repo.addLeadAllocation(tx, {
            tenantId: actor.tenantId,
            connectionId,
            leaderId,
            actorId: actor.userId,
            createdAt: timestamp(),
          })
        }
        await audit(
          actor,
          'channel_distribution.settings_updated',
          connectionId,
          { categories: normalizedCategories, leaderIds },
          tx,
        )
      })
      return listSnapshot(actor)
    },

    async preview(actor, connectionId, input) {
      await requireRole(actor, ['manager'])
      const { saleIds } = parseChannelDistributionPayload(distributionSchema, input)
      const connection = await requireChannel(actor.tenantId, connectionId)
      const [leaderConnections, sales] = await Promise.all([
        repo.listLeaderConnections(asyncDb, actor.tenantId, actor.userId),
        repo.listTeamSales(asyncDb, actor.tenantId, actor.userId),
      ])
      if (!leaderConnections.some((item) => item.id === connection.id))
        fail(404, 'NOT_FOUND', 'Không tìm thấy kênh được phân bổ.')
      if (saleIds.some((saleId) => !sales.some((sale) => sale.id === saleId)))
        fail(422, 'INVALID_SALE', 'Chỉ có thể chọn Sale đang hoạt động thuộc nhóm của Lead.')
      const [unassignedOpenCount, cursor, current] = await Promise.all([
        repo.countOpenUnassigned(asyncDb, actor.tenantId, connectionId),
        repo.getDistributionCursor(asyncDb, actor.tenantId, connectionId),
        repo.listCurrentOpenCounts(asyncDb, actor.tenantId, connectionId, saleIds),
      ])
      const projected = await repo.previewDistribution(
        asyncDb,
        actor.tenantId,
        connectionId,
        saleIds,
        unassignedOpenCount,
        cursor,
      )
      return {
        unassignedOpenCount,
        sales: saleIds.map((saleId) => ({
          id: saleId,
          currentOpenCount: current.get(saleId) ?? 0,
          projectedOpenCount: projected.get(saleId) ?? 0,
        })),
      }
    },

    async distribute(actor, connectionId, input) {
      await requireRole(actor, ['manager'])
      const { saleIds } = parseChannelDistributionPayload(distributionSchema, input)
      const updatedAt = timestamp()
      await asyncDb.tenantWriter(actor.tenantId).transaction(async (tx) => {
        await requireRole(actor, ['manager'], tx)
        await requireChannel(actor.tenantId, connectionId, tx)
        const isAllocated = (
          await repo.listLeaderConnections(tx, actor.tenantId, actor.userId)
        ).some((connection) => connection.id === connectionId)
        if (!isAllocated) fail(404, 'NOT_FOUND', 'Không tìm thấy kênh được phân bổ.')
        const sales = await repo.listTeamSales(tx, actor.tenantId, actor.userId)
        if (saleIds.some((saleId) => !sales.some((sale) => sale.id === saleId)))
          fail(422, 'INVALID_SALE', 'Chỉ có thể chọn Sale đang hoạt động thuộc nhóm của Lead.')
        const removedSaleIds = await repo.replaceLeaderSales(tx, {
          tenantId: actor.tenantId,
          connectionId,
          leaderId: actor.userId,
          saleIds,
          actorId: actor.userId,
          createdAt: updatedAt,
        })
        const assignedCounts = new Map(saleIds.map((saleId) => [saleId, 0]))
        const assignedConversations = []
        const openIds = await repo.listOpenUnassignedConversationIds(
          tx,
          actor.tenantId,
          connectionId,
        )
        for (const conversationId of openIds) {
          const saleId = await repo.pickNextAssigneeForConnection(
            tx,
            actor.tenantId,
            connectionId,
            updatedAt,
            saleIds,
          )
          if (!saleId) continue
          if (
            !(await repo.assignConversation(tx, actor.tenantId, conversationId, saleId, updatedAt))
          )
            continue
          assignedCounts.set(saleId, assignedCounts.get(saleId) + 1)
          assignedConversations.push({ conversationId, saleId })
        }
        await audit(
          actor,
          'channel_distribution.sales_distributed',
          connectionId,
          {
            saleIds,
            removedSaleIds,
            assignedCounts: Object.fromEntries(assignedCounts),
            assignedConversations,
          },
          tx,
        )
      })
      const connection = (
        await repo.listLeaderConnections(asyncDb, actor.tenantId, actor.userId)
      ).find((item) => item.id === connectionId)
      if (!connection) fail(404, 'NOT_FOUND', 'Không tìm thấy kênh được phân bổ.')
      return leadConnectionView(actor, connection)
    },
  }
}
