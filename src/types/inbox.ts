export type Channel =
  | 'shopee'
  | 'lazada'
  | 'tiktok'
  | 'zalo'
  | 'whatsapp'
  | 'instagram'
  | 'messenger'
  | 'livechat'
  | 'email'
export interface ChannelConnection {
  id: string
  channel: Channel
  accountName: string
  status: 'demo' | 'connected' | 'disconnected' | 'expired' | 'error' | 'unavailable'
  lastSyncedAt: string | null
  detail: string
}
export interface ChannelSyncResult {
  connection: ChannelConnection
  inbox: InboxData
  importedMessages: number
}
export type ConversationStatus = 'open' | 'pending' | 'resolved' | 'closed'
export type Priority = 'low' | 'normal' | 'high' | 'urgent'
export type { CustomerPotentialStatus, CustomerTenure } from './customerClassification'
import type { CustomerPotentialStatus, CustomerTenure } from './customerClassification'
export type InboxView =
  'mine' | 'all' | 'unassigned' | 'mentions' | 'bots' | 'teams' | 'views' | 'archive'
export interface Agent {
  id: string
  name: string
  initials: string
  color: string
}
export interface Team {
  id: string
  name: string
}
export interface Customer {
  id: string
  name: string
  phone: string
  email: string
  company: string
  membership: 'Standard' | 'Silver' | 'Gold' | 'Platinum'
  location: string
  avatarColor: string
  avatarUrl?: string
  firstInboundAt: string | null
  tenure: CustomerTenure
  daysSinceFirstInbound: number | null
  potentialStatus: CustomerPotentialStatus
  potentialUpdatedBy: string | null
  potentialUpdatedAt: string | null
}
export interface Attachment {
  id: string
  name: string
  size: number
  type: string
  url?: string
}
export interface Message {
  id: string
  type: 'incoming' | 'outgoing' | 'note'
  origin?: 'human' | 'ai'
  text: string
  sentAt: string
  delivery: 'sent' | 'delivered' | 'read'
  deliveryStatus?: 'pending' | 'sent' | 'failed'
  authorName?: string
  attachments?: Attachment[]
}
export interface Conversation {
  id: string
  customerId: string
  channel: Channel
  status: ConversationStatus
  priority: Priority
  assigneeId: string | null
  teamId: string | null
  subject: string
  unread: number
  lastMessageAt: string
  dueAt: string
  sourceUrl: string | null
  connectionId?: string
  externalId?: string
  category?: string
  shopId?: string
  tags: string[]
  mentioned: boolean
  bot: boolean
  messages: Message[]
}
export interface InboxData {
  customers: Customer[]
  conversations: Conversation[]
  agents: Agent[]
  teams: Team[]
  newCustomerWindowDays: number
  connections?: ChannelConnection[]
  cursor?: string
}
export interface InboxUnchanged {
  unchanged: true
  cursor: string
}
export type InboxPollResult = InboxData | InboxUnchanged
export type ConversationPatch = Partial<
  Pick<Conversation, 'status' | 'priority' | 'assigneeId' | 'teamId' | 'unread' | 'tags' | 'dueAt'>
>
type CustomerClassificationFields =
  | 'firstInboundAt'
  | 'tenure'
  | 'daysSinceFirstInbound'
  | 'potentialStatus'
  | 'potentialUpdatedBy'
  | 'potentialUpdatedAt'
export type CustomerPatch = Partial<
  Omit<Customer, 'id' | 'avatarColor' | 'avatarUrl' | CustomerClassificationFields>
>
export type CustomerInput = Omit<
  Customer,
  'id' | 'avatarColor' | 'avatarUrl' | CustomerClassificationFields
>
export interface SendMessageInput {
  requestId?: string
  text: string
  type: 'outgoing' | 'note'
  attachments?: Attachment[]
}
export interface InboxService {
  load(): Promise<InboxData>
  poll(knownCursor: string): Promise<InboxPollResult>
  listConnections(): Promise<ChannelConnection[]>
  syncConnection(id: string, requestId: string): Promise<ChannelSyncResult>
  beginChannelConnection(channel: Channel): Promise<string>
  createCustomer(input: CustomerInput): Promise<Customer>
  updateConversation(id: string, patch: ConversationPatch): Promise<Conversation>
  updateCustomer(id: string, patch: CustomerPatch): Promise<Customer>
  updateCustomerPotential(
    id: string,
    status: CustomerPotentialStatus,
  ): Promise<Pick<Customer, CustomerClassificationFields>>
  updateNewCustomerWindowDays(days: number): Promise<number>
  sendMessage(id: string, input: SendMessageInput): Promise<Conversation>
  resetConversations(): Promise<InboxData>
  reset(): Promise<InboxData>
}
