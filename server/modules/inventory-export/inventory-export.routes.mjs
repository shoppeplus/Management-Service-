import { createInventoryExportService } from './service.mjs'
import { parseExportQuery } from './schema.mjs'
import { DomainError } from '../../database.mjs'

const PATH = '/api/v1/inventory/exports/query'
const serviceCache = new WeakMap()

export async function handleRoute({ request, url, db, actor, inventory, readJson, send }) {
  if (url.pathname !== PATH || request.method !== 'POST') return false
  if (url.searchParams.size)
    throw new DomainError(400, 'INVALID_FILTER', 'Không hỗ trợ bộ lọc trên URL xuất kho.')
  const payload = parseExportQuery(await readJson())
  let service = serviceCache.get(db)
  if (!service) {
    service = createInventoryExportService(db, inventory)
    serviceCache.set(db, service)
  }
  send(200, await service.query(actor, payload))
  return true
}
