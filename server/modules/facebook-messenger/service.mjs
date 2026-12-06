import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto'
import { DomainError, transaction } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const graphVersionPattern = /^v\d+\.\d+$/

const keyFromBase64 = (value) => {
  if (typeof value !== 'string') return null
  const key = Buffer.from(value, 'base64')
  return key.length === 32 && key.toString('base64') === value ? key : null
}

const cleanId = (value, label) => {
  if (typeof value !== 'string' || !/^\d{1,30}$/.test(value.trim()))
    fail(422, 'FACEBOOK_INVALID_ID', `${label} không hợp lệ.`)
  return value.trim()
}

const cleanText = (value, label, max = 500) => {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > max ||
    [...value].some((character) => {
      const code = character.charCodeAt(0)
      return (code < 32 && ![9, 10, 13].includes(code)) || code === 127
    })
  )
    fail(422, 'FACEBOOK_INVALID_INPUT', `${label} không hợp lệ.`)
  return value.trim()
}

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
  const key = keyFromBase64(encryptionKey)
  const rowForPage = db.prepare('SELECT * FROM facebook_pages WHERE tenant_id=? AND page_id=?')
  const pagesForTenant = db.prepare(
    'SELECT page_id,account_name,webhook_subscribed,created_at,updated_at FROM facebook_pages WHERE tenant_id=? ORDER BY account_name COLLATE NOCASE,page_id',
  )
  const upsertPage = db.prepare(
    `INSERT INTO facebook_pages(
      tenant_id,page_id,account_name,ciphertext,nonce,auth_tag,webhook_subscribed,created_at,updated_at
    ) VALUES(?,?,?,?,?,?,?,?,?)
    ON CONFLICT(tenant_id,page_id) DO UPDATE SET
      account_name=excluded.account_name,ciphertext=excluded.ciphertext,
      nonce=excluded.nonce,auth_tag=excluded.auth_tag,
      webhook_subscribed=excluded.webhook_subscribed,updated_at=excluded.updated_at`,
  )
  const insertState = db.prepare(
    'INSERT INTO facebook_oauth_states(state_hash,tenant_id,user_id,ciphertext,nonce,auth_tag,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?)',
  )
  const findState = db.prepare('SELECT * FROM facebook_oauth_states WHERE state_hash=?')
  const deleteState = db.prepare('DELETE FROM facebook_oauth_states WHERE state_hash=?')
  const requireAdmin = (actor) => {
    if (!actor?.tenantId || !actor?.userId || !['owner', 'admin'].includes(actor.role))
      fail(403, 'FORBIDDEN', 'Chỉ owner/admin có thể quản lý kết nối Facebook.')
  }
  const requireEncryption = () => {
    if (!key)
      fail(503, 'FACEBOOK_STORAGE_NOT_CONFIGURED', 'Máy chủ chưa cấu hình khóa mã hóa tích hợp.')
  }
  const encrypt = (aad, value) => {
    requireEncryption()
    const nonce = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, nonce)
    cipher.setAAD(Buffer.from(aad))
    const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
    return {
      ciphertext: ciphertext.toString('base64'),
      nonce: nonce.toString('base64'),
      authTag: cipher.getAuthTag().toString('base64'),
    }
  }
  const decrypt = (aad, row, code, message) => {
    requireEncryption()
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(row.nonce, 'base64'))
      decipher.setAAD(Buffer.from(aad))
      decipher.setAuthTag(Buffer.from(row.auth_tag, 'base64'))
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(row.ciphertext, 'base64')),
        decipher.final(),
      ]).toString('utf8')
      const credentials = JSON.parse(plaintext)
      if (!isRecord(credentials)) throw new Error('Invalid encrypted payload')
      return credentials
    } catch {
      fail(500, code, message)
    }
  }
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
      !key ||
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
  const saveState = (actor, callback) => {
    const state = randomBytes(32).toString('base64url')
    const stateHash = createHash('sha256').update(state).digest('hex')
    const encrypted = encrypt(`${actor.tenantId}:facebook-oauth:${stateHash}`, {
      appId,
      appSecret,
      redirectUri: callback.href,
    })
    const createdAt = now()
    transaction(db, () => {
      db.prepare('DELETE FROM facebook_oauth_states WHERE expires_at<=?').run(
        createdAt.toISOString(),
      )
      insertState.run(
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
  const consumeState = (actor, state) => {
    if (typeof state !== 'string' || !/^[A-Za-z0-9_-]{40,60}$/.test(state))
      fail(400, 'FACEBOOK_OAUTH_STATE_INVALID', 'Yêu cầu OAuth không hợp lệ hoặc đã hết hạn.')
    const stateHash = createHash('sha256').update(state).digest('hex')
    const row = transaction(db, () => {
      const found = findState.get(stateHash)
      if (found) deleteState.run(stateHash)
      return found
    })
    if (
      !row ||
      row.expires_at <= now().toISOString() ||
      row.tenant_id !== actor.tenantId ||
      row.user_id !== actor.userId
    )
      fail(400, 'FACEBOOK_OAUTH_STATE_INVALID', 'Yêu cầu OAuth không hợp lệ hoặc đã hết hạn.')
    return decrypt(
      `${actor.tenantId}:facebook-oauth:${stateHash}`,
      row,
      'FACEBOOK_OAUTH_STATE_UNREADABLE',
      'Không thể xác minh yêu cầu OAuth Facebook.',
    )
  }
  const graphUrl = (path, params = {}) => {
    const safePath = path.replace(/^\/+/, '')
    if (!/^[A-Za-z0-9_./-]+$/.test(safePath))
      fail(400, 'FACEBOOK_INVALID_PATH', 'Đường dẫn Facebook không hợp lệ.')
    const url = new URL(`https://graph.facebook.com/${graphVersion}/${safePath}`)
    for (const [name, value] of Object.entries(params))
      if (value !== undefined && value !== null && value !== '')
        url.searchParams.set(name, String(value))
    return url
  }
  const requestGraph = async (path, accessToken, { method = 'GET', params = {}, body } = {}) => {
    const url = graphUrl(path, params)
    let response
    try {
      response = await fetchImpl(url, {
        method,
        headers: {
          Accept: 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(15000),
      })
    } catch {
      fail(502, 'FACEBOOK_API_UNAVAILABLE', 'Không thể kết nối Facebook. Hãy thử lại.')
    }
    let result
    try {
      result = await response.json()
    } catch {
      fail(502, 'FACEBOOK_INVALID_RESPONSE', 'Facebook trả về dữ liệu không hợp lệ.')
    }
    if (!response.ok || result?.error) {
      const code = Number.isSafeInteger(result?.error?.code) ? result.error.code : null
      fail(
        response.status === 401 || code === 190 ? 401 : 502,
        response.status === 401 || code === 190
          ? 'FACEBOOK_REAUTH_REQUIRED'
          : 'FACEBOOK_API_FAILED',
        code === 10 || code === 200
          ? 'Facebook từ chối quyền Page hoặc quyền Messenger. Kiểm tra quyền ứng dụng và quyền MESSAGING trên Trang.'
          : 'Facebook từ chối yêu cầu. Kiểm tra quyền ứng dụng, Page và trạng thái hội thoại.',
      )
    }
    return result
  }
  const decryptPage = (row) =>
    decrypt(
      `${row.tenant_id}:facebook:${row.page_id}`,
      row,
      'FACEBOOK_CREDENTIALS_UNREADABLE',
      'Không thể giải mã quyền truy cập Facebook đã lưu.',
    )
  const pageToken = (actor, pageId) => {
    requireAdmin(actor)
    const cleanPageId = cleanId(pageId, 'Facebook Page ID')
    const row = rowForPage.get(actor.tenantId, cleanPageId)
    if (!row) fail(404, 'FACEBOOK_PAGE_NOT_FOUND', 'Không tìm thấy Trang Facebook đã kết nối.')
    const credentials = decryptPage(row)
    if (typeof credentials.pageAccessToken !== 'string' || !credentials.pageAccessToken)
      fail(401, 'FACEBOOK_REAUTH_REQUIRED', 'Facebook Page cần được kết nối lại.')
    return { row, credentials, pageId: cleanPageId }
  }
  const listPageAccounts = async (userToken) => {
    const pages = []
    let after
    for (let page = 0; page < 20; page += 1) {
      const result = await requestGraph('me/accounts', userToken, {
        params: { fields: 'id,name,access_token', limit: 100, after },
      })
      if (!Array.isArray(result?.data))
        fail(502, 'FACEBOOK_INVALID_RESPONSE', 'Facebook không trả về danh sách Trang.')
      pages.push(...result.data)
      after = result?.paging?.cursors?.after
      if (!result?.paging?.next || typeof after !== 'string' || !after) break
    }
    return pages
  }
  const subscribePage = async (pageId, token) => {
    const result = await requestGraph(`${pageId}/subscribed_apps`, token, {
      method: 'POST',
      params: { subscribed_fields: 'messages,messaging_postbacks' },
    })
    return result?.success === true
  }
  const savePages = (tenantId, pages) => {
    const timestamp = now().toISOString()
    transaction(db, () => {
      for (const page of pages) {
        const pageId = cleanId(String(page.id ?? ''), 'Facebook Page ID')
        const accountName = cleanText(page.name, 'Tên Facebook Page', 120)
        const pageAccessToken = cleanText(page.access_token, 'Page access token', 4000)
        const encrypted = encrypt(`${tenantId}:facebook:${pageId}`, { pageAccessToken })
        upsertPage.run(
          tenantId,
          pageId,
          accountName,
          encrypted.ciphertext,
          encrypted.nonce,
          encrypted.authTag,
          page.webhookSubscribed ? 1 : 0,
          timestamp,
          timestamp,
        )
        const connectionId = `fbm-${createHash('sha256')
          .update(`${tenantId}:${pageId}`)
          .digest('hex')
          .slice(0, 32)}`
        db.prepare(
          `INSERT INTO channel_connections(
            id,tenant_id,channel,account_name,status,last_synced_at,detail,created_at,updated_at
          ) VALUES(?,?,'messenger',?,'connected',NULL,?,?,?)
          ON CONFLICT(id) DO UPDATE SET
            account_name=excluded.account_name,status='connected',
            detail=excluded.detail,updated_at=excluded.updated_at
          WHERE channel_connections.tenant_id=excluded.tenant_id`,
        ).run(
          connectionId,
          tenantId,
          accountName,
          page.webhookSubscribed
            ? 'Facebook Page Messenger · Webhook'
            : 'Facebook Page Messenger · Webhook chưa đăng ký',
          timestamp,
          timestamp,
        )
      }
    })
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
    beginOAuth(actor) {
      requireAdmin(actor)
      const callback = configuration()
      const state = saveState(actor, callback)
      const url = new URL(`https://www.facebook.com/${graphVersion}/dialog/oauth`)
      url.search = new URLSearchParams({
        client_id: appId,
        redirect_uri: callback.href,
        response_type: 'code',
        state,
        scope: 'pages_show_list,pages_read_engagement,pages_manage_metadata,pages_messaging',
      }).toString()
      return { authorizationUrl: url.href, callbackOrigin: callback.origin }
    },
    async completeOAuth(actor, input) {
      requireAdmin(actor)
      const fields = Object.keys(input ?? {})
      if (
        !isRecord(input) ||
        fields.some((field) => !['state', 'code', 'error'].includes(field)) ||
        typeof input.state !== 'string'
      )
        fail(400, 'FACEBOOK_OAUTH_INVALID', 'Phản hồi OAuth Facebook không hợp lệ.')
      const credentials = consumeState(actor, input.state)
      if (input.error)
        fail(400, 'FACEBOOK_OAUTH_DENIED', 'Bạn đã hủy hoặc Facebook từ chối yêu cầu kết nối.')
      const code = cleanText(input.code, 'Mã OAuth Facebook', 4096)
      const tokenParams = {
        client_id: credentials.appId,
        client_secret: credentials.appSecret,
        redirect_uri: credentials.redirectUri,
        code,
      }
      const shortToken = await requestGraph('oauth/access_token', '', { params: tokenParams })
      if (typeof shortToken?.access_token !== 'string' || !shortToken.access_token)
        fail(502, 'FACEBOOK_OAUTH_INVALID_RESPONSE', 'Facebook không trả về quyền truy cập.')
      const longToken = await requestGraph('oauth/access_token', '', {
        params: {
          client_id: credentials.appId,
          client_secret: credentials.appSecret,
          grant_type: 'fb_exchange_token',
          fb_exchange_token: shortToken.access_token,
        },
      })
      if (typeof longToken?.access_token !== 'string' || !longToken.access_token)
        fail(502, 'FACEBOOK_OAUTH_INVALID_RESPONSE', 'Facebook không gia hạn được phiên đăng nhập.')
      const pages = await listPageAccounts(longToken.access_token)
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
      const authorizedPages = await Promise.all(
        validPages.map(async (page) => {
          let webhookSubscribed = false
          try {
            webhookSubscribed = await subscribePage(String(page.id), page.access_token)
          } catch {
            webhookSubscribed = false
          }
          return { ...page, webhookSubscribed }
        }),
      )
      savePages(actor.tenantId, authorizedPages)
      return {
        pages: authorizedPages.map((page) => ({
          pageId: String(page.id),
          accountName: page.name,
          webhookSubscribed: page.webhookSubscribed,
        })),
      }
    },
    listPages(actor) {
      requireAdmin(actor)
      return pagesForTenant.all(actor.tenantId).map((row) => ({
        pageId: row.page_id,
        accountName: row.account_name,
        webhookSubscribed: Boolean(row.webhook_subscribed),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }))
    },
    async syncPage(actor, pageId) {
      requireAdmin(actor)
      const { credentials, row } = pageToken(actor, pageId)
      const page = cleanId(pageId, 'Facebook Page ID')
      const threads = []
      let after
      for (let pageNumber = 0; pageNumber < 10; pageNumber += 1) {
        const result = await requestGraph(`${page}/conversations`, credentials.pageAccessToken, {
          params: {
            platform: 'messenger',
            fields: 'id,updated_time,participants',
            limit: 100,
            after,
          },
        })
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
          const result = await requestGraph(`${thread.id}/messages`, credentials.pageAccessToken, {
            params: {
              fields: 'id,from,to,message,created_time',
              limit: 100,
              after: messageAfter,
            },
          })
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
      db.prepare(
        'UPDATE channel_connections SET last_synced_at=?,detail=?,updated_at=? WHERE tenant_id=? AND id=?',
      ).run(
        syncAt,
        'Facebook Page Messenger · đồng bộ lịch sử',
        syncAt,
        actor.tenantId,
        `fbm-${createHash('sha256').update(`${actor.tenantId}:${page}`).digest('hex').slice(0, 32)}`,
      )
      return { pageId: page, accountName: row.account_name, messages }
    },
    async sendMessage(actor, pageId, recipientId, text) {
      const page = cleanId(pageId, 'Facebook Page ID')
      const recipient = cleanId(recipientId, 'Facebook PSID')
      const message = cleanText(text, 'Tin nhắn', 2000)
      const { credentials } = pageToken(actor, page)
      const result = await requestGraph(`${page}/messages`, credentials.pageAccessToken, {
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
      requireAdmin(actor)
      const page = cleanId(pageId, 'Facebook Page ID')
      const row = rowForPage.get(actor.tenantId, page)
      if (!row) fail(404, 'FACEBOOK_PAGE_NOT_FOUND', 'Không tìm thấy Trang Facebook đã kết nối.')
      const credentials = decryptPage(row)
      let response
      try {
        response = await fetchImpl(graphUrl(`${page}/subscribed_apps`), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${credentials.pageAccessToken}` },
          signal: AbortSignal.timeout(10000),
        })
      } catch {
        fail(502, 'FACEBOOK_DISCONNECT_FAILED', 'Không thể ngắt webhook Facebook. Hãy thử lại.')
      }
      if (!response.ok)
        fail(502, 'FACEBOOK_DISCONNECT_FAILED', 'Facebook từ chối ngắt quyền webhook của Trang.')
      transaction(db, () => {
        db.prepare('DELETE FROM facebook_pages WHERE tenant_id=? AND page_id=?').run(
          actor.tenantId,
          page,
        )
        db.prepare('DELETE FROM channel_connections WHERE tenant_id=? AND id=?').run(
          actor.tenantId,
          `fbm-${createHash('sha256').update(`${actor.tenantId}:${page}`).digest('hex').slice(0, 32)}`,
        )
      })
      return this.listPages(actor)
    },
    pageForWebhook(pageId) {
      const page = cleanId(pageId, 'Facebook Page ID')
      const rows = db
        .prepare(
          'SELECT tenant_id,page_id,account_name FROM facebook_pages WHERE page_id=? LIMIT 2',
        )
        .all(page)
      if (rows.length > 1) {
        fail(
          409,
          'AMBIGUOUS_WEBHOOK_TENANT',
          'Facebook Page ID đang được gắn cho nhiều workspace khác nhau.',
        )
      }
      const row = rows[0]
      return row
        ? { tenantId: row.tenant_id, pageId: row.page_id, accountName: row.account_name }
        : null
    },
    verifyWebhookSignature(rawBody, signature, secret = appSecret) {
      if (
        typeof secret !== 'string' ||
        !secret ||
        typeof signature !== 'string' ||
        !/^sha256=[a-f0-9]{64}$/i.test(signature)
      )
        return false
      const digest = Buffer.from(
        `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`,
      )
      const actual = Buffer.from(signature)
      return actual.length === digest.length && timingSafeEqual(actual, digest)
    },
  }
}
