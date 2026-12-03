import { APP_MODE } from '../../services/inboxService'
import { notifyAuthenticationExpired } from '../../services/authSession'
import type {
  AssistantMode,
  AssistantEscalation,
  AssistantSettings,
  AssistantSuggestion,
  ConversationAssistantSettings,
  ConversationForAssistant,
} from './types'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const isAssistantMode = (value: unknown): value is AssistantMode =>
  value === 'off' || value === 'copilot' || value === 'auto_reply'

function decodeSettings(value: unknown): AssistantSettings {
  if (
    !isRecord(value) ||
    !isAssistantMode(value.mode) ||
    typeof value.geminiConfigured !== 'boolean' ||
    (value.knowledgeBase !== undefined && typeof value.knowledgeBase !== 'string')
  )
    throw new Error('API trả về cấu hình Trợ lý AI không hợp lệ.')
  return {
    mode: value.mode,
    geminiConfigured: value.geminiConfigured,
    ...(typeof value.knowledgeBase === 'string' ? { knowledgeBase: value.knowledgeBase } : {}),
  }
}

function decodeConversationSettings(value: unknown): ConversationAssistantSettings {
  if (
    !isRecord(value) ||
    !isAssistantMode(value.mode) ||
    typeof value.enabled !== 'boolean' ||
    typeof value.paused !== 'boolean' ||
    typeof value.geminiConfigured !== 'boolean' ||
    !isRecord(value.context) ||
    typeof value.context.channel !== 'string' ||
    (value.context.shopId !== null && typeof value.context.shopId !== 'string') ||
    (value.context.sourceUrl !== undefined &&
      value.context.sourceUrl !== null &&
      typeof value.context.sourceUrl !== 'string')
  )
    throw new Error('API trả về trạng thái Trợ lý AI không hợp lệ.')
  return {
    mode: value.mode,
    enabled: value.enabled,
    paused: value.paused,
    geminiConfigured: value.geminiConfigured,
    context: {
      channel: value.context.channel,
      shopId: value.context.shopId,
      ...(typeof value.context.sourceUrl === 'string' || value.context.sourceUrl === null
        ? { sourceUrl: value.context.sourceUrl }
        : {}),
    },
  }
}

function decodeSuggestion(value: unknown): AssistantSuggestion {
  if (
    !isRecord(value) ||
    typeof value.conversationId !== 'string' ||
    typeof value.reply !== 'string' ||
    typeof value.handoff !== 'boolean' ||
    typeof value.handoffReason !== 'string' ||
    !isRecord(value.extraction) ||
    (value.extraction.phone !== null && typeof value.extraction.phone !== 'string') ||
    (value.extraction.address !== null && typeof value.extraction.address !== 'string') ||
    !Array.isArray(value.extraction.items) ||
    !value.extraction.items.every(
      (item) =>
        isRecord(item) &&
        typeof item.productId === 'string' &&
        Number.isSafeInteger(item.quantity) &&
        Number(item.quantity) > 0,
    ) ||
    !isRecord(value.context) ||
    typeof value.context.channel !== 'string' ||
    (value.context.shopId !== null && typeof value.context.shopId !== 'string') ||
    (value.context.sourceUrl !== undefined &&
      value.context.sourceUrl !== null &&
      typeof value.context.sourceUrl !== 'string') ||
    !Array.isArray(value.products) ||
    !value.products.every(
      (product) =>
        isRecord(product) &&
        typeof product.id === 'string' &&
        typeof product.sku === 'string' &&
        typeof product.name === 'string' &&
        typeof product.category === 'string' &&
        Number.isSafeInteger(product.price) &&
        Number.isSafeInteger(product.available),
    )
  )
    throw new Error('API trả về gợi ý Trợ lý AI không hợp lệ.')

  return {
    conversationId: value.conversationId,
    reply: value.reply,
    handoff: value.handoff,
    handoffReason: value.handoffReason,
    extraction: {
      phone: value.extraction.phone,
      address: value.extraction.address,
      items: value.extraction.items.map((item) => ({
        productId: String(item.productId),
        quantity: Number(item.quantity),
      })),
    },
    context: {
      channel: value.context.channel,
      shopId: value.context.shopId,
      ...(typeof value.context.sourceUrl === 'string' || value.context.sourceUrl === null
        ? { sourceUrl: value.context.sourceUrl }
        : {}),
    },
    products: value.products.map((product) => ({
      id: String(product.id),
      sku: String(product.sku),
      name: String(product.name),
      category: String(product.category),
      price: Number(product.price),
      available: Number(product.available),
    })),
  }
}

const isAssistantEscalation = (item: unknown): item is AssistantEscalation =>
  isRecord(item) &&
  typeof item.id === 'string' &&
  typeof item.conversationId === 'string' &&
  typeof item.category === 'string' &&
  typeof item.reason === 'string' &&
  typeof item.leaderId === 'string' &&
  (item.memberId === null || typeof item.memberId === 'string') &&
  (item.status === 'waiting_leader' || item.status === 'waiting_member') &&
  typeof item.createdAt === 'string'

function decodeEscalations(value: unknown): AssistantEscalation[] {
  if (!Array.isArray(value) || !value.every(isAssistantEscalation))
    throw new Error('API trả về danh sách bàn giao AI không hợp lệ.')
  return value.filter(isAssistantEscalation)
}

const demoSettings: AssistantSettings = {
  mode: 'copilot',
  geminiConfigured: true,
  knowledgeBase: '',
}
const demoEnabled = new Map<string, boolean>()

function demoConversationSettings(
  conversation: ConversationForAssistant,
): ConversationAssistantSettings {
  return {
    mode: demoSettings.mode,
    enabled: demoEnabled.get(conversation.id) ?? true,
    paused: conversation.tags.some((tag) => tag.toLowerCase() === 'ngắt chuỗi'),
    geminiConfigured: true,
    context: {
      channel: conversation.channel,
      shopId: conversation.shopId ?? null,
      sourceUrl: conversation.sourceUrl,
    },
  }
}

async function request(path: string, method = 'GET', body?: unknown): Promise<unknown> {
  const baseUrl =
    import.meta.env.VITE_API_BASE_URL ||
    (typeof window === 'undefined' ? '' : `${window.location.origin}/api/v1`)
  if (!baseUrl.trim()) throw new Error('Live Mode cần VITE_API_BASE_URL hợp lệ.')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, {
      method,
      credentials: 'include',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })
    let result: unknown
    try {
      result = await response.json()
    } catch {
      if (!response.ok)
        throw new Error(`API trả về lỗi ${response.status}. Thay đổi chưa được lưu.`)
      throw new Error('API trả về JSON không hợp lệ. Vui lòng kiểm tra backend.')
    }
    if (!response.ok) {
      if (response.status === 401) notifyAuthenticationExpired()
      const message =
        isRecord(result) &&
        isRecord(result.error) &&
        typeof result.error.message === 'string' &&
        result.error.message.trim()
          ? result.error.message
          : `API trả về lỗi ${response.status}. Thay đổi chưa được lưu.`
      throw new Error(message)
    }
    return result
  } catch (error) {
    if (error instanceof TypeError || (error instanceof Error && error.name === 'AbortError'))
      throw new Error('Không thể kết nối API. Kiểm tra backend và thử lại.')
    throw error
  } finally {
    clearTimeout(timeout)
  }
}

export const inboxAssistantService = {
  async listEscalations(): Promise<AssistantEscalation[]> {
    if (APP_MODE === 'demo') return []
    return decodeEscalations(await request('/inbox-assistant/escalations'))
  },
  async getSettings(): Promise<AssistantSettings> {
    if (APP_MODE === 'demo') return { ...demoSettings }
    return decodeSettings(await request('/inbox-assistant/settings'))
  },
  async updateSettings(mode: AssistantMode, knowledgeBase: string): Promise<AssistantSettings> {
    if (APP_MODE === 'demo') {
      Object.assign(demoSettings, { mode, knowledgeBase })
      return { ...demoSettings }
    }
    return decodeSettings(
      await request('/inbox-assistant/settings', 'PUT', { mode, knowledgeBase }),
    )
  },
  async getConversationSettings(
    conversation: ConversationForAssistant,
  ): Promise<ConversationAssistantSettings> {
    if (APP_MODE === 'demo') return demoConversationSettings(conversation)
    const result = await request(
      `/inbox-assistant/conversations/${encodeURIComponent(conversation.id)}/settings`,
    )
    return decodeConversationSettings(result)
  },
  async setConversationEnabled(
    conversation: ConversationForAssistant,
    enabled: boolean,
  ): Promise<ConversationAssistantSettings> {
    if (APP_MODE === 'demo') {
      if (demoSettings.mode === 'off' && enabled)
        throw new Error('Hãy bật Trợ lý AI toàn doanh nghiệp trước.')
      demoEnabled.set(conversation.id, enabled)
      return demoConversationSettings(conversation)
    }
    return decodeConversationSettings(
      await request(
        `/inbox-assistant/conversations/${encodeURIComponent(conversation.id)}/settings`,
        'PUT',
        { enabled },
      ),
    )
  },
  async generateSuggestion(conversation: ConversationForAssistant): Promise<AssistantSuggestion> {
    if (APP_MODE === 'demo') {
      const settings = demoConversationSettings(conversation)
      if (!settings.enabled || settings.paused)
        throw new Error('Trợ lý AI đang tạm dừng cho hội thoại này.')
      return {
        conversationId: conversation.id,
        reply: 'Dạ, em đã nhận được câu hỏi của mình. Em sẽ kiểm tra thông tin và phản hồi ngay ạ.',
        handoff: false,
        handoffReason: '',
        extraction: { phone: null, address: null, items: [] },
        context: {
          channel: conversation.channel,
          shopId: conversation.shopId ?? null,
          sourceUrl: conversation.sourceUrl,
        },
        products: [],
      }
    }
    const result = await request(
      `/inbox-assistant/conversations/${encodeURIComponent(conversation.id)}/copilot`,
      'POST',
      {},
    )
    return decodeSuggestion(result)
  },
  async processDueJobs(): Promise<{
    processedCount: number
    sentCount: number
    escalatedCount: number
    failures: { jobId: string; code: string }[]
  }> {
    if (APP_MODE === 'demo')
      return { processedCount: 0, sentCount: 0, escalatedCount: 0, failures: [] }
    const result = await request('/inbox-assistant/jobs/process', 'POST', {})
    if (
      !isRecord(result) ||
      !Number.isSafeInteger(result.processedCount) ||
      !Number.isSafeInteger(result.sentCount) ||
      !Number.isSafeInteger(result.escalatedCount) ||
      !Array.isArray(result.failures) ||
      !result.failures.every(
        (failure) =>
          isRecord(failure) &&
          typeof failure.jobId === 'string' &&
          typeof failure.code === 'string',
      )
    )
      throw new Error('API trả về kết quả xử lý tự động không hợp lệ.')
    return {
      processedCount: Number(result.processedCount),
      sentCount: Number(result.sentCount),
      escalatedCount: Number(result.escalatedCount),
      failures: result.failures.map((failure) => ({
        jobId: String(failure.jobId),
        code: String(failure.code),
      })),
    }
  },
}
