import { createHash } from 'node:crypto'
import { DomainError } from '../../database.mjs'
import { createFacebookMessengerRepository } from './repository.mjs'
import { cleanId, cleanText, createFacebookVault, fail } from './crypto-vault.mjs'
import { createFacebookGraphApi } from './graph-api.mjs'
import { createFacebookOAuthSync } from './oauth-sync.mjs'
import { verifyFacebookWebhookSignature } from './webhook-signature.mjs'

export function createFacebookMessenger(
  db,
  {
    appId = process.env.FACEBOOK_APP_ID || '',
    appSecret = process.env.FACEBOOK_APP_SECRET || '',
    redirectUri = process.env.FACEBOOK_REDIRECT_URI || '',
    graphVersion = process.env.FACEBOOK_GRAPH_API_VERSION || 'v27.0',
    encryptionKey = process.env.INTEGRATION_ENCRYPTION_KEY,
    fetchImpl = globalThis.fetch,
    now = () => new Date(),
  } = {},
) {
  const repository = createFacebookMessengerRepository(db)
  const vault = createFacebookVault(encryptionKey)
  const graphApi = createFacebookGraphApi({
    db,
    repository,
    vault,
    appId,
    appSecret,
    graphVersion,
    fetchImpl,
    now,
  })
  const oauthSync = createFacebookOAuthSync({
    db,
    repository,
    vault,
    graphApi,
    appId,
    appSecret,
    redirectUri,
    graphVersion,
    fetchImpl,
    now,
  })

  return {
    ready: oauthSync.ready,
    beginOAuth: oauthSync.beginOAuth,
    completeOAuth: oauthSync.completeOAuth,
    completeOAuthCallback: oauthSync.completeOAuthCallback,
    listPages: oauthSync.listPages,
    syncPage: oauthSync.syncPage,
    async sendMessage(actor, pageId, recipientId, text) {
      const page = cleanId(pageId, 'Facebook Page ID')
      const recipient = cleanId(recipientId, 'Facebook PSID')
      const message = cleanText(text, 'Tin nhắn', 2000)
      const { credentials } = graphApi.pageToken(actor, page, true)
      const result = await graphApi.requestGraph(`${page}/messages`, credentials.pageAccessToken, {
        method: 'POST',
        body: {
          recipient: { id: recipient },
          messaging_type: 'RESPONSE',
          message: { text: message },
        },
      })
      if (typeof result?.message_id !== 'string' || !result.message_id)
        fail(502, 'FACEBOOK_SEND_INVALID_RESPONSE', 'Facebook không xác nhận đã gửi tin nhắn.')
      return { messageId: result.message_id, sentAt: now().toISOString() }
    },
    async disconnectPage(actor, pageId) {
      const page = cleanId(pageId, 'Facebook Page ID')
      const { credentials } = graphApi.pageToken(actor, page)
      let response
      try {
        response = await fetchImpl(graphApi.graphUrl(`${page}/subscribed_apps`), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${credentials.pageAccessToken}` },
          signal: AbortSignal.timeout(10000),
        })
      } catch {
        fail(502, 'FACEBOOK_DISCONNECT_FAILED', 'Không thể ngắt webhook Facebook. Hãy thử lại.')
      }
      if (!response.ok)
        fail(502, 'FACEBOOK_DISCONNECT_FAILED', 'Facebook từ chối ngắt quyền webhook của Trang.')
      const connectionId = `fbm-${createHash('sha256')
        .update(`${actor.tenantId}:${page}`)
        .digest('hex')
        .slice(0, 32)}`
      repository.removePage(actor.tenantId, page, connectionId)
      return this.listPages(actor)
    },
    pageForWebhook(pageId) {
      const page = cleanId(pageId, 'Facebook Page ID')
      const rows = repository.findPageForWebhook(page)
      if (rows.length > 1)
        fail(
          409,
          'AMBIGUOUS_WEBHOOK_TENANT',
          'Facebook Page ID đang được gắn cho nhiều workspace khác nhau.',
        )
      const row = rows[0]
      return row
        ? { tenantId: row.tenant_id, pageId: row.page_id, accountName: row.account_name }
        : null
    },
    async participantNameForWebhook(pageId, participantId) {
      const page = cleanId(pageId, 'Facebook Page ID')
      const participant = cleanId(participantId, 'Facebook PSID')
      const webhookPage = this.pageForWebhook(page)
      if (!webhookPage) return null
      const row = repository.findPage(webhookPage.tenantId, page)
      if (!row) return null
      const customerId = `fbmc-${createHash('sha256')
        .update(`${webhookPage.tenantId}:${page}:${participant}`)
        .digest('hex')
        .slice(0, 32)}`
      const existing = repository.findCustomerName(webhookPage.tenantId, customerId)
      if (existing && !existing.name.startsWith('Facebook customer ')) return existing.name
      const credentials = vault.decrypt(
        `${webhookPage.tenantId}:facebook:${page}`,
        row,
        'FACEBOOK_CREDENTIALS_UNREADABLE',
        'Không thể giải mã quyền truy cập Facebook đã lưu.',
      )
      if (!credentials.pageAccessToken) return null
      let profile
      try {
        profile = await graphApi.requestGraph(participant, credentials.pageAccessToken, {
          params: { fields: 'first_name,last_name' },
          timeoutMs: 5000,
        })
      } catch (error) {
        if (!(error instanceof DomainError)) throw error
        console.warn('Facebook Messenger profile lookup failed:', error.code || 'UNKNOWN')
        return null
      }
      const name = [profile?.first_name, profile?.last_name]
        .filter((part) => typeof part === 'string')
        .join(' ')
        .trim()
      if (
        !name ||
        name.length > 200 ||
        [...name].some((character) => {
          const code = character.charCodeAt(0)
          return (code < 32 && ![9, 10, 13].includes(code)) || code === 127
        })
      )
        return null
      return name
    },
    verifyWebhookSignature(rawBody, signature, secret = appSecret) {
      return verifyFacebookWebhookSignature(rawBody, signature, secret)
    },
  }
}

const defaultServices = new WeakMap()

export function getFacebookMessengerService(db) {
  let service = defaultServices.get(db)
  if (!service) {
    service = createFacebookMessenger(db)
    defaultServices.set(db, service)
  }
  return service
}
