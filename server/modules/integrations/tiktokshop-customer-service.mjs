import { z } from 'zod'

const remoteIdSchema = z.union([
  z.string().trim().min(1).max(128),
  z.number().int().nonnegative().safe(),
])

const messageSchema = z
  .object({
    id: remoteIdSchema,
    type: z.string(),
    content: z.string(),
    create_time: z.union([z.string(), z.number()]),
    is_visible: z.boolean().optional(),
    sender: z
      .object({
        role: z.string(),
        nickname: z.string().optional(),
        user_id: remoteIdSchema.optional(),
      })
      .passthrough(),
  })
  .passthrough()

const conversationSchema = z
  .object({
    id: remoteIdSchema,
    participants: z
      .array(
        z
          .object({
            role: z.string(),
            nickname: z.string().optional(),
            user_id: remoteIdSchema.optional(),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough()

const pageSchema = z
  .object({
    conversations: z.array(conversationSchema).optional(),
    messages: z.array(messageSchema).optional(),
    next_page_token: z.string().optional(),
  })
  .passthrough()

const MAX_CONVERSATIONS = 100
const MAX_PAGES_PER_CONVERSATION = 20

const fail = (status, code, message) => {
  throw Object.assign(new Error(message), { status, code })
}

const remoteId = (value) => String(value)

const textContent = (content) => {
  let value
  try {
    value = JSON.parse(content)
  } catch {
    fail(502, 'TIKTOK_SHOP_INVALID_MESSAGE', 'TikTok Shop trả về nội dung tin nhắn không hợp lệ.')
  }
  if (!value || typeof value.content !== 'string' || !value.content.trim())
    fail(502, 'TIKTOK_SHOP_INVALID_MESSAGE', 'TikTok Shop trả về tin nhắn văn bản rỗng.')
  return value.content.trim()
}

const sentAt = (value) => {
  const timestamp = typeof value === 'string' ? Number(value) : value
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0)
    fail(502, 'TIKTOK_SHOP_INVALID_MESSAGE', 'Thời gian tin nhắn TikTok Shop không hợp lệ.')
  const date = new Date(timestamp * 1000)
  if (!Number.isFinite(date.getTime()))
    fail(502, 'TIKTOK_SHOP_INVALID_MESSAGE', 'Thời gian tin nhắn TikTok Shop không hợp lệ.')
  return date.toISOString()
}

export function createTikTokShopCustomerService({ api, replyApi, now = () => new Date() }) {
  const listPage = async (actor, shopId, path, query, collectionKey) => {
    const data = await api(actor, shopId, path, { query })
    const result = pageSchema.safeParse(data)
    if (!result.success || !Array.isArray(result.data?.[collectionKey]))
      fail(
        502,
        'TIKTOK_SHOP_INVALID_RESPONSE',
        'TikTok Shop trả về danh sách hội thoại không hợp lệ.',
      )
    return result.data
  }

  const listMessages = async (actor, shopId, conversationId) => {
    const messages = []
    const seenTokens = new Set()
    let pageToken = ''
    for (let page = 0; page < MAX_PAGES_PER_CONVERSATION; page += 1) {
      const path = `/customer_service/202309/conversations/${encodeURIComponent(conversationId)}/messages`
      const result = await listPage(
        actor,
        shopId,
        path,
        {
          page_size: '100',
          ...(pageToken ? { page_token: pageToken } : {}),
        },
        'messages',
      )
      messages.push(...(result.messages ?? []))
      const nextToken = result.next_page_token ?? ''
      if (!nextToken) return messages
      if (seenTokens.has(nextToken))
        fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về trang tin nhắn lặp.')
      seenTokens.add(nextToken)
      pageToken = nextToken
    }
    fail(502, 'TIKTOK_SHOP_PAGE_LIMIT', 'Lịch sử hội thoại vượt giới hạn đồng bộ một lần.')
  }

  return {
    async sync(actor, shopId) {
      const conversations = []
      const seenTokens = new Set()
      let pageToken = ''
      let hasMoreConversations = false
      for (let page = 0; page < MAX_CONVERSATIONS / 20; page += 1) {
        const result = await listPage(
          actor,
          shopId,
          '/customer_service/202309/conversations',
          {
            page_size: '20',
            ...(pageToken ? { page_token: pageToken } : {}),
          },
          'conversations',
        )
        for (const conversation of result.conversations ?? []) {
          if (conversations.length >= MAX_CONVERSATIONS) {
            hasMoreConversations = true
            break
          }
          const buyer = conversation.participants?.find(
            (participant) => participant.role === 'BUYER',
          )
          const conversationId = remoteId(conversation.id)
          const messages = await listMessages(actor, shopId, conversationId)
          conversations.push({
            conversationId,
            buyerId: buyer?.user_id ? remoteId(buyer.user_id) : conversationId,
            buyerName: buyer?.nickname?.trim() || 'Khách TikTok Shop',
            messages: messages.flatMap((message) => {
              if (message.is_visible === false || message.type !== 'TEXT') return []
              if (!['BUYER', 'SHOP', 'CUSTOMER_SERVICE'].includes(message.sender.role)) return []
              return [
                {
                  id: remoteId(message.id),
                  role: message.sender.role === 'BUYER' ? 'buyer' : 'seller',
                  text: textContent(message.content),
                  sentAt: sentAt(message.create_time),
                },
              ]
            }),
          })
        }
        if (hasMoreConversations) break
        const nextToken = result.next_page_token ?? ''
        if (!nextToken) break
        if (seenTokens.has(nextToken))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về trang hội thoại lặp.')
        if (page === MAX_CONVERSATIONS / 20 - 1) {
          hasMoreConversations = true
          break
        }
        seenTokens.add(nextToken)
        pageToken = nextToken
      }
      return { conversations, hasMoreConversations }
    },
    async send(actor, shopId, conversationId, messageText) {
      if (
        typeof messageText !== 'string' ||
        !messageText.trim() ||
        Array.from(messageText).length > 2000
      )
        fail(422, 'INVALID_INPUT', 'Tin nhắn TikTok Shop phải có từ 1 đến 2.000 ký tự.')
      const path = `/customer_service/202606/conversations/${encodeURIComponent(conversationId)}/messages`
      const data = await replyApi(actor, shopId, path, {
        method: 'POST',
        body: {
          type: 'TEXT',
          content: JSON.stringify({ content: messageText.trim() }),
          sender_role: 'CUSTOMER_SERVICE',
        },
      })
      const response = z
        .object({
          message_id: remoteIdSchema.optional(),
          create_time: z.union([z.string(), z.number()]).optional(),
        })
        .passthrough()
        .safeParse(data)
      if (!response.success || !response.data.message_id)
        fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop chưa xác nhận đã gửi tin nhắn.')
      return {
        messageId: remoteId(response.data.message_id),
        sentAt: response.data.create_time ? sentAt(response.data.create_time) : now().toISOString(),
      }
    },
  }
}
