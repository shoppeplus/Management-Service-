import { parseWarrantyAgingQuery } from './schema.mjs'
import { createWarrantyAgingService } from './service.mjs'

const PATH = '/api/v1/inventory/warranty-aging'

export async function handleRoute({ request, url, db, actor, send }) {
  if (url.pathname !== PATH || request.method !== 'GET') return false
  const query = parseWarrantyAgingQuery(Object.fromEntries(url.searchParams))
  send(200, createWarrantyAgingService(db).list(actor, query))
  return true
}
