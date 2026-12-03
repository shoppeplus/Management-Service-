import { describe, expect, it, vi } from 'vitest'
import { createTikTokShopCustomerService } from './tiktokshop-customer-service.mjs'

describe('TikTok Shop Customer Service adapter', () => {
  it('paginates conversations, reads real text messages and skips unsupported message types', async () => {
    const api = vi.fn(async (_actor, _shopId, path, { query }) => {
      if (path === '/customer_service/202309/conversations') {
        return query.page_token
          ? { conversations: [{ id: 'conversation-2' }] }
          : {
              conversations: [
                {
                  id: 'conversation-1',
                  participants: [{ role: 'BUYER', user_id: 'buyer-1', nickname: 'Mai Anh' }],
                },
              ],
              next_page_token: 'page-2',
            }
      }
      return {
        messages: [
          {
            id: 'message-1',
            type: 'TEXT',
            content: JSON.stringify({ content: 'Xin chào shop' }),
            create_time: 1773655200,
            sender: { role: 'BUYER', user_id: 'buyer-1' },
          },
          {
            id: 'message-2',
            type: 'IMAGE',
            content: '{}',
            create_time: 1773655201,
            sender: { role: 'BUYER' },
          },
          {
            id: 'message-3',
            type: 'TEXT',
            content: JSON.stringify({ content: 'Đã ẩn' }),
            create_time: 1773655202,
            is_visible: false,
            sender: { role: 'BUYER' },
          },
        ],
      }
    })
    const service = createTikTokShopCustomerService({
      api,
      replyApi: vi.fn(),
      now: () => new Date('2026-03-16T10:00:00.000Z'),
    })

    await expect(service.sync({ tenantId: 'tenant-a' }, 'shop-1')).resolves.toEqual({
      conversations: [
        {
          conversationId: 'conversation-1',
          buyerId: 'buyer-1',
          buyerName: 'Mai Anh',
          messages: [
            {
              id: 'message-1',
              role: 'buyer',
              text: 'Xin chào shop',
              sentAt: '2026-03-16T10:00:00.000Z',
            },
          ],
        },
        {
          conversationId: 'conversation-2',
          buyerId: 'conversation-2',
          buyerName: 'Khách TikTok Shop',
          messages: [
            {
              id: 'message-1',
              role: 'buyer',
              text: 'Xin chào shop',
              sentAt: '2026-03-16T10:00:00.000Z',
            },
          ],
        },
      ],
      hasMoreConversations: false,
    })
    expect(api).toHaveBeenCalledWith(
      { tenantId: 'tenant-a' },
      'shop-1',
      '/customer_service/202309/conversations',
      { query: { page_size: '20' } },
    )
    expect(api).toHaveBeenCalledWith(
      { tenantId: 'tenant-a' },
      'shop-1',
      '/customer_service/202309/conversations',
      { query: { page_size: '20', page_token: 'page-2' } },
    )
  })

  it('sends a validated text message using the current Customer Service endpoint', async () => {
    const replyApi = vi.fn(async () => ({
      message_id: 'reply-1',
      create_time: 1773655200,
    }))
    const service = createTikTokShopCustomerService({
      api: vi.fn(),
      replyApi,
      now: () => new Date('2026-03-16T10:01:00.000Z'),
    })

    await expect(
      service.send({ tenantId: 'tenant-a' }, 'shop-1', 'conversation-1', 'Xin chào'),
    ).resolves.toEqual({
      messageId: 'reply-1',
      sentAt: '2026-03-16T10:00:00.000Z',
    })
    expect(replyApi).toHaveBeenCalledWith(
      { tenantId: 'tenant-a' },
      'shop-1',
      '/customer_service/202606/conversations/conversation-1/messages',
      {
        method: 'POST',
        body: {
          type: 'TEXT',
          content: JSON.stringify({ content: 'Xin chào' }),
          sender_role: 'CUSTOMER_SERVICE',
        },
      },
    )
    await expect(
      service.send({ tenantId: 'tenant-a' }, 'shop-1', 'conversation-1', 'x'.repeat(2001)),
    ).rejects.toMatchObject({ status: 422, code: 'INVALID_INPUT' })
    expect(replyApi).toHaveBeenCalledTimes(1)
  })

  it('rejects malformed provider pages instead of treating them as empty inboxes', async () => {
    const service = createTikTokShopCustomerService({
      api: vi.fn(async () => ({ next_page_token: '' })),
      replyApi: vi.fn(),
    })

    await expect(service.sync({ tenantId: 'tenant-a' }, 'shop-1')).rejects.toMatchObject({
      status: 502,
      code: 'TIKTOK_SHOP_INVALID_RESPONSE',
    })
  })
})
