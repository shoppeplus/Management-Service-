import { createInventoryStaging } from './service.mjs'
import {
  batchIdSchema,
  createBatchSchema,
  noFiltersSchema,
  parse,
  rejectSchema,
} from './schema.mjs'

const PREFIX = '/api/v1/inventory/import-batches'
const serviceCache = new WeakMap()
const getStagingService = (db, inventory) => {
  if (!inventory || typeof inventory !== 'object') return createInventoryStaging(db, inventory)
  let byInventory = serviceCache.get(db)
  if (!byInventory) {
    byInventory = new WeakMap()
    serviceCache.set(db, byInventory)
  }
  let service = byInventory.get(inventory)
  if (!service) {
    service = createInventoryStaging(db, inventory)
    byInventory.set(inventory, service)
  }
  return service
}

export async function handleRoute({ request, url, db, actor, pathId, readJson, send, inventory }) {
  const path = url.pathname
  if (!path.startsWith(PREFIX)) return false
  parse(noFiltersSchema, Object.fromEntries(url.searchParams))
  const staging = getStagingService(db, inventory)
  if (path === PREFIX && request.method === 'POST') {
    const body = parse(createBatchSchema, await readJson())
    send(201, await staging.createBatch(actor, body))
    return true
  }
  if (path === PREFIX && request.method === 'GET') {
    send(200, { batches: await staging.listBatches(actor) })
    return true
  }
  if (path.startsWith(`${PREFIX}/`)) {
    const segments = path.slice(PREFIX.length + 1).split('/')
    const id = parse(batchIdSchema, pathId(segments[0]))
    if (segments.length === 1 && request.method === 'GET') {
      send(200, await staging.getBatch(actor, id))
      return true
    }
    if (segments.length === 2 && segments[1] === 'reject' && request.method === 'POST') {
      send(200, await staging.rejectBatch(actor, id, parse(rejectSchema, await readJson())))
      return true
    }
    if (segments.length === 2 && segments[1] === 'approve' && request.method === 'POST') {
      parse(noFiltersSchema, await readJson())
      send(200, await staging.approveBatch(actor, id, request.headers['idempotency-key']))
      return true
    }
  }
  return false
}
