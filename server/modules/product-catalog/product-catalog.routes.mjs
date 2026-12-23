import { setProductShop } from './shop-links.mjs'
import { createProductCatalog } from './service.mjs'
import {
  bundleSchema,
  shopLinkSchema,
  categoryPatch,
  categorySchema,
  idSchema,
  noFilters,
  parse,
} from './schema.mjs'

const serviceCache = new WeakMap()
const getCatalogService = (db) => {
  let service = serviceCache.get(db)
  if (!service) {
    service = createProductCatalog(db)
    serviceCache.set(db, service)
  }
  return service
}

export async function handleRoute({ request, url, db, actor, pathId, readJson, send }) {
  const prefix = '/api/v1/catalog/'
  if (!url.pathname.startsWith(prefix)) return false
  const path = url.pathname.slice(prefix.length)
  const method = request.method
  parse(noFilters, Object.fromEntries(url.searchParams))
  const catalog = getCatalogService(db)
  if (method === 'GET' && path === 'categories')
    send(200, { categories: await catalog.categories(actor) })
  else if (method === 'GET' && path === 'products')
    send(200, { products: await catalog.products(actor) })
  else if (method === 'POST' && path === 'categories') {
    send(201, await catalog.saveCategory(actor, null, parse(categorySchema, await readJson())))
  } else if (method === 'PATCH' && /^categories\/[^/]+$/.test(path)) {
    send(
      200,
      await catalog.saveCategory(
        actor,
        parse(idSchema, pathId(path.split('/')[1])),
        parse(categoryPatch, await readJson()),
      ),
    )
  } else if (method === 'PUT' && /^products\/[^/]+\/bundle$/.test(path)) {
    send(
      200,
      await catalog.setBundle(
        actor,
        parse(idSchema, pathId(path.split('/')[1])),
        parse(bundleSchema, await readJson()).components,
      ),
    )
  } else if (method === 'PUT' && /^products\/[^/]+\/shops\/[^/]+$/.test(path)) {
    const parts = path.split('/')
    send(
      200,
      await setProductShop(
        db,
        actor,
        parse(idSchema, pathId(parts[1])),
        parse(idSchema, pathId(parts[3])),
        parse(shopLinkSchema, await readJson()).linked,
      ),
    )
  } else return false
  return true
}
