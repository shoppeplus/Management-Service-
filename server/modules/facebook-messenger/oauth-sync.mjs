import { createHash, randomBytes } from 'node:crypto'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { createFacebookMessengerRepository } from './repository.mjs'
import { attachParticipantAvatars } from './profile.mjs'
import {
  cleanId,
  cleanOpenerOrigin,
  cleanText,
  fail,
  graphVersionPattern,
  requireFacebookAdmin,
} from './crypto-vault.mjs'

export function createFacebookOAuthSync({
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
}) {
  const asyncDb = createAsyncDatabase(db)
  const configuration = () => {
    let callback
    try {
      callback = new URL(redirectUri)
    } catch {
      fail(503, 'FACEBOOK_OAUTH_NOT_CONFIGURED', 'Chưa cấu hình FACEBOOK_REDIRECT_URI HTTPS.')
    }
    if (
      !appId ||
      !appSecret ||
      !vault.key ||
      !fetchImpl ||
      !graphVersionPattern.test(graphVersion) ||
      callback.protocol !== 'https:' ||
      callback.username ||
      callback.password ||
      callback.search ||
      callback.hash
    )
      fail(
        503,
        'FACEBOOK_OAUTH_NOT_CONFIGURED',
        'Cần cấu hình FACEBOOK_APP_ID, FACEBOOK_APP_SECRET, HTTPS redirect URI và khóa mã hóa.',
      )
    return callback
  }

  const saveState = async (actor, callback, openerOrigin) => {
    const state = randomBytes(32).toString('base64url')
    const stateHash = createHash('sha256').update(state).digest('hex')
    const encrypted = vault.encrypt(`${actor.tenantId}:facebook-oauth:${stateHash}`, {
      appId,
      appSecret,
      redirectUri: callback.href,
      openerOrigin,
    })
    const createdAt = now()
    await asyncDb.transaction(async (tx) => {
      const txRepo = createFacebookMessengerRepository(tx)
      await txRepo.deleteExpiredStates(createdAt.toISOString())
      await txRepo.insertState(
        stateHash,
        actor.tenantId,
        actor.userId,
        encrypted.ciphertext,
        encrypted.nonce,
        encrypted.authTag,
        new Date(createdAt.getTime() + 10 * 60 * 1000).toISOString(),
        createdAt.toISOString(),
      )
    })
    return state
  }

  const consumeState = async (actor, state) => {
    if (typeof state !== 'string' || !/^[A-Za-z0-9_-]{40,60}$/.test(state))
      fail(400, 'FACEBOOK_OAUTH_STATE_INVALID', 'Yêu cầu OAuth không hợp lệ hoặc đã hết hạn.')
    const stateHash = createHash('sha256').update(state).digest('hex')
    const row = await asyncDb.transaction(async (tx) => {
      const txRepo = createFacebookMessengerRepository(tx)
      const found = await txRepo.findState(stateHash)
      if (found) await txRepo.deleteState(stateHash)
      return found
    })
    if (
      !row ||
      row.expires_at <= now().toISOString() ||
      row.tenant_id !== actor.tenantId ||
      row.user_id !== actor.userId
    )
      fail(400, 'FACEBOOK_OAUTH_STATE_INVALID', 'Yêu cầu OAuth không hợp lệ hoặc đã hết hạn.')
    return vault.decrypt(
      `${actor.tenantId}:facebook-oauth:${stateHash}`,
      row,
      'FACEBOOK_OAUTH_STATE_UNREADABLE',
      'Không thể xác minh yêu cầu OAuth Facebook.',
    )
  }

  const validateOAuthInput = (input) => {
    const fields = Object.keys(input ?? {})
    if (
      input === null ||
      typeof input !== 'object' ||
      Array.isArray(input) ||
      fields.some((field) => !['state', 'code', 'error'].includes(field)) ||
      typeof input.state !== 'string'
    )
      fail(400, 'FACEBOOK_OAUTH_INVALID', 'Phản hồi OAuth Facebook không hợp lệ.')
    return input
  }

  const consumeCallbackState = async (state) => {
    if (typeof state !== 'string' || !/^[A-Za-z0-9_-]{40,60}$/.test(state))
      fail(400, 'FACEBOOK_OAUTH_STATE_INVALID', 'Yêu cầu OAuth không hợp lệ hoặc đã hết hạn.')
    const stateHash = createHash('sha256').update(state).digest('hex')
    const consumed = await asyncDb.transaction(async (tx) => {
      const txRepo = createFacebookMessengerRepository(tx)
      const row = await txRepo.findState(stateHash)
      if (row) await txRepo.deleteState(stateHash)
      if (!row || row.expires_at <= now().toISOString()) return null
      const actor = await txRepo.findActiveOAuthActor(row.user_id, row.tenant_id)
      return actor ? { row, actor } : null
    })
    if (!consumed)
      fail(400, 'FACEBOOK_OAUTH_STATE_INVALID', 'Yêu cầu OAuth không hợp lệ hoặc đã hết hạn.')
    return {
      actor: consumed.actor,
      credentials: vault.decrypt(
        `${consumed.actor.tenantId}:facebook-oauth:${stateHash}`,
        consumed.row,
        'FACEBOOK_OAUTH_STATE_UNREADABLE',
        'Không thể xác minh yêu cầu OAuth Facebook.',
      ),
    }
  }

  const completeOAuthWithCredentials = async (actor, input, credentials) => {
    try {
      if (!credentials.openerOrigin)
        fail(400, 'FACEBOOK_OAUTH_STATE_INVALID', 'Yêu cầu OAuth không hợp lệ hoặc đã hết hạn.')
      if (input.error)
        fail(400, 'FACEBOOK_OAUTH_DENIED', 'Bạn đã hủy hoặc Facebook từ chối yêu cầu kết nối.')
      const code = cleanText(input.code, 'Mã OAuth Facebook', 4096)
      const tokenParams = {
        client_id: credentials.appId,
        client_secret: credentials.appSecret,
        redirect_uri: credentials.redirectUri,
        code,
      }
      const shortToken = await graphApi.requestGraph('oauth/access_token', '', {
        params: tokenParams,
      })
      if (typeof shortToken?.access_token !== 'string' || !shortToken.access_token)
        fail(502, 'FACEBOOK_OAUTH_INVALID_RESPONSE', 'Facebook không trả về quyền truy cập.')
      const longToken = await graphApi.requestGraph('oauth/access_token', '', {
        params: {
          client_id: credentials.appId,
          client_secret: credentials.appSecret,
          grant_type: 'fb_exchange_token',
          fb_exchange_token: shortToken.access_token,
        },
      })
      if (typeof longToken?.access_token !== 'string' || !longToken.access_token)
        fail(502, 'FACEBOOK_OAUTH_INVALID_RESPONSE', 'Facebook không gia hạn được phiên đăng nhập.')
      const pages = await graphApi.listPageAccounts(longToken.access_token)
      const validPages = pages.filter(
        (page) =>
          /^\d{1,30}$/.test(String(page?.id ?? '')) &&
          typeof page?.name === 'string' &&
          typeof page?.access_token === 'string' &&
          page.access_token.length > 8,
      )
      if (!validPages.length)
        fail(
          422,
          'FACEBOOK_NO_PAGES',
          'Tài khoản này chưa có Facebook Page được cấp quyền quản lý hoặc Messenger.',
        )
      await graphApi.assertPageOwnership(actor.tenantId, validPages)
      const authorizedPages = await Promise.all(
        validPages.map(async (page) => {
          let webhookSubscribed = false
          try {
            webhookSubscribed = await graphApi.subscribePage(String(page.id), page.access_token)
          } catch {
            webhookSubscribed = false
          }
          return { ...page, webhookSubscribed }
        }),
      )
      await graphApi.savePages(actor.tenantId, authorizedPages)
      return {
        pages: authorizedPages.map((page) => ({
          pageId: String(page.id),
          accountName: page.name,
          webhookSubscribed: page.webhookSubscribed,
        })),
        openerOrigin: credentials.openerOrigin,
      }
    } catch (error) {
      if (error && typeof error === 'object') error.openerOrigin = credentials.openerOrigin
      throw error
    }
  }

  return {
    ready() {
      try {
        configuration()
        return true
      } catch {
        return false
      }
    },
    async beginOAuth(actor, requestedOpenerOrigin) {
      await requireFacebookAdmin(asyncDb, actor)
      const callback = configuration()
      const openerOrigin = cleanOpenerOrigin(requestedOpenerOrigin)
      const state = await saveState(actor, callback, openerOrigin)
      const url = new URL(`https://www.facebook.com/${graphVersion}/dialog/oauth`)
      url.search = new URLSearchParams({
        client_id: appId,
        redirect_uri: callback.href,
        response_type: 'code',
        state,
        scope: 'pages_show_list,pages_read_engagement,pages_manage_metadata,pages_messaging',
      }).toString()
      return { authorizationUrl: url.href, callbackOrigin: callback.origin, openerOrigin }
    },
    async completeOAuth(actor, input) {
      await requireFacebookAdmin(asyncDb, actor)
      const validatedInput = validateOAuthInput(input)
      const credentials = await consumeState(actor, validatedInput.state)
      return completeOAuthWithCredentials(actor, validatedInput, credentials)
    },
    async completeOAuthCallback(input) {
      const validatedInput = validateOAuthInput(input)
      const { actor, credentials } = await consumeCallbackState(validatedInput.state)
      return completeOAuthWithCredentials(actor, validatedInput, credentials)
    },
    async listPages(actor) {
      await requireFacebookAdmin(asyncDb, actor)
      return (await repository.listPages(actor.tenantId)).map((row) => ({
        pageId: row.page_id,
        accountName: row.account_name,
        webhookSubscribed: Boolean(row.webhook_subscribed),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }))
    },
    async syncPage(actor, pageId) {
      await requireFacebookAdmin(asyncDb, actor)
      const { credentials, row } = await graphApi.pageToken(actor, pageId)
      const page = cleanId(pageId, 'Facebook Page ID')
      const threads = []
      let after
      for (let pageNumber = 0; pageNumber < 10; pageNumber += 1) {
        const result = await graphApi.requestGraph(
          `${page}/conversations`,
          credentials.pageAccessToken,
          {
            params: {
              platform: 'messenger',
              fields: 'id,updated_time,participants',
              limit: 100,
              after,
            },
          },
        )
        if (!Array.isArray(result?.data))
          fail(502, 'FACEBOOK_INVALID_RESPONSE', 'Facebook không trả về danh sách hội thoại.')
        threads.push(...result.data)
        after = result?.paging?.cursors?.after
        if (!result?.paging?.next || typeof after !== 'string' || !after) break
      }
      const messages = []
      for (const thread of threads.slice(0, 500)) {
        if (typeof thread?.id !== 'string' || !Array.isArray(thread?.participants?.data)) continue
        const participant = thread.participants.data.find(
          (item) => item?.id && String(item.id) !== page,
        )
        if (!participant) continue
        let messageAfter
        for (let messagePage = 0; messagePage < 5; messagePage += 1) {
          const result = await graphApi.requestGraph(
            `${thread.id}/messages`,
            credentials.pageAccessToken,
            {
              params: {
                fields: 'id,from,to,message,created_time',
                limit: 100,
                after: messageAfter,
              },
            },
          )
          if (!Array.isArray(result?.data))
            fail(502, 'FACEBOOK_INVALID_RESPONSE', 'Facebook không trả về tin nhắn hội thoại.')
          for (const message of result.data) {
            const fromId = String(message?.from?.id ?? '')
            const recipients = Array.isArray(message?.to?.data) ? message.to.data : []
            const recipientId = String(
              recipients.find((item) => String(item?.id ?? '') !== page)?.id ?? '',
            )
            const participantId = fromId === page ? recipientId : fromId
            const messageId = typeof message?.id === 'string' ? message.id : ''
            const sentAt = Date.parse(message?.created_time)
            if (
              !participantId ||
              !messageId ||
              !Number.isFinite(sentAt) ||
              typeof message?.message !== 'string' ||
              !message.message.trim()
            )
              continue
            messages.push({
              participantId,
              participantName:
                fromId === page ? participant.name : message?.from?.name || participant.name,
              messageId,
              text: message.message.slice(0, 10000),
              sentAt: new Date(sentAt).toISOString(),
              direction: fromId === page ? 'outgoing' : 'incoming',
            })
          }
          messageAfter = result?.paging?.cursors?.after
          if (!result?.paging?.next || typeof messageAfter !== 'string' || !messageAfter) break
        }
      }
      const syncAt = now().toISOString()
      const connectionId = `fbm-${createHash('sha256')
        .update(`${actor.tenantId}:${page}`)
        .digest('hex')
        .slice(0, 32)}`
      await attachParticipantAvatars(graphApi, credentials.pageAccessToken, messages)
      await repository.updateLastSync({
        timestamp: syncAt,
        detail: 'Facebook Page Messenger · đồng bộ lịch sử',
        tenantId: actor.tenantId,
        id: connectionId,
      })
      return { pageId: page, accountName: row.account_name, messages }
    },
  }
}
