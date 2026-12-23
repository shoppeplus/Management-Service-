import type { SendMessageInput } from '../types/inbox'

type MessageRoute = (
  id: string,
  input: SendMessageInput,
) => { path: string; body: SendMessageInput | { text: string } }
const outgoingChannels = new Map<string, MessageRoute>([
  [
    'tiktok',
    (id, input) => ({
      path: `/conversations/${id}/tiktokshop-messages`,
      body: { text: input.text },
    }),
  ],
  [
    'messenger',
    (id, input) => ({
      path: `/integrations/settings/facebook/conversations/${id}/messages`,
      body: input,
    }),
  ],
])

export function inboxMessageRequest(
  channel: string | undefined,
  conversationId: string,
  input: SendMessageInput,
) {
  const id = encodeURIComponent(conversationId)
  const route = input.type === 'outgoing' && channel ? outgoingChannels.get(channel) : undefined
  return route ? route(id, input) : { path: `/conversations/${id}/messages`, body: input }
}
