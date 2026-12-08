import { createHash } from 'node:crypto'
import { transaction } from '../../database.mjs'
import { cleanId, cleanText, fail, requireFacebookAdmin } from './crypto-vault.mjs'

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
    vault.decrypt(
      `${row.tenant_id}:facebook:${row.page_id}`,
      row,
      'FACEBOOK_CREDENTIALS_UNREADABLE',
      'Không thể giải mã quyền truy cập Facebook đã lưu.',
    )

  const pageToken = (actor, pageId, allowInboxSender = false) => {
    if (allowInboxSender) {
      if (
        !actor?.tenantId ||
        !actor?.userId ||
        !repository.hasActiveUser(actor.tenantId, actor.userId)
      )
        fail(401, 'UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.')
    } else {
      requireFacebookAdmin(actor)
    }
    const cleanPageId = cleanId(pageId, 'Facebook Page ID')
    const row = repository.findPage(actor.tenantId, cleanPageId)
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
        const encrypted = vault.encrypt(`${tenantId}:facebook:${pageId}`, { pageAccessToken })
        repository.savePage(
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
        repository.saveConnection({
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
    savePages,
    appId,
    appSecret,
  }
}
