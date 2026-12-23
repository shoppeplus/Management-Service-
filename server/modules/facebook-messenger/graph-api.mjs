import { createHash } from 'node:crypto'
import { recordExpiryAsync } from '../notifications/service.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { cleanId, cleanText, fail, requireFacebookAdmin } from './crypto-vault.mjs'
import { createFacebookMessengerRepository } from './repository.mjs'

export function createFacebookGraphApi({
  db,
  repository,
  vault,
  appId,
  appSecret,
  graphVersion,
  fetchImpl,
  now,
}) {
  const asyncDb = db ? createAsyncDatabase(db) : null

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

  const requestGraph = async (
    path,
    accessToken,
    { method = 'GET', params = {}, body, timeoutMs = 15000 } = {},
  ) => {
    const exchange = path === 'oauth/access_token'
    const url = graphUrl(path, exchange ? {} : params)
    let response
    try {
      response = await fetchImpl(url, {
        method: exchange ? 'POST' : method,
        redirect: 'error',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        headers: {
          Accept: 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(exchange
          ? { body: new URLSearchParams(params) }
          : body === undefined
            ? {}
            : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(timeoutMs),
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
    if (response.status >= 500 && path.endsWith('/messages'))
      fail(502, 'FACEBOOK_API_UNAVAILABLE', 'Facebook chưa xác nhận kết quả gửi.')
    if (!response.ok || result?.error) {
      const code = Number.isSafeInteger(result?.error?.code) ? result.error.code : null
      const subcode = Number.isSafeInteger(result?.error?.error_subcode)
        ? result.error.error_subcode
        : null
      const rawMessage = typeof result?.error?.message === 'string' ? result.error.message : ''
      const isOutsideWindow =
        code === 10 &&
        (subcode === 2018278 || /outside of allowed window|24[\s-]*hour/i.test(rawMessage))
      const message = isOutsideWindow
        ? 'Hội thoại đã quá giới hạn phản hồi 24 giờ của Facebook Messenger kể từ tin nhắn cuối của khách. Cần chờ khách nhắn lại để tiếp tục gửi tin.'
        : code === 10 || code === 200
          ? 'Facebook từ chối quyền Page hoặc quyền Messenger. Kiểm tra quyền ứng dụng và quyền MESSAGING trên Trang.'
          : 'Facebook từ chối yêu cầu. Kiểm tra quyền ứng dụng, Page và trạng thái hội thoại.'
      const metaCode =
        code === null
          ? ''
          : subcode === null
            ? ` (Meta error ${code})`
            : ` (Meta error ${code}/${subcode})`
      fail(
        response.status === 401 || code === 190 ? 401 : isOutsideWindow ? 422 : 502,
        response.status === 401 || code === 190
          ? 'FACEBOOK_REAUTH_REQUIRED'
          : 'FACEBOOK_API_FAILED',
        `${message}${metaCode}`,
      )
    }
    return result
  }

  const decryptPage = (row) =>
    vault.decrypt(
      `${row.tenant_id}:facebook:${row.page_id}`,
      row,
      'FACEBOOK_CREDENTIALS_UNREADABLE',
      'Không thể giải mã quyền truy cập Facebook đã lưu.',
    )

  const pageToken = async (actor, pageId, allowInboxSender = false) => {
    if (allowInboxSender) {
      if (
        !actor?.tenantId ||
        !actor?.userId ||
        !(await repository.hasActiveUser(actor.tenantId, actor.userId))
      )
        fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    } else {
      await requireFacebookAdmin(asyncDb, actor)
    }
    const cleanPageId = cleanId(pageId, 'Facebook Page ID')
    const row = await repository.findPage(actor.tenantId, cleanPageId)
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
      params: { subscribed_fields: 'messages,messaging_postbacks,message_echoes' },
    })
    return result?.success === true
  }

  const unsubscribePage = async (pageId, pageToken) => {
    const path = `${pageId}/subscribed_apps`
    try {
      const result = await requestGraph(path, `${appId}|${appSecret}`, {
        method: 'DELETE',
        timeoutMs: 9000,
      })
      if (result?.success === true && result.messaging_success !== false) return
      fail(502, 'FACEBOOK_DISCONNECT_FAILED', 'Facebook không xác nhận đã ngắt webhook của Trang.')
    } catch (error) {
      // A previous DELETE can succeed remotely before the local transaction fails.
      if (error.status !== 502) throw error
      const subscriptions = await requestGraph(path, pageToken, {
        params: { fields: 'id' },
        timeoutMs: 4000,
      }).catch(() => null)
      if (
        !appId ||
        !Array.isArray(subscriptions?.data) ||
        subscriptions.paging?.next ||
        subscriptions.data.some((app) => typeof app?.id !== 'string' || !app.id || app.id === appId)
      )
        throw error
    }
  }

  const assertPageOwnership = async (tenantId, pages, repo = repository) => {
    for (const page of pages) {
      const pageId = cleanId(String(page.id ?? ''), 'Facebook Page ID')
      if ((await repo.findPageForWebhook(pageId)).some((row) => row.tenant_id !== tenantId))
        fail(
          409,
          'FACEBOOK_PAGE_CONFLICT',
          'Trang đã được liên kết với doanh nghiệp khác. Cần đối soát quyền sở hữu.',
        )
    }
  }
  const savePages = async (tenantId, pages) => {
    const timestamp = now().toISOString()
    await asyncDb.transaction(async (tx) => {
      const txRepo = createFacebookMessengerRepository(tx)
      // Recheck under the database write lock after the external subscription calls.
      await assertPageOwnership(tenantId, pages, txRepo)
      for (const page of pages) {
        const pageId = cleanId(String(page.id ?? ''), 'Facebook Page ID')
        const accountName = cleanText(page.name, 'Tên Facebook Page', 120)
        const pageAccessToken = cleanText(page.access_token, 'Page access token', 4000)
        await recordExpiryAsync(tx, tenantId, 'messenger', pageId, page.expires_at)
        const encrypted = vault.encrypt(`${tenantId}:facebook:${pageId}`, { pageAccessToken })
        await txRepo.savePage(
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
        await txRepo.saveConnection({
          id: connectionId,
          tenantId,
          accountName,
          detail: page.webhookSubscribed
            ? 'Facebook Page Messenger · Webhook'
            : 'Facebook Page Messenger · Webhook chưa đăng ký',
          timestamp,
        })
      }
    })
  }

  return {
    graphUrl,
    requestGraph,
    pageToken,
    listPageAccounts,
    subscribePage,
    unsubscribePage,
    assertPageOwnership,
    savePages,
    appId,
    appSecret,
  }
}
