export async function handleRoute({
  request,
  url,
  actor,
  accounting,
  readJson,
  send,
  fail,
  pathId,
}) {
  if (!url.pathname.startsWith('/api/v1/accounting/')) return false
  const { method } = request

  if (url.pathname === '/api/v1/accounting/accounts' && method === 'GET') {
    if (url.searchParams.size)
      throw fail(400, 'INVALID_FILTER', 'Danh sách tài khoản không nhận bộ lọc.')
    send(200, await accounting.listAccounts(actor))
    return true
  }

  if (url.pathname === '/api/v1/accounting/trial-balance' && method === 'GET') {
    const allowed = ['from', 'to']
    if (
      [...url.searchParams.keys()].some(
        (key) => !allowed.includes(key) || url.searchParams.getAll(key).length !== 1,
      )
    )
      throw fail(400, 'INVALID_FILTER', 'Bộ lọc bảng cân đối thử không hợp lệ.')
    send(200, await accounting.trialBalance(actor, Object.fromEntries(url.searchParams)))
    return true
  }

  if (url.pathname === '/api/v1/accounting/journals' && method === 'GET') {
    const allowed = ['from', 'to', 'accountCode', 'limit', 'offset']
    if (
      [...url.searchParams.keys()].some(
        (key) => !allowed.includes(key) || url.searchParams.getAll(key).length !== 1,
      )
    )
      throw fail(400, 'INVALID_FILTER', 'Bộ lọc sổ nhật ký không hợp lệ.')
    const filters = Object.fromEntries(url.searchParams)
    for (const key of ['limit', 'offset']) {
      if (filters[key] === undefined) continue
      if (!/^(0|[1-9]\d*)$/.test(filters[key]) || !Number.isSafeInteger(Number(filters[key])))
        throw fail(400, 'INVALID_FILTER', 'Phân trang cần là số nguyên hợp lệ.')
      filters[key] = Number(filters[key])
    }
    send(200, await accounting.listJournals(actor, filters))
    return true
  }

  if (url.pathname === '/api/v1/accounting/journals' && method === 'POST') {
    send(201, await accounting.createJournal(actor, await readJson()))
    return true
  }

  const accountingReversalMatch = url.pathname.match(
    /^\/api\/v1\/accounting\/journals\/([^/]+)\/reverse$/,
  )
  if (accountingReversalMatch && method === 'POST') {
    send(
      201,
      await accounting.reverseJournal(actor, pathId(accountingReversalMatch[1]), await readJson()),
    )
    return true
  }

  return false
}
