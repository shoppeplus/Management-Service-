const buildLinksMap = (links) => {
  const bySku = new Map()
  for (const row of links) {
    if (!bySku.has(row.sku_id)) bySku.set(row.sku_id, new Set())
    bySku.get(row.sku_id).add(row.shop_id)
  }
  return bySku
}

const linksQuery = (ids) => {
  const filter = ids ? ' AND sku_id IN (SELECT value FROM json_each(?))' : ''
  const mappedFilter = ids ? ' AND internal_sku_id IN (SELECT value FROM json_each(?))' : ''
  return `SELECT sku_id, shop_id FROM tiktokshop_product_assignments WHERE tenant_id = ?${filter}
    UNION SELECT internal_sku_id AS sku_id, shop_id FROM tiktokshop_catalog_skus
    WHERE tenant_id = ? AND internal_sku_id IS NOT NULL${mappedFilter} ORDER BY sku_id, shop_id`
}

export async function productShopLinksAsync(asyncDb, tenantId, ids) {
  const params = ids ? [tenantId, JSON.stringify(ids)] : [tenantId]
  const links = await asyncDb.prepare(linksQuery(ids)).all(...params, ...params)
  return buildLinksMap(links)
}
