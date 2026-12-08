import { describe, expect, it, vi } from 'vitest'
import { handleRoute } from './integrations.routes.mjs'

describe('TikTok Shop account routes', () => {
  it('persists real TikTok Shop Customer Service messages through the Inbox service', async () => {
    const actor = { tenantId: 'tenant-a', userId: 'owner-a', role: 'owner' }
    const conversations = [{ conversationId: 'remote-1', messages: [] }]
    const integrations = {
      syncTikTokShopMessages: vi.fn(async () => ({
        conversations,
        hasMoreConversations: false,
      })),
    }
    const business = {
      importTikTokShopMessages: vi.fn(() => ({
        importedConversations: 1,
        importedMessages: 2,
        skippedConversations: 0,
      })),
    }
    const send = vi.fn()

    await expect(
      handleRoute({
        request: { method: 'POST' },
        url: new URL(
          'http://localhost/api/v1/integrations/settings/tiktokshop/accounts/shop%2D1/inbox/sync',
        ),
        actor,
        integrations,
        business,
        send,
      }),
    ).resolves.toBe(true)

    expect(integrations.syncTikTokShopMessages).toHaveBeenCalledWith(actor, 'shop-1')
    expect(business.importTikTokShopMessages).toHaveBeenCalledWith(actor, 'shop-1', conversations)
    expect(send).toHaveBeenCalledWith(200, {
      shopId: 'shop-1',
      importedConversations: 1,
      importedMessages: 2,
      skippedConversations: 0,
      hasMoreConversations: false,
    })
  })

  it('claims a scoped conversation and sends through TikTok Shop before recording the reply', async () => {
    const actor = { tenantId: 'tenant-a', userId: 'member-a', role: 'member' }
    const events = []
    const integrations = {
      sendTikTokShopMessage: vi.fn(async () => {
        events.push('sent')
        return { messageId: 'remote-message-1', sentAt: '2026-03-16T10:00:00.000Z' }
      }),
    }
    const business = {
      getTikTokShopReplyTarget: vi.fn(() => ({
        shopId: 'shop-1',
        remoteConversationId: 'remote-conversation-1',
      })),
      claimTikTokShopConversation: vi.fn(() => events.push('claimed')),
      recordTikTokShopReply: vi.fn(() => {
        events.push('recorded')
        return { id: 'conversation-1' }
      }),
    }
    const send = vi.fn()

    await expect(
      handleRoute({
        request: { method: 'POST' },
        url: new URL(
          'http://localhost/api/v1/inbox/conversations/conversation-1/tiktokshop-messages',
        ),
        actor,
        integrations,
        business,
        readJson: async () => ({ text: 'Xin chào' }),
        send,
      }),
    ).resolves.toBe(true)

    expect(events).toEqual(['claimed', 'sent', 'recorded'])
    expect(integrations.sendTikTokShopMessage).toHaveBeenCalledWith(
      actor,
      'shop-1',
      'remote-conversation-1',
      'Xin chào',
    )
    expect(business.recordTikTokShopReply).toHaveBeenCalledWith(actor, 'conversation-1', {
      text: 'Xin chào',
      messageId: 'remote-message-1',
      sentAt: '2026-03-16T10:00:00.000Z',
    })
    expect(send).toHaveBeenCalledWith(200, { id: 'conversation-1' })
  })

  it('rejects client-supplied Shop identifiers when sending an Inbox reply', async () => {
    const integrations = { sendTikTokShopMessage: vi.fn() }
    const business = { getTikTokShopReplyTarget: vi.fn() }

    await expect(
      handleRoute({
        request: { method: 'POST' },
        url: new URL(
          'http://localhost/api/v1/inbox/conversations/conversation-1/tiktokshop-messages',
        ),
        actor: { tenantId: 'tenant-a', userId: 'staff-a', role: 'staff' },
        integrations,
        business,
        readJson: async () => ({ text: 'Xin chào', shopId: 'other-tenant-shop' }),
        send: vi.fn(),
      }),
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_FIELDS' })
    expect(business.getTikTokShopReplyTarget).not.toHaveBeenCalled()
    expect(integrations.sendTikTokShopMessage).not.toHaveBeenCalled()
  })
})
