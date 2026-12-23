import { normalize, offset } from './workspace.mjs'

export async function stockPage({ all, get, record }, tenantId, options, visibleSkus) {
  const { category, warehouse, search, sku, view, page } = options
  const catalog = view !== 'stock'
  const meta = {}
  const where = ['s.tenant_id=?']
  const args = [tenantId]
  if (!catalog) {
    const categories =
      visibleSkus ??
      (await all('SELECT DISTINCT category FROM inventory_skus WHERE tenant_id=?', tenantId))
    meta.categories = [...new Set(categories.map((s) => s.category || ''))].sort()
  }
  if (visibleSkus || search) {
    const term = normalize(search ?? '')
    const candidates =
      visibleSkus ??
      (await all('SELECT id,name,sku FROM inventory_skus WHERE tenant_id=?', tenantId))
    const ids = candidates
      .filter((s) => !term || normalize(s.name + ' ' + s.sku).includes(term))
      .map((s) => s.id)
    where.push('s.id IN (SELECT value FROM json_each(?))')
    args.push(JSON.stringify(ids))
  }
  if (category) {
    where.push('s.category=?')
    args.push(category)
  }
  if (sku) {
    where.push('s.id=?')
    args.push(sku)
  }
  if (warehouse && !catalog) {
    where.push('b.warehouse_id=?')
    args.push(warehouse)
  }
  const join = catalog ? '' : ' JOIN balances b ON b.tenant_id=s.tenant_id AND b.sku_id=s.id'
  const source = ' FROM inventory_skus s' + join + ' WHERE ' + where.join(' AND ')
  const { total } = await get('SELECT count(*) AS total' + source, ...args)
  if (sku && !catalog)
    meta.available = (
      await get(
        'SELECT coalesce(sum(b.on_hand-b.reserved-b.damaged-b.warranty),0) AS available' + source,
        ...args,
      )
    ).available
  const limit = view === 'catalog' ? 250 : 100
  const start = offset(total, page, limit, meta)
  const order = ' ORDER BY s.sku,s.id' + (catalog ? '' : ',b.warehouse_id,b.location_id')
  const sql = (catalog ? 'SELECT s.*' : 'SELECT b.*') + source + order + ' LIMIT ? OFFSET ?'
  const rows = (await all(sql, ...args, limit, start)).map(record)
  return catalog ? { meta, skus: rows } : { meta, balances: rows }
}
