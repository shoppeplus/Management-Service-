import { parseWarrantyAgingQuery } from './schema.mjs'
import { createWarrantyAgingService } from './service.mjs'

const PATH = '/api/v1/inventory/warranty-aging'
const serviceCache = new WeakMap()
const getService = (db) => {
  let service = serviceCache.get(db)
  if (!service) {
    service = createWarrantyAgingService(db)
    serviceCache.set(db, service)
  }
  return service
}

export async function handleRoute({ request, url, db, actor, send }) {
  if (url.pathname !== PATH || request.method !== 'GET') return false
  const query = parseWarrantyAgingQuery(Object.fromEntries(url.searchParams))
  send(200, await getService(db).list(actor, query))
  return true
}
