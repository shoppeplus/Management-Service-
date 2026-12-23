import {
  hasAdminCapabilityAsync,
  hasPermissionAsync,
  hierarchyTierForRole,
} from '../../access-control.mjs'
import { DomainError } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { normalize, requestGeminiReply } from './gemini.mjs'
import { createInboxAssistantRepository } from './repository.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

export function createInboxAssistant(
  db,
  {
    business,
    integrations,
    facebookMessenger,
    fetchImpl = globalThis.fetch,
    now = () => new Date(),
  },
) {
  const asyncDb = createAsyncDatabase(db)
  const isAdmin = (actor) => hasAdminCapabilityAsync(asyncDb, actor, 'inboxAssistant.manage')
  const repository = createInboxAssistantRepository(asyncDb)
  const timestamp = () => now().toISOString()
  const globalSettings = (tenantId) => repository.getGlobalSettings(tenantId)

  const requireConversation = async (actor, conversationId) => {
    const snapshot = await business.inbox(actor)
    const conversation = snapshot.conversations.find((item) => item.id === conversationId)
    if (!conversation) fail(404, 'NOT_FOUND', 'Không tìm thấy hội thoại.')
    return conversation
  }

  const requireGeminiCredentials = async (actor) => {
    if (!(await repository.hasSavedGeminiCredential(actor.tenantId)))
      fail(503, 'GEMINI_CREDENTIAL_NOT_CONFIGURED', 'Admin cần lưu Gemini API key trong Cài đặt.')
    const credentials = await integrations.credentialsFor(actor, 'gemini')
    if (typeof credentials.apiKey !== 'string' || !credentials.apiKey.trim())
      fail(503, 'GEMINI_CREDENTIAL_NOT_CONFIGURED', 'Gemini API key đã lưu không hợp lệ.')
    const model = credentials.model || 'gemini-3.8-flash'
    if (typeof model !== 'string' || !/^[A-Za-z0-9._-]{1,100}$/.test(model))
      fail(503, 'GEMINI_MODEL_INVALID', 'Cấu hình model Gemini không hợp lệ.')
    return { apiKey: credentials.apiKey, model }
  }

  const settingsForActor = async (actor) => {
    const [settings, geminiConfigured, admin] = await Promise.all([
      globalSettings(actor.tenantId),
      repository.hasSavedGeminiCredential(actor.tenantId),
      isAdmin(actor),
    ])
    return {
      mode: settings.mode,
      geminiConfigured,
      ...(admin ? { knowledgeBase: settings.knowledge_base } : {}),
    }
  }

  const conversationSettingsForActor = async (actor, conversationId) => {
    const conversation = await requireConversation(actor, conversationId)
    const [settings, conversationSettings, claimed, geminiConfigured] = await Promise.all([
      globalSettings(actor.tenantId),
      repository.getConversationSettings(actor.tenantId, conversationId),
      repository.hasClaim(actor.tenantId, conversationId),
      repository.hasSavedGeminiCredential(actor.tenantId),
    ])
    const handoverTag = conversation.tags.some((tag) => normalize(tag) === 'ngat chuoi')
    return {
      mode: settings.mode,
      enabled: Boolean(conversationSettings.enabled),
      paused: claimed || handoverTag || conversation.status === 'closed',
      geminiConfigured,
      context: {
        channel: conversation.channel,
        shopId: conversation.shopId ?? null,
        sourceUrl: conversation.sourceUrl ?? null,
      },
    }
  }

  const productContext = async (actor, conversation) => {
    const scope = await business.inboxCatalogScope(actor, conversation)
    const shopId = conversation.channel === 'tiktok' ? conversation.shopId : undefined
    if (shopId && !scope.isTenantWide && !scope.shopIds.includes(shopId))
      fail(404, 'NOT_FOUND', 'Không tìm thấy hội thoại.')
    const [catalogCategories, shopCategories, messages] = await Promise.all([
      repository.listProductCategories(actor.tenantId),
      shopId ? repository.listShopCategories(actor.tenantId, shopId) : [],
      repository.listRecentMessages(actor.tenantId, conversation.id),
    ])
    const scopedCategories = scope.isTenantWide
      ? catalogCategories
      : catalogCategories.filter((category) =>
          scope.categories.some((allowed) => normalize(allowed) === normalize(category)),
        )
    const categories = shopId
      ? shopCategories.filter(
          (category) =>
            scope.isTenantWide ||
            scopedCategories.some((allowed) => normalize(allowed) === normalize(category)),
        )
      : scopedCategories
    const conversationText = normalize(
      [conversation.subject, ...conversation.tags, ...messages.map((message) => message.text)].join(
        ' ',
      ),
    )
    const inferredCategory = categories.find(
      (category) => normalize(category) === normalize(scope.conversationCategory ?? ''),
    )
    const relevantCategories = inferredCategory
      ? [inferredCategory]
      : categories.filter((category) => conversationText.includes(normalize(category)))
    return {
      categories: relevantCategories,
      products: await repository.listGroundedProducts(actor.tenantId, relevantCategories, shopId),
      messages,
    }
  }

  const callGemini = async (actor, conversation, settings) => {
    if (typeof fetchImpl !== 'function')
      fail(503, 'GEMINI_API_UNAVAILABLE', 'Máy chủ chưa thể kết nối Gemini AI API.')
    const [{ apiKey, model }, { products, messages }] = await Promise.all([
      requireGeminiCredentials(actor),
      productContext(actor, conversation),
    ])
    return requestGeminiReply({
      fetchImpl,
      apiKey,
      model,
      conversation,
      settings,
      products,
      messages,
    })
  }

  const updateSettings = async (actor, input) => {
    if (!(await isAdmin(actor)))
      fail(403, 'FORBIDDEN', 'Chỉ Admin mới được cấu hình Trợ lý AI toàn doanh nghiệp.')
    if (input.mode !== 'off') await requireGeminiCredentials(actor)
    await repository.setGlobalSettings(actor.tenantId, {
      ...input,
      updatedAt: timestamp(),
    })
    return settingsForActor(actor)
  }

  const setConversationEnabled = async (actor, conversationId, input) => {
    const conversation = await requireConversation(actor, conversationId)
    const settings = await globalSettings(actor.tenantId)
    const handoverTag = conversation.tags.some((tag) => normalize(tag) === 'ngat chuoi')
    if (input.enabled && settings.mode === 'off')
      fail(409, 'AI_ASSISTANT_DISABLED', 'Admin chưa bật Trợ lý AI cho doanh nghiệp.')
    if (input.enabled && handoverTag)
      fail(409, 'AI_HUMAN_HANDOVER', 'Gỡ tag Ngắt chuỗi trước khi bật lại Trợ lý AI.')
    if (input.enabled) await requireGeminiCredentials(actor)
    await repository.setConversationEnabled(
      actor.tenantId,
      conversationId,
      actor.userId,
      input.enabled,
      timestamp(),
    )
    return conversationSettingsForActor(actor, conversationId)
  }

  const suggestReply = async (actor, conversationId) => {
    if (
      !(await hasPermissionAsync(
        asyncDb,
        actor.tenantId,
        actor.userId,
        actor.role,
        'inbox.message',
      ))
    )
      fail(403, 'FORBIDDEN', 'Bạn không có quyền gợi ý câu trả lời.')
    const conversation = await requireConversation(actor, conversationId)
    const [settings, conversationSettings, claimed] = await Promise.all([
      globalSettings(actor.tenantId),
      repository.getConversationSettings(actor.tenantId, conversationId),
      repository.hasClaim(actor.tenantId, conversationId),
    ])
    const handoverTag = conversation.tags.some((tag) => normalize(tag) === 'ngat chuoi')
    if (settings.mode !== 'auto_reply')
      fail(409, 'AI_ASSISTANT_DISABLED', 'Admin chưa bật Trợ lý AI cho doanh nghiệp.')
    if (!conversationSettings.enabled)
      fail(409, 'AI_ASSISTANT_DISABLED', 'Hãy bật Trợ lý AI cho hội thoại này trước.')
    if (conversation.status === 'closed' || handoverTag || claimed)
      fail(409, 'AI_HUMAN_HANDOVER', 'Hội thoại đang do nhân viên tiếp nhận.')

    const generated = await callGemini(actor, conversation, settings)
    if (generated.handoff)
      fail(
        409,
        'AI_HANDOFF_REQUIRED',
        generated.handoffReason || 'Gemini đề xuất nhân viên tiếp nhận hội thoại.',
      )
    return { suggestion: generated.reply }
  }

  const listEscalations = async (actor) => {
    const conversations = new Map(
      (await business.inbox(actor)).conversations.map((conversation) => [
        conversation.id,
        conversation,
      ]),
    )
    const [active, admin] = await Promise.all([
      repository.listActiveEscalations(actor.tenantId),
      isAdmin(actor),
    ])
    return active
      .filter((escalation) => {
        const conversation = conversations.get(escalation.conversation_id)
        if (!conversation) return false
        if (admin) return true
        if (actor.role === 'manager') return escalation.leader_id === actor.userId
        return escalation.member_id === actor.userId || conversation.assigneeId === actor.userId
      })
      .map((escalation) => ({
        id: escalation.id,
        conversationId: escalation.conversation_id,
        category: escalation.category,
        reason: escalation.reason,
        leaderId: escalation.leader_id,
        memberId: escalation.member_id,
        status: escalation.status,
        createdAt: escalation.created_at,
      }))
  }

  const resolveEscalation = async (actor, escalationId) => {
    if (!(await listEscalations(actor)).some((item) => item.id === escalationId))
      fail(404, 'NOT_FOUND', 'Không tìm thấy mục bàn giao cần xử lý.')
    const updatedAt = timestamp()
    if (
      !(await repository.resolveEscalation(actor.tenantId, escalationId, actor.userId, updatedAt))
    )
      fail(409, 'ESCALATION_ALREADY_RESOLVED', 'Mục bàn giao đã được xử lý.')
    return { id: escalationId, status: 'resolved' }
  }

  return {
    getSettings: settingsForActor,
    updateSettings,
    getConversationSettings: conversationSettingsForActor,
    setConversationEnabled,
    suggestReply,
    resolveEscalation,
    async processDueJobs(actor) {
      const settings = await globalSettings(actor.tenantId)
      if (settings.mode !== 'auto_reply')
        return { processedCount: 0, sentCount: 0, escalatedCount: 0, failures: [] }
      const accessibleConversations = new Map(
        (await business.inbox(actor)).conversations.map((conversation) => [
          conversation.id,
          conversation,
        ]),
      )
      const jobs = await repository.listDueJobs(actor.tenantId, timestamp())
      const result = { processedCount: 0, sentCount: 0, escalatedCount: 0, failures: [] }
      for (const job of jobs) {
        const conversation = accessibleConversations.get(job.conversation_id)
        if (!conversation) continue
        const [convSettings, claimed] = await Promise.all([
          repository.getConversationSettings(actor.tenantId, conversation.id),
          repository.hasClaim(actor.tenantId, conversation.id),
        ])
        if (conversation.status === 'closed' || !convSettings.enabled || claimed) {
          await repository.suppressJob(
            actor.tenantId,
            job.id,
            'Conversation is paused.',
            timestamp(),
          )
          continue
        }
        if (!(await repository.getJobSource(actor.tenantId, job.id))) continue
        if (!(await repository.claimJob(actor.tenantId, job.id, timestamp()))) continue
        result.processedCount += 1
        try {
          const generated = await callGemini(actor, conversation, settings)
          if (!(await repository.canSendJob(actor.tenantId, job.id))) continue
          if (generated.handoff) {
            const [leaderId, assignedUser] = await Promise.all([
              repository.findLeader(actor.tenantId, conversation.assigneeId || actor.userId),
              conversation.assigneeId
                ? repository.findMember(actor.tenantId, conversation.assigneeId)
                : null,
            ])
            const memberId =
              assignedUser && hierarchyTierForRole(assignedUser.role) === 'F2'
                ? assignedUser.id
                : null
            if (!leaderId)
              fail(
                500,
                'AI_ESCALATION_UNAVAILABLE',
                'Không tìm được Leader để tiếp nhận hội thoại.',
              )
            await repository.recordEscalation(
              actor.tenantId,
              job.id,
              conversation.id,
              generated.products[0]?.category ?? '',
              generated.handoffReason || 'Cần nhân viên tiếp nhận.',
              leaderId,
              memberId,
              memberId ? 'waiting_member' : 'waiting_leader',
              timestamp(),
            )
            await repository.suppressJob(
              actor.tenantId,
              job.id,
              'Escalated to a human teammate.',
              timestamp(),
            )
            await repository.claimHuman(
              actor.tenantId,
              conversation.id,
              actor.userId,
              'human',
              timestamp(),
            )
            await repository.recordEvent(
              actor.tenantId,
              conversation.id,
              job.id,
              actor.userId,
              'conversation.escalated',
              { leaderId },
              timestamp(),
            )
            result.escalatedCount += 1
            continue
          }
          if (conversation.channel !== 'messenger' || !facebookMessenger)
            fail(
              503,
              'CHANNEL_NOT_CONNECTED',
              'Kênh này chưa có adapter gửi tin tự động. Không có tin nào được gửi.',
            )
          if (!(await repository.canSendJob(actor.tenantId, job.id))) continue
          await business.sendAiMessage(
            actor,
            conversation.id,
            { text: generated.reply, requestId: 'assistant-' + job.id },
            facebookMessenger,
          )
          await repository.completeJob(actor.tenantId, job.id, timestamp())
          await repository.recordEvent(
            actor.tenantId,
            conversation.id,
            job.id,
            actor.userId,
            'auto_reply.sent',
            { productCount: generated.products.length },
            timestamp(),
          )
          result.sentCount += 1
        } catch (error) {
          const code = typeof error?.code === 'string' ? error.code : 'AI_REPLY_FAILED'
          await repository.failJob(actor.tenantId, job.id, code, timestamp())
          await repository.recordEvent(
            actor.tenantId,
            conversation.id,
            job.id,
            actor.userId,
            'auto_reply.failed',
            { code },
            timestamp(),
          )
          result.failures.push({ jobId: job.id, code })
        }
      }
      return result
    },
    listEscalations,
  }
}
