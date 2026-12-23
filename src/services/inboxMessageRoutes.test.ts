import { it, expect } from 'vitest'
import { inboxMessageRequest } from './inboxMessageRoutes'

it('routes outgoing messages by channel and keeps notes internal', () => {
  const input = { type: 'outgoing', text: 'hello' } as const
  expect(inboxMessageRequest('tiktok', 'a/b', input)).toEqual({
    path: '/conversations/a%2Fb/tiktokshop-messages',
    body: { text: 'hello' },
  })
  expect(inboxMessageRequest('messenger', 'a/b', input).path).toBe(
    '/integrations/settings/facebook/conversations/a%2Fb/messages',
  )
  const note = { type: 'note', text: 'private' } as const
  for (const channel of ['messenger', 'tiktok', undefined]) {
    expect(inboxMessageRequest(channel, 'a/b', note)).toEqual({
      path: '/conversations/a%2Fb/messages',
      body: note,
    })
  }
})
