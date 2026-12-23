import { randomUUID } from 'node:crypto'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { matchesProductScope, tenantProductCategoriesAsync } from '../../lib/category-scope.mjs'
import {
  cleanClientKey,
  fail,
  isRecord,
  safeAccountName,
  tikTokShopCatalogStatuses,
} from './integration-helpers.mjs'
import { parseTikTokShopStock } from './tiktokshop-stock-parser.mjs'

export function createTikTokShopCatalogOrders({ db, now, access, tiktokShopApi }) {
  const asyncDb = createAsyncDatabase(db)
  const { requireAdmin, requireShopExists, shopCategories } = access
  const listTikTokShopProducts = async (actor, shopId) => {
    await requireAdmin(actor)
    const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
    await requireShopExists(actor.tenantId, cleanShopId)
    const categories = await tenantProductCategoriesAsync(
      asyncDb,
      actor.tenantId,
      await shopCategories(actor.tenantId, cleanShopId),
    )
    const rows = await asyncDb
      .prepare(
        `SELECT s.id,s.sku,s.name,s.category,s.sub_category,s.active,s.price_known,
          EXISTS(
            SELECT 1 FROM tiktokshop_product_assignments a
            WHERE a.tenant_id=s.tenant_id AND a.shop_id=? AND a.sku_id=s.id
          ) AS assigned
        FROM inventory_skus s
        WHERE s.tenant_id=?
        ORDER BY LOWER(s.category),LOWER(s.name),s.id`,
      )
      .all(cleanShopId, actor.tenantId)
    return {
      shopId: cleanShopId,
      products: rows.map((row) => ({
        id: row.id,
        sku: row.sku,
        name: row.name,
        category: row.category,
        assigned: Boolean(row.assigned),
        eligible:
          row.active === 1 &&
          row.price_known === 1 &&
          categories.size > 0 &&
          matchesProductScope(row, categories),
      })),
    }
  }

  const getTikTokShopCatalog = async (actor, shopId) => {
    await requireAdmin(actor)
    const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
    await requireShopExists(actor.tenantId, cleanShopId)
    const syncRow = await asyncDb
      .prepare(
        `SELECT last_synced_at FROM tiktokshop_sync_state
         WHERE tenant_id=? AND shop_id=? AND resource='products'`,
      )
      .get(actor.tenantId, cleanShopId)
    const variantRows = await asyncDb
      .prepare(
        `SELECT p.product_id AS productId,p.title,p.status AS productStatus,
          s.external_sku_id AS externalSkuId,s.seller_sku AS sellerSku,
          s.status AS skuStatus,s.internal_sku_id AS internalSkuId,
          i.sku AS internalSku,i.name AS internalName,i.category AS internalCategory,
          i.active,i.price_known
         FROM tiktokshop_catalog_products p
         JOIN tiktokshop_catalog_skus s
           ON s.tenant_id=p.tenant_id AND s.shop_id=p.shop_id AND s.product_id=p.product_id
         LEFT JOIN inventory_skus i
           ON i.tenant_id=s.tenant_id AND i.id=s.internal_sku_id
         WHERE p.tenant_id=? AND p.shop_id=?
         ORDER BY LOWER(p.title),LOWER(s.seller_sku),s.external_sku_id`,
      )
      .all(actor.tenantId, cleanShopId)
    return {
      shopId: cleanShopId,
      lastSyncedAt: syncRow?.last_synced_at ?? null,
      variants: variantRows.map((row) => ({
        productId: row.productId,
        title: row.title,
        productStatus: row.productStatus,
        externalSkuId: row.externalSkuId,
        sellerSku: row.sellerSku,
        skuStatus: row.skuStatus,
        internalSkuId: row.internalSkuId,
        internalSku: row.internalSku,
        internalName: row.internalName,
        internalCategory: row.internalCategory,
        eligible: row.internalSkuId === null || (row.active === 1 && row.price_known === 1),
      })),
      internalProducts: (await listTikTokShopProducts(actor, cleanShopId)).products,
    }
  }

  const catalogOperations = {
    async syncTikTokShopProducts(actor, shopId) {
      await requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      await requireShopExists(actor.tenantId, cleanShopId)
      const products = []
      const catalogProducts = []
      const pageTokens = new Set()
      let pageToken = ''
      for (let page = 0; page < 100; page += 1) {
        const data = await tiktokShopApi(actor, cleanShopId, '/product/202309/products/search', {
          method: 'POST',
          query: { page_size: '100', ...(pageToken ? { page_token: pageToken } : {}) },
          body: { status: 'ALL' },
        })
        if (!Array.isArray(data.products))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'Danh sách sản phẩm TikTok Shop không hợp lệ.')
        products.push(...data.products)
        const nextToken = typeof data.next_page_token === 'string' ? data.next_page_token : ''
        if (!nextToken) break
        if (pageTokens.has(nextToken))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về trang sản phẩm lặp.')
        if (page === 99)
          fail(502, 'TIKTOK_SHOP_PAGE_LIMIT', 'Danh mục Shop vượt giới hạn đồng bộ một lần.')
        pageTokens.add(nextToken)
        pageToken = nextToken
      }

      const timestamp = now().toISOString()
      const variants = []
      const cleanRemoteId = (value, label) =>
        cleanClientKey(
          typeof value === 'string' || typeof value === 'number' ? String(value) : '',
          label,
        )
      for (const product of products) {
        if (!isRecord(product))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về sản phẩm không hợp lệ.')
        const productId = cleanRemoteId(product.id, 'TikTok Shop product ID')
        const title =
          typeof product.title === 'string' && product.title.trim()
            ? safeAccountName(product.title, '').slice(0, 300)
            : ''
        if (!title)
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về sản phẩm thiếu tên.')
        const remoteStatus =
          typeof product.status === 'string' && product.status.trim()
            ? product.status.trim().toUpperCase()
            : ''
        const status = tikTokShopCatalogStatuses.has(remoteStatus) ? remoteStatus : 'UNKNOWN'
        const remoteUpdatedAt = Number(product.update_time)
        const skus = product.skus ?? []
        if (!Array.isArray(skus))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'Danh sách SKU TikTok Shop không hợp lệ.')
        for (const sku of skus) {
          if (!isRecord(sku))
            fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về SKU không hợp lệ.')
          const remoteSkuStatus =
            typeof sku.status === 'string' && sku.status.trim()
              ? sku.status.trim().toUpperCase()
              : ''
          let stock
          try {
            stock = parseTikTokShopStock(sku)
          } catch {
            fail(
              502,
              'TIKTOK_SHOP_INVALID_RESPONSE',
              'TikTok Shop trả về tồn kho hoặc giá SKU không hợp lệ.',
            )
          }
          variants.push({
            productId,
            externalSkuId: cleanRemoteId(sku.id, 'TikTok Shop SKU ID'),
            sellerSku:
              typeof sku.seller_sku === 'string'
                ? safeAccountName(sku.seller_sku, '').slice(0, 128)
                : '',
            status: tikTokShopCatalogStatuses.has(remoteSkuStatus) ? remoteSkuStatus : status,
            ...stock,
          })
        }
        catalogProducts.push({
          productId,
          title,
          status,
          remoteUpdatedAt: Number.isSafeInteger(remoteUpdatedAt) ? remoteUpdatedAt : null,
        })
      }
      await asyncDb.transaction(async (tx) => {
        const insertProduct = tx.prepare(
          `INSERT INTO tiktokshop_catalog_products(
            tenant_id,shop_id,product_id,title,status,remote_updated_at,last_seen_at
          ) VALUES(?,?,?,?,?,?,?)
          ON CONFLICT(tenant_id,shop_id,product_id) DO UPDATE SET
            title=excluded.title,status=excluded.status,
            remote_updated_at=excluded.remote_updated_at,last_seen_at=excluded.last_seen_at`,
        )
        const insertSku = tx.prepare(
          `INSERT INTO tiktokshop_catalog_skus(
            tenant_id,shop_id,product_id,external_sku_id,seller_sku,status,last_seen_at
          ) VALUES(?,?,?,?,?,?,?)
          ON CONFLICT(tenant_id,shop_id,product_id,external_sku_id) DO UPDATE SET
            seller_sku=excluded.seller_sku,status=excluded.status,
            last_seen_at=excluded.last_seen_at`,
        )
        const upsertStock = tx.prepare(
          `INSERT INTO tiktokshop_sku_stocks(
            tenant_id,shop_id,product_id,external_sku_id,remote_quantity,
            remote_price_vnd,warehouse_breakdown_json,synced_at
          ) VALUES(?,?,?,?,?,?,?,?)
          ON CONFLICT(tenant_id,shop_id,product_id,external_sku_id) DO UPDATE SET
            remote_quantity=excluded.remote_quantity,
            remote_price_vnd=excluded.remote_price_vnd,
            warehouse_breakdown_json=excluded.warehouse_breakdown_json,
            synced_at=excluded.synced_at`,
        )
        const updateStockPrice = tx.prepare(
          `UPDATE tiktokshop_sku_stocks SET remote_price_vnd=?,synced_at=?
           WHERE tenant_id=? AND shop_id=? AND product_id=? AND external_sku_id=?`,
        )
        for (const item of catalogProducts) {
          await insertProduct.run(
            actor.tenantId,
            cleanShopId,
            item.productId,
            item.title,
            item.status,
            item.remoteUpdatedAt,
            timestamp,
          )
        }
        for (const variant of variants)
          await insertSku.run(
            actor.tenantId,
            cleanShopId,
            variant.productId,
            variant.externalSkuId,
            variant.sellerSku,
            variant.status,
            timestamp,
          )
        for (const variant of variants) {
          if (variant.inventoryKnown) {
            await upsertStock.run(
              actor.tenantId,
              cleanShopId,
              variant.productId,
              variant.externalSkuId,
              variant.remoteQuantity,
              variant.remotePriceVnd,
              JSON.stringify(variant.warehouseBreakdown),
              timestamp,
            )
          } else if (variant.priceProvided) {
            await updateStockPrice.run(
              variant.remotePriceVnd,
              timestamp,
              actor.tenantId,
              cleanShopId,
              variant.productId,
              variant.externalSkuId,
            )
          }
        }
        await tx
          .prepare(
            `INSERT INTO tiktokshop_sync_state(tenant_id,shop_id,resource,last_synced_at,cursor_time)
             VALUES(?,?,'products',?,NULL)
             ON CONFLICT(tenant_id,shop_id,resource) DO UPDATE SET last_synced_at=excluded.last_synced_at`,
          )
          .run(actor.tenantId, cleanShopId, timestamp)
        await tx
          .prepare(
            `INSERT INTO audit_events(id,tenant_id,actor_id,action,entity_id,details_json,created_at)
             VALUES(?,?,?,?,?,?,?)`,
          )
          .run(
            randomUUID(),
            actor.tenantId,
            actor.userId,
            'tiktokshop.products.sync',
            cleanShopId,
            JSON.stringify({ productCount: products.length, skuCount: variants.length }),
            timestamp,
          )
      })
      return {
        shopId: cleanShopId,
        productCount: products.length,
        skuCount: variants.length,
        lastSyncedAt: timestamp,
      }
    },
    getTikTokShopCatalog,
    async syncTikTokShopOrders(actor, shopId) {
      await requireAdmin(actor)
      const cleanShopId = cleanClientKey(shopId, 'TikTok Shop ID')
      await requireShopExists(actor.tenantId, cleanShopId)
      const endTime = Math.floor(now().getTime() / 1000)
      const startTime = endTime - 30 * 24 * 60 * 60
      const orderIds = new Set()
      const pageTokens = new Set()
      let pageToken = ''
      for (let page = 0; page < 100; page += 1) {
        const data = await tiktokShopApi(actor, cleanShopId, '/order/202309/orders/search', {
          method: 'POST',
          query: { page_size: '100', ...(pageToken ? { page_token: pageToken } : {}) },
          body: { create_time_ge: startTime, create_time_lt: endTime },
        })
        if (!Array.isArray(data.order_list))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'Danh sách đơn TikTok Shop không hợp lệ.')
        for (const order of data.order_list) {
          if (!isRecord(order))
            fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về đơn hàng không hợp lệ.')
          orderIds.add(cleanClientKey(String(order.order_id ?? ''), 'TikTok Shop order ID'))
        }
        const nextToken = typeof data.next_page_token === 'string' ? data.next_page_token : ''
        if (!nextToken) break
        if (pageTokens.has(nextToken))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'TikTok Shop trả về trang đơn hàng lặp.')
        if (page === 99)
          fail(502, 'TIKTOK_SHOP_PAGE_LIMIT', 'Đơn hàng vượt giới hạn đồng bộ một lần.')
        pageTokens.add(nextToken)
        pageToken = nextToken
      }

      const orders = []
      const ids = [...orderIds]
      for (let index = 0; index < ids.length; index += 50) {
        const data = await tiktokShopApi(actor, cleanShopId, '/order/202309/orders', {
          query: { ids: ids.slice(index, index + 50).join(',') },
        })
        const pageOrders = data.orders ?? data.order_list
        if (!Array.isArray(pageOrders))
          fail(502, 'TIKTOK_SHOP_INVALID_RESPONSE', 'Chi tiết đơn TikTok Shop không hợp lệ.')
        orders.push(...pageOrders)
      }
      const timestamp = now().toISOString()
      await asyncDb.transaction(async (tx) => {
        await tx
          .prepare(
            `INSERT INTO tiktokshop_sync_state(tenant_id,shop_id,resource,last_synced_at,cursor_time)
             VALUES(?,?,'orders',?,?)
             ON CONFLICT(tenant_id,shop_id,resource) DO UPDATE SET
               last_synced_at=excluded.last_synced_at,cursor_time=excluded.cursor_time`,
          )
          .run(actor.tenantId, cleanShopId, timestamp, endTime)
      })
      return {
        shopId: cleanShopId,
        orders,
        fromTime: startTime,
        lastSyncedAt: timestamp,
      }
    },
    async listTikTokShopOrderWarehouses(actor) {
      await requireAdmin(actor)
      const rows = await asyncDb
        .prepare(
          'SELECT id,name FROM warehouses WHERE tenant_id=? AND active=1 ORDER BY LOWER(name),id',
        )
        .all(actor.tenantId)
      return rows.map((row) => ({ id: row.id, name: row.name }))
    },
  }
  return {
    listTikTokShopProducts,
    getTikTokShopCatalog,
    ...catalogOperations,
  }
}
