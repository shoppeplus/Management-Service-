import { createHash } from 'node:crypto'
import { DomainError } from '../../database.mjs'
import { createFacebookMessengerRepository } from './repository.mjs'
import { cleanId, cleanText, createFacebookVault, fail } from './crypto-vault.mjs'
import { createFacebookGraphApi } from './graph-api.mjs'
import { createFacebookOAuthSync } from './oauth-sync.mjs'
import { cleanAvatarUrl } from './profile.mjs'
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
    async sendMessage(actor, pageId, recipientId, text, metadata) {
      const page = cleanId(pageId, 'Facebook Page ID')
      const recipient = cleanId(recipientId, 'Facebook PSID')
      const message = cleanText(text, 'Tin nhắn', 2000)
      const { credentials } = await graphApi.pageToken(actor, page, true)
      const result = await graphApi.requestGraph(`${page}/messages`, credentials.pageAccessToken, {
        method: 'POST',
        body: {
          recipient: { id: recipient },
          messaging_type: 'RESPONSE',
          message: { text: message, ...(metadata ? { metadata } : {}) },
        },
      })
      if (typeof result?.message_id !== 'string' || !result.message_id)
        fail(502, 'FACEBOOK_SEND_INVALID_RESPONSE', 'Facebook không xác nhận đã gửi tin nhắn.')
      return { messageId: result.message_id, sentAt: now().toISOString() }
    },
    async disconnectPage(actor, pageId) {
      const page = cleanId(pageId, 'Facebook Page ID')
      const { credentials } = await graphApi.pageToken(actor, page)
      // A legacy duplicate must not unsubscribe the remaining workspace.
      if ((await repository.findPageForWebhook(page)).length === 1)
        await graphApi.unsubscribePage(page, credentials.pageAccessToken)
      const connectionId = `fbm-${createHash('sha256')
        .update(`${actor.tenantId}:${page}`)
        .digest('hex')
        .slice(0, 32)}`
      await repository.removePage(actor.tenantId, page, connectionId, now().toISOString())
      return this.listPages(actor)
    },
    async pageForWebhook(pageId) {
      const page = cleanId(pageId, 'Facebook Page ID')
      const rows = await repository.findPageForWebhook(page)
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
    async participantProfileForWebhook(pageId, participantId) {
      const page = cleanId(pageId, 'Facebook Page ID')
      const participant = cleanId(participantId, 'Facebook PSID')
      const webhookPage = await this.pageForWebhook(page)
      if (!webhookPage) return null
      const row = await repository.findPage(webhookPage.tenantId, page)
      if (!row) return null
      const customerId = `fbmc-${createHash('sha256')
        .update(`${webhookPage.tenantId}:${page}:${participant}`)
        .digest('hex')
        .slice(0, 32)}`
      const existing = await repository.findCustomerName(webhookPage.tenantId, customerId)
      const hasRealName = Boolean(existing && !existing.name.startsWith('Facebook customer '))
      const existingAvatar = typeof existing?.avatar_url === 'string' ? existing.avatar_url : ''
      if (hasRealName && existingAvatar) return { name: existing.name, avatarUrl: existingAvatar }
      const credentials = vault.decrypt(
        `${webhookPage.tenantId}:facebook:${page}`,
        row,
        'FACEBOOK_CREDENTIALS_UNREADABLE',
        'Không thể giải mã quyền truy cập Facebook đã lưu.',
      )
      if (!credentials.pageAccessToken)
        return hasRealName ? { name: existing.name, avatarUrl: existingAvatar } : null
      let profile
      try {
        profile = await graphApi.requestGraph(participant, credentials.pageAccessToken, {
          params: { fields: 'first_name,last_name,profile_pic' },
          timeoutMs: 5000,
        })
      } catch (error) {
        if (!(error instanceof DomainError)) throw error
        try {
          profile = await graphApi.requestGraph(participant, credentials.pageAccessToken, {
            params: { fields: 'first_name,last_name' },
            timeoutMs: 5000,
          })
        } catch (fallbackError) {
          if (!(fallbackError instanceof DomainError)) throw fallbackError
          console.warn('Facebook Messenger profile lookup failed:', fallbackError.code || 'UNKNOWN')
          return hasRealName ? { name: existing.name, avatarUrl: existingAvatar } : null
        }
      }
      const rawName = [profile?.first_name, profile?.last_name]
        .filter((part) => typeof part === 'string')
        .join(' ')
        .trim()
      const validName =
        rawName &&
        rawName.length <= 200 &&
        ![...rawName].some((character) => {
          const code = character.charCodeAt(0)
          return (code < 32 && ![9, 10, 13].includes(code)) || code === 127
        })
          ? rawName
          : hasRealName
            ? existing.name
            : null
      const avatarUrl = cleanAvatarUrl(profile?.profile_pic) || existingAvatar
      if (!validName && !avatarUrl) return null
      return { name: validName, avatarUrl }
    },
    async participantNameForWebhook(pageId, participantId) {
      const profile = await this.participantProfileForWebhook(pageId, participantId)
      return profile?.name ?? null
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
