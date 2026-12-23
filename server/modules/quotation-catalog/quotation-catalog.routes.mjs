export async function handleRoute({ request, url, actor, quotationCatalog, send, fail }) {
  if (url.pathname !== '/api/v1/inventory/quotation-catalog' || request.method !== 'GET') {
    return false
  }
  if (
    [...url.searchParams.keys()].some(
      (key) => key !== 'warehouseId' || url.searchParams.getAll(key).length !== 1,
    )
  ) {
    throw fail(
      400,
      'INVALID_FILTER',
      'Chỉ chấp nhận một bộ lọc warehouseId; doanh nghiệp lấy từ phiên đăng nhập.',
    )
  }
  send(200, await quotationCatalog.load(actor, Object.fromEntries(url.searchParams)))
  return true
}
