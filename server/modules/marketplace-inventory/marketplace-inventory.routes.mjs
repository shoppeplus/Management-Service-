import { DomainError } from '../../database.mjs'
import { createMarketplaceInventory } from './service.mjs'
import { parse, reconciliationQuerySchema } from './schema.mjs'

const PREFIX = '/api/v1/inventory/marketplace'

export async function handleRoute({ request, url, db, actor, readJson, send, inventory }) {
  const { pathname } = url
  if (!pathname.startsWith(PREFIX)) return false
  const service = createMarketplaceInventory(db, inventory)
  if (pathname === `${PREFIX}/bootstrap-preview` && request.method === 'POST') {
    send(200, service.bootstrapPreview(actor, await readJson()))
    return true
  }
  if (pathname === `${PREFIX}/bootstrap-stage` && request.method === 'POST') {
    send(201, service.bootstrapStage(actor, await readJson()))
    return true
  }
  if (pathname === `${PREFIX}/reconciliation` && request.method === 'GET') {
    const query = parse(reconciliationQuerySchema, Object.fromEntries(url.searchParams))
    send(200, service.reconciliation(actor, query.warehouseId))
    return true
  }
  if (pathname === `${PREFIX}/reconciliation/stage` && request.method === 'POST') {
    send(201, service.stageReconciliation(actor, await readJson()))
    return true
  }
  const policyMatch = pathname.match(/^\/api\/v1\/inventory\/marketplace\/policies\/([^/]+)$/)
  if (policyMatch && request.method === 'PUT') {
    let shopId
    try {
      shopId = decodeURIComponent(policyMatch[1])
    } catch {
      throw new DomainError(400, 'INVALID_PATH', 'Đường dẫn yêu cầu không hợp lệ.')
    }
    send(200, service.updatePolicy(actor, shopId, await readJson()))
    return true
  }
  return false
}
